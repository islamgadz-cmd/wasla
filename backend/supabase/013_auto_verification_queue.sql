-- 013: registration enters the manual verification queue automatically.
-- Previously a new user stayed 'not_verified' until they found and pressed
-- "request manual verification", so the staff queue looked empty even
-- though people had registered.

-- 1) New sign-ups start as 'pending' and staff get a notification.
create or replace function handle_new_user() returns trigger language plpgsql security definer set search_path=public,auth as $$
declare m jsonb := new.raw_user_meta_data; bd date;
begin
  if exists(select 1 from banned_emails where hash=encode(extensions.digest(lower(new.email),'sha256'),'hex')) then raise exception 'ACCOUNT_NOT_ALLOWED'; end if;
  bd := (m->>'birth_date')::date;
  if bd is null or age_of(bd)<16 then raise exception 'MIN_AGE_16'; end if;
  if age_of(bd)>120 then raise exception 'INVALID_BIRTH_DATE'; end if;
  if coalesce((m->>'declared_muslim')::bool,false) is not true or coalesce((m->>'declared_norway')::bool,false) is not true
     or coalesce((m->>'accepted_terms')::bool,false) is not true then raise exception 'CONSENT_REQUIRED'; end if;
  if (m->>'declared_section') not in ('brothers','sisters') then raise exception 'SECTION_REQUIRED'; end if;
  insert into profiles(id,first_name,birth_date,municipality_id,declared_section,declared_muslim,declared_norway,consented_at,language,verification_status)
  values(new.id, left(btrim(m->>'first_name'),40), bd, nullif(m->>'municipality_id','')::int, m->>'declared_section', true, true, now(), coalesce(m->>'language','nb'), 'pending');
  insert into notifications(user_id,kind,title,body,activity_id)
    select user_id,'verification_request','Ny verifiseringsforespørsel','En bruker venter på manuell verifisering',null from staff_roles;
  return new;
end $$;

-- 2) Existing eligible accounts that registered but never pressed the
--    request button (e.g. registered today) join the queue now.
update profiles set verification_status='pending'
  where verification_status='not_verified'
    and declared_muslim and declared_norway and consented_at is not null
    and age_of(birth_date)>=16;

-- 3) The queue also shows any remaining 'not_verified' accounts as a
--    safety net, with their status, pending first.
drop function if exists pending_verifications();
create function pending_verifications() returns table(
  user_id uuid, first_name text, birth_date date, municipality_id int,
  declared_section text, language text, created_at timestamptz, verification_status text)
language plpgsql stable security definer set search_path=public as $$
begin
  if coalesce(staff_role(),'') not in ('owner','head_admin','admin','moderator') then raise exception 'NOT_ALLOWED'; end if;
  return query select p.id, p.first_name, p.birth_date, p.municipality_id, p.declared_section, p.language, p.created_at, p.verification_status
    from profiles p
    where p.verification_status in ('pending','not_verified')
    order by case when p.verification_status='pending' then 0 else 1 end, p.created_at;
end $$;

revoke all on function pending_verifications() from public, anon;
grant execute on function pending_verifications() to authenticated;

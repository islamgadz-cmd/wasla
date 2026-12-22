-- 015: notify owner/admins/moderators about every new applicant, with their first name,
-- so helpers see new registrations immediately in the bell / notifications list.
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
    select user_id,'verification_request','Ny søker venter på verifisering',
      left(btrim(m->>'first_name'),40) || ' har registrert seg og venter i verifiseringskøen.', null
    from staff_roles where role in ('owner','head_admin','admin','moderator');
  return new;
end $$;

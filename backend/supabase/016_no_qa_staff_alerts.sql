-- 016: QA/test sign-ups must not alert staff about "new applicants".
-- The live rule tests create throwaway wasla.qa+...@example.com users and
-- delete them again; each one sent the owner a "Ny søker venter på
-- verifisering" notification, but the queue was (correctly) empty once the
-- test users were gone. Real people never use that address pattern.

-- 1) Registration alert: skip test-pattern e-mails.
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
    from staff_roles where role in ('owner','head_admin','admin','moderator')
      and lower(new.email) not like 'wasla.qa+%@example.com';
  return new;
end $$;

-- 2) Manual-request alert: same guard (the applicant's own confirmation stays).
create or replace function request_manual_verification() returns void
language plpgsql security definer set search_path=public,auth as $$
declare cur text;
begin
  if auth.uid() is null then raise exception 'NOT_ALLOWED'; end if;
  select verification_status into cur from profiles where id=auth.uid();
  if cur is null then raise exception 'NOT_ALLOWED'; end if;
  if cur not in ('not_verified','rejected') then raise exception 'ALREADY_VERIFIED_OR_PENDING'; end if;
  if exists(select 1 from profiles where id=auth.uid() and (not declared_muslim or not declared_norway or age_of(birth_date)<16)) then
    raise exception 'NOT_ELIGIBLE';
  end if;
  update profiles set verification_status='pending' where id=auth.uid();
  insert into notifications(user_id,kind,title,body,activity_id)
    select user_id,'verification_request','Ny verifiseringsforespørsel','En bruker venter på manuell verifisering',null
    from staff_roles
    where coalesce((select email from auth.users where id=auth.uid()),'') not like 'wasla.qa+%@example.com';
  perform notify(auth.uid(),'verification','Forespørselen er mottatt','En moderator vurderer verifiseringen manuelt',null);
end $$;

-- 3) Clear stale "someone is waiting" alerts – only when nobody actually is
--    waiting, so a real alert can never be deleted by this cleanup.
delete from notifications n
where n.kind='verification_request'
  and not exists (select 1 from profiles p where p.verification_status in ('pending','not_verified'));

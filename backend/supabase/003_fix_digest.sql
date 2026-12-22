-- 003: digest lives in schema extensions; qualify it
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
  insert into profiles(id,first_name,birth_date,municipality_id,declared_section,declared_muslim,declared_norway,consented_at,language)
  values(new.id, left(btrim(m->>'first_name'),40), bd, nullif(m->>'municipality_id','')::int, m->>'declared_section', true, true, now(), coalesce(m->>'language','nb'));
  return new;
end $$;
create or replace function admin_set_verification(uid uuid,new_status text,note text) returns void language plpgsql security definer set search_path=public,auth as $$
declare p profiles; em text;
begin
  if staff_role() not in ('owner','head_admin','admin') then raise exception 'NOT_ALLOWED'; end if;
  if new_status not in ('not_verified','pending','approved','rejected','suspended','banned') then raise exception 'BAD_STATUS'; end if;
  select * into p from profiles where id=uid;
  update profiles set verification_status=new_status, section=case when new_status='approved' then declared_section else section end where id=uid;
  if new_status='banned' then select email into em from auth.users where id=uid;
    insert into banned_emails(hash) values(encode(extensions.digest(lower(em),'sha256'),'hex')) on conflict do nothing; end if;
  perform notify(uid,'verification','Statusen din er oppdatert',new_status,null);
  perform log_admin('set_verification:'||new_status,uid,null,note);
end $$;

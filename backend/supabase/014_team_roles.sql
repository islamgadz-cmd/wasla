-- 014: team management. Owner adds/removes helpers (moderators/admins) from the app,
-- staff can correct the section a not-yet-approved user registered with,
-- and a public "team" list shows who runs WASLA.

-- Moderators may now review registrations (approve/reject) but only for people who are
-- not yet members; suspend/ban/unsuspend stay with admin and above.
create or replace function admin_set_verification(uid uuid,new_status text,note text) returns void language plpgsql security definer set search_path=public,auth as $$
declare p profiles; em text; r text := coalesce(staff_role(),'');
begin
  if r not in ('owner','head_admin','admin','moderator') then raise exception 'NOT_ALLOWED'; end if;
  if new_status not in ('not_verified','pending','approved','rejected','suspended','banned') then raise exception 'BAD_STATUS'; end if;
  select * into p from profiles where id=uid;
  if p.id is null then raise exception 'NOT_FOUND'; end if;
  if r='moderator' and (new_status not in ('approved','rejected') or p.verification_status not in ('pending','not_verified','rejected')) then
    raise exception 'NOT_ALLOWED'; end if;
  update profiles set verification_status=new_status, section=case when new_status='approved' then declared_section else section end where id=uid;
  if new_status='banned' then select email into em from auth.users where id=uid;
    insert into banned_emails(hash) values(encode(extensions.digest(lower(em),'sha256'),'hex')) on conflict do nothing; end if;
  perform notify(uid,'verification','Statusen din er oppdatert',new_status,null);
  perform log_admin('set_verification:'||new_status,uid,null,note);
end $$;

-- Fix the section a person chose at registration (e.g. a sister who picked brothers by mistake).
-- Only before approval, so nobody is moved between sections after joining groups/activities.
create or replace function admin_set_declared_section(uid uuid,new_section text) returns void language plpgsql security definer set search_path=public as $$
declare p profiles;
begin
  if coalesce(staff_role(),'') not in ('owner','head_admin','admin','moderator') then raise exception 'NOT_ALLOWED'; end if;
  if new_section not in ('brothers','sisters') then raise exception 'SECTION_REQUIRED'; end if;
  select * into p from profiles where id=uid;
  if p.id is null then raise exception 'NOT_FOUND'; end if;
  if p.verification_status not in ('pending','not_verified','rejected') then raise exception 'NOT_ALLOWED'; end if;
  update profiles set declared_section=new_section, section=null where id=uid;
  perform log_admin('set_declared_section:'||new_section,uid,null,null);
end $$;

-- Owner only: who works on the team (with e-mail so the owner can recognise them).
create or replace function owner_list_staff() returns table(user_id uuid, first_name text, email text, role text)
language plpgsql stable security definer set search_path=public,auth as $$
begin
  if coalesce(staff_role(),'')<>'owner' then raise exception 'NOT_ALLOWED'; end if;
  return query select s.user_id, p.first_name, u.email::text, s.role
    from staff_roles s join auth.users u on u.id=s.user_id left join profiles p on p.id=s.user_id
    order by case s.role when 'owner' then 0 when 'head_admin' then 1 when 'admin' then 2 when 'moderator' then 3 else 4 end, p.first_name;
end $$;

-- Owner only: add a helper by the e-mail they registered with. They must already be an approved member.
create or replace function owner_add_staff(p_email text, p_role text) returns void language plpgsql security definer set search_path=public,auth as $$
declare t uuid; cur text;
begin
  if coalesce(staff_role(),'')<>'owner' then raise exception 'NOT_ALLOWED'; end if;
  if p_role not in ('admin','moderator') then raise exception 'BAD_ROLE'; end if;
  select id into t from auth.users where lower(email)=lower(btrim(p_email));
  if t is null then raise exception 'USER_NOT_FOUND'; end if;
  if not exists(select 1 from profiles where id=t and verification_status='approved') then raise exception 'USER_NOT_APPROVED'; end if;
  select role into cur from staff_roles where user_id=t;
  if cur='owner' then raise exception 'NOT_ALLOWED'; end if;
  insert into staff_roles(user_id,role) values(t,p_role) on conflict (user_id) do update set role=excluded.role;
  perform notify(t,'staff_role','Du er nå del av teamet',case p_role when 'admin' then 'Administrator' else 'Moderator' end,null);
  perform log_admin('add_staff:'||p_role,t,null,null);
end $$;

create or replace function owner_remove_staff(uid uuid) returns void language plpgsql security definer set search_path=public as $$
declare cur text;
begin
  if coalesce(staff_role(),'')<>'owner' then raise exception 'NOT_ALLOWED'; end if;
  select role into cur from staff_roles where user_id=uid;
  if cur is null or cur='owner' then raise exception 'NOT_ALLOWED'; end if;
  delete from staff_roles where user_id=uid;
  perform log_admin('remove_staff',uid,null,null);
end $$;

-- Public team list for the "Om WASLA / Team" page: first name and role only, no e-mail.
create or replace function staff_team() returns table(first_name text, role text)
language plpgsql stable security definer set search_path=public as $$
begin
  if auth.uid() is null then raise exception 'NOT_ALLOWED'; end if;
  return query select p.first_name, s.role from staff_roles s join profiles p on p.id=s.user_id
    where s.role in ('owner','head_admin','admin','moderator')
    order by case s.role when 'owner' then 0 when 'head_admin' then 1 when 'admin' then 2 else 3 end, p.first_name;
end $$;

revoke all on function admin_set_declared_section(uuid,text), owner_list_staff(), owner_add_staff(text,text), owner_remove_staff(uuid), staff_team() from public, anon;
grant execute on function admin_set_declared_section(uuid,text), owner_list_staff(), owner_add_staff(text,text), owner_remove_staff(uuid), staff_team() to authenticated;

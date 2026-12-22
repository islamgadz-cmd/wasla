-- 017: staff member roll, mute, and protection of staff from being banned.
-- mute = person stays a member and can read, but cannot send messages or create
-- activities/groups. Ban stays admin_set_verification('banned') (admin and up only).

alter table profiles add column if not exists muted bool not null default false;

-- Enforced in the database, so no client can bypass it.
create or replace function block_muted_writes() returns trigger language plpgsql security definer set search_path=public as $$
declare uid uuid;
begin
  uid := case tg_table_name when 'messages' then new.sender_id when 'activities' then new.organizer_id else new.owner_id end;
  if exists(select 1 from profiles where id=uid and muted) then raise exception 'MUTED'; end if;
  return new;
end $$;
drop trigger if exists trg_muted_messages on messages;
create trigger trg_muted_messages before insert on messages for each row execute function block_muted_writes();
drop trigger if exists trg_muted_activities on activities;
create trigger trg_muted_activities before insert on activities for each row execute function block_muted_writes();
drop trigger if exists trg_muted_groups on groups;
create trigger trg_muted_groups before insert on groups for each row execute function block_muted_writes();

-- Roll of every registered member. Staff only. E-mail only for admin and up.
create or replace function staff_member_list() returns table(
  user_id uuid, first_name text, birth_date date, municipality_id int, declared_section text, section text,
  verification_status text, muted bool, created_at timestamptz, staff_role text, email text)
language plpgsql stable security definer set search_path=public,auth as $$
declare r text := coalesce(staff_role(),'');
begin
  if r not in ('owner','head_admin','admin','moderator') then raise exception 'NOT_ALLOWED'; end if;
  return query select p.id, p.first_name, p.birth_date, p.municipality_id, p.declared_section, p.section,
      p.verification_status, p.muted, p.created_at, s.role,
      case when r in ('owner','head_admin','admin') then u.email::text else null end
    from profiles p join auth.users u on u.id=p.id left join staff_roles s on s.user_id=p.id
    order by p.created_at desc;
end $$;

-- Mute / unmute. All staff roles. Staff cannot be muted, nobody mutes themselves.
create or replace function admin_set_mute(uid uuid, p_muted bool, note text) returns void
language plpgsql security definer set search_path=public as $$
declare p profiles;
begin
  if coalesce(staff_role(),'') not in ('owner','head_admin','admin','moderator') then raise exception 'NOT_ALLOWED'; end if;
  select * into p from profiles where id=uid;
  if p.id is null then raise exception 'NOT_FOUND'; end if;
  if uid=auth.uid() or exists(select 1 from staff_roles where user_id=uid) then raise exception 'NOT_ALLOWED'; end if;
  update profiles set muted=p_muted where id=uid;
  perform notify(uid,'moderation',case when p_muted then 'Du er dempet' else 'Demping opphevet' end,
    case when p_muted then 'Du kan lese, men ikke sende meldinger eller opprette aktiviteter og grupper, til en moderator opphever dempingen.' else 'Du kan sende meldinger igjen.' end, null);
  perform log_admin(case when p_muted then 'mute' else 'unmute' end,uid,null,note);
end $$;

-- Staff can never be suspended or banned through this path (also stops an admin banning the owner).
create or replace function admin_set_verification(uid uuid,new_status text,note text) returns void language plpgsql security definer set search_path=public,auth as $$
declare p profiles; em text; r text := coalesce(staff_role(),'');
begin
  if r not in ('owner','head_admin','admin','moderator') then raise exception 'NOT_ALLOWED'; end if;
  if new_status not in ('not_verified','pending','approved','rejected','suspended','banned') then raise exception 'BAD_STATUS'; end if;
  select * into p from profiles where id=uid;
  if p.id is null then raise exception 'NOT_FOUND'; end if;
  if r='moderator' and (new_status not in ('approved','rejected') or p.verification_status not in ('pending','not_verified','rejected')) then
    raise exception 'NOT_ALLOWED'; end if;
  if new_status in ('suspended','banned','rejected') and (uid=auth.uid() or exists(select 1 from staff_roles where user_id=uid)) then
    raise exception 'NOT_ALLOWED'; end if;
  update profiles set verification_status=new_status, section=case when new_status='approved' then declared_section else section end where id=uid;
  if new_status='banned' then select email into em from auth.users where id=uid;
    insert into banned_emails(hash) values(encode(extensions.digest(lower(em),'sha256'),'hex')) on conflict do nothing; end if;
  perform notify(uid,'verification','Statusen din er oppdatert',new_status,null);
  perform log_admin('set_verification:'||new_status,uid,null,note);
end $$;

revoke all on function staff_member_list(), admin_set_mute(uuid,bool,text) from public, anon;
grant execute on function staff_member_list(), admin_set_mute(uuid,bool,text) to authenticated;

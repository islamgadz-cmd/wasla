-- WASLA schema. Self-declared religion is stored only as boolean declarations (GDPR art. 9: explicit consent).
create extension if not exists pgcrypto;

create table regions(
  id serial primary key, name text not null, county text, kind text not null default 'kommune' check (kind in ('kommune','tettsted')),
  parent_id int references regions(id), active bool not null default true);
create table categories(
  id serial primary key, slug text unique not null, name_no text not null, name_en text not null, icon text not null default 'sparkles', active bool not null default true);

create table staff_roles(user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('owner','head_admin','admin','moderator','support')));
create table banned_emails(hash text primary key, created_at timestamptz default now());

create table profiles(
  id uuid primary key references auth.users(id) on delete cascade,
  first_name text not null, birth_date date not null,
  municipality_id int references regions(id),
  declared_section text not null check (declared_section in ('brothers','sisters')),
  declared_muslim bool not null, declared_norway bool not null, consented_at timestamptz not null,
  verification_status text not null default 'not_verified' check (verification_status in ('not_verified','pending','approved','rejected','suspended','banned')),
  section text check (section in ('brothers','sisters')),
  bio text, interests text[] not null default '{}', avatar_path text,
  language text not null default 'nb', notify_messages bool not null default true, notify_activities bool not null default true,
  allow_contact text not null default 'members' check (allow_contact in ('members','shared_activities','nobody')),
  created_at timestamptz default now(),
  check (section is null or section = declared_section));

create table activities(
  id uuid primary key default gen_random_uuid(),
  organizer_id uuid not null references auth.users(id) on delete cascade,
  section text not null check (section in ('brothers','sisters')),
  age_group text not null check (age_group in ('minor','adult')),
  category_id int not null references categories(id),
  title text not null check (char_length(title) between 3 and 120),
  description text check (char_length(description)<=4000),
  starts_at timestamptz not null, municipality_id int not null references regions(id),
  venue text, cost_text text, practical_info text,
  status text not null default 'awaiting_participants' check (status in ('awaiting_participants','awaiting_admin_approval','auto_approved','manually_approved','rejected','cancelled','completed')),
  registration_open bool not null default true, admin_review_requested bool not null default false, safety_hold bool not null default false,
  created_at timestamptz default now());
create index on activities(section, age_group, starts_at);

create table activity_participants(
  activity_id uuid references activities(id) on delete cascade, user_id uuid references auth.users(id) on delete cascade,
  status text not null check (status in ('requested','confirmed','declined','withdrawn')),
  created_at timestamptz default now(), primary key(activity_id,user_id));

create table groups(
  id uuid primary key default gen_random_uuid(), owner_id uuid not null references auth.users(id) on delete cascade,
  section text not null, age_group text not null check (age_group in ('minor','adult')),
  name text not null check (char_length(name) between 3 and 80), description text check (char_length(description)<=2000), rules text,
  municipality_id int references regions(id), category_id int references categories(id), created_at timestamptz default now());
create table group_members(group_id uuid references groups(id) on delete cascade, user_id uuid references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('admin','member')), created_at timestamptz default now(), primary key(group_id,user_id));

create table messages(
  id uuid primary key default gen_random_uuid(), activity_id uuid references activities(id) on delete cascade, group_id uuid references groups(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade, body text not null check (char_length(body) between 1 and 2000),
  hidden bool not null default false, created_at timestamptz default now(),
  check ((activity_id is null) <> (group_id is null)));
create index on messages(activity_id, created_at); create index on messages(group_id, created_at);

create table notifications(id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null, title text not null, body text, activity_id uuid references activities(id) on delete cascade,
  read bool not null default false, created_at timestamptz default now());
create index on notifications(user_id, created_at desc);

create table blocks(blocker_id uuid references auth.users(id) on delete cascade, blocked_id uuid references auth.users(id) on delete cascade,
  created_at timestamptz default now(), primary key(blocker_id,blocked_id), check (blocker_id<>blocked_id));
create table reports(id uuid primary key default gen_random_uuid(), reporter_id uuid references auth.users(id) on delete set null,
  target_type text not null check (target_type in ('user','profile','avatar','message','group_chat','group','activity','behaviour')),
  target_id uuid, reason text not null, details text check (char_length(details)<=2000),
  status text not null default 'open' check (status in ('open','in_review','resolved','dismissed')), handled_by uuid references auth.users(id) on delete set null,
  created_at timestamptz default now());
create table appeals(id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete cascade,
  message text not null check (char_length(message) between 5 and 4000), status text not null default 'open', created_at timestamptz default now());
create table admin_log(id bigserial primary key, actor_id uuid references auth.users(id) on delete set null, action text not null,
  target_user uuid, target_id uuid, note text, created_at timestamptz default now());

-- helpers
create function age_of(d date) returns int language sql immutable as $$ select date_part('year', age(current_date, d))::int $$;
create function my_profile_row() returns profiles language sql stable security definer set search_path=public as $$ select * from profiles where id=auth.uid() $$;
create function is_member() returns bool language sql stable security definer set search_path=public as $$
  select coalesce((select verification_status='approved' and section is not null from profiles where id=auth.uid()),false) $$;
create function my_section() returns text language sql stable security definer set search_path=public as $$ select section from profiles where id=auth.uid() and verification_status='approved' $$;
create function my_age_group() returns text language sql stable security definer set search_path=public as $$
  select case when age_of(birth_date)<18 then 'minor' else 'adult' end from profiles where id=auth.uid() $$;
create function staff_role() returns text language sql stable security definer set search_path=public as $$ select role from staff_roles where user_id=auth.uid() $$;
create function is_staff() returns bool language sql stable security definer set search_path=public as $$ select exists(select 1 from staff_roles where user_id=auth.uid()) $$;
create function is_blocked_pair(a uuid,b uuid) returns bool language sql stable security definer set search_path=public as $$
  select exists(select 1 from blocks where (blocker_id=a and blocked_id=b) or (blocker_id=b and blocked_id=a)) $$;
create function user_age_group(u uuid) returns text language sql stable security definer set search_path=public as $$
  select case when age_of(birth_date)<18 then 'minor' else 'adult' end from profiles where id=u $$;
create function same_circle(u uuid) returns bool language sql stable security definer set search_path=public as $$
  select is_member() and exists(select 1 from profiles p where p.id=u and p.verification_status='approved' and p.section=my_section()
   and (case when age_of(p.birth_date)<18 then 'minor' else 'adult' end)=my_age_group()) and not is_blocked_pair(u,auth.uid()) $$;
create function can_see_activity(a activities) returns bool language sql stable security definer set search_path=public as $$
  select is_staff() or (is_member() and a.section=my_section() and a.age_group=my_age_group() and not is_blocked_pair(a.organizer_id,auth.uid())) $$;
create function notify(u uuid,k text,t text,b text,a uuid) returns void language sql security definer set search_path=public as $$
  insert into notifications(user_id,kind,title,body,activity_id) select u,k,t,b,a where u is not null $$;
create function log_admin(act text,tu uuid,tid uuid,n text) returns void language sql security definer set search_path=public as $$
  insert into admin_log(actor_id,action,target_user,target_id,note) values(auth.uid(),act,tu,tid,n) $$;

-- signup: profile is created server-side from validated metadata; privileged columns are never taken from the client
create function handle_new_user() returns trigger language plpgsql security definer set search_path=public,auth as $$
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
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

-- activity logic (all rules enforced here)
create function recompute_activity(aid uuid) returns void language plpgsql security definer set search_path=public as $$
declare a activities; n int; r record;
begin
  select * into a from activities where id=aid for update;
  if a.id is null or a.status in ('rejected','cancelled','completed') then return; end if;
  select count(*) into n from activity_participants where activity_id=aid and status='confirmed';
  if n>=6 and not a.safety_hold then
    if a.status not in ('auto_approved','manually_approved') then
      update activities set status='auto_approved' where id=aid;
      for r in select user_id from activity_participants where activity_id=aid and status='confirmed' loop
        perform notify(r.user_id,'activity_approved','Møtet er godkjent',a.title,aid); end loop;
    end if;
  elsif a.status='auto_approved' then
    update activities set status=case when a.admin_review_requested then 'awaiting_admin_approval' else 'awaiting_participants' end where id=aid;
  end if;
end $$;

create function create_activity(p_title text,p_category int,p_description text,p_starts timestamptz,p_municipality int,p_venue text,p_cost text,p_practical text)
returns uuid language plpgsql security definer set search_path=public as $$
declare id uuid;
begin
  if not is_member() then raise exception 'NOT_VERIFIED'; end if;
  if p_starts < now() then raise exception 'DATE_IN_PAST'; end if;
  insert into activities(organizer_id,section,age_group,category_id,title,description,starts_at,municipality_id,venue,cost_text,practical_info)
  values(auth.uid(),my_section(),my_age_group(),p_category,btrim(p_title),p_description,p_starts,p_municipality,p_venue,p_cost,p_practical) returning activities.id into id;
  insert into activity_participants(activity_id,user_id,status) values(id,auth.uid(),'confirmed');
  return id;
end $$;

create function request_join(aid uuid) returns void language plpgsql security definer set search_path=public as $$
declare a activities;
begin
  select * into a from activities where id=aid;
  if a.id is null or not can_see_activity(a) or is_staff() and not is_member() then raise exception 'NOT_ALLOWED'; end if;
  if a.status in ('rejected','cancelled','completed') or a.starts_at<now() or not a.registration_open or a.safety_hold then raise exception 'REGISTRATION_CLOSED'; end if;
  insert into activity_participants(activity_id,user_id,status) values(aid,auth.uid(),'requested')
   on conflict(activity_id,user_id) do update set status='requested' where activity_participants.status='withdrawn';
  perform notify(a.organizer_id,'join_request','Ny deltakerforespørsel',a.title,aid);
end $$;

create function respond_join(aid uuid,uid uuid,accept bool) returns void language plpgsql security definer set search_path=public as $$
declare a activities;
begin
  select * into a from activities where id=aid;
  if a.organizer_id<>auth.uid() then raise exception 'NOT_ORGANIZER'; end if;
  if accept and a.status in ('rejected','cancelled','completed') then raise exception 'REGISTRATION_CLOSED'; end if;
  update activity_participants set status=case when accept then 'confirmed' else 'declined' end where activity_id=aid and user_id=uid and status='requested';
  perform notify(uid,case when accept then 'request_accepted' else 'request_declined' end,
    case when accept then 'Du er med!' else 'Forespørselen ble avslått' end,a.title,aid);
  perform recompute_activity(aid);
end $$;

create function leave_activity(aid uuid) returns void language plpgsql security definer set search_path=public as $$
declare a activities;
begin
  select * into a from activities where id=aid;
  if a.organizer_id=auth.uid() then raise exception 'ORGANIZER_CANNOT_LEAVE'; end if;
  update activity_participants set status='withdrawn' where activity_id=aid and user_id=auth.uid() and status in ('requested','confirmed');
  perform recompute_activity(aid);
end $$;

create function set_registration_open(aid uuid,open bool) returns void language plpgsql security definer set search_path=public as $$
begin update activities set registration_open=open where id=aid and organizer_id=auth.uid(); end $$;

create function request_admin_review(aid uuid) returns void language plpgsql security definer set search_path=public as $$
declare a activities; n int;
begin
  select * into a from activities where id=aid;
  if a.organizer_id<>auth.uid() then raise exception 'NOT_ORGANIZER'; end if;
  select count(*) into n from activity_participants where activity_id=aid and status='confirmed';
  if n<2 or n>=6 then raise exception 'REVIEW_NOT_APPLICABLE'; end if;
  if a.status<>'awaiting_participants' then raise exception 'REVIEW_NOT_APPLICABLE'; end if;
  update activities set status='awaiting_admin_approval', admin_review_requested=true where id=aid;
end $$;

create function cancel_activity(aid uuid) returns void language plpgsql security definer set search_path=public as $$
declare a activities; r record;
begin
  select * into a from activities where id=aid;
  if a.organizer_id<>auth.uid() and not (coalesce(staff_role(),'') in ('owner','head_admin','admin','moderator')) then raise exception 'NOT_ALLOWED'; end if;
  update activities set status='cancelled' where id=aid and status not in ('completed');
  for r in select user_id from activity_participants where activity_id=aid and status='confirmed' and user_id<>auth.uid() loop
    perform notify(r.user_id,'activity_cancelled','Møtet er avlyst',a.title,aid); end loop;
  if a.organizer_id<>auth.uid() then perform log_admin('cancel_activity',a.organizer_id,aid,null); end if;
end $$;

create function admin_review_activity(aid uuid,approve bool,note text) returns void language plpgsql security definer set search_path=public as $$
declare a activities;
begin
  if coalesce(staff_role(),'') not in ('owner','head_admin','admin') then raise exception 'NOT_ALLOWED'; end if;
  select * into a from activities where id=aid;
  update activities set status=case when approve then 'manually_approved' else 'rejected' end where id=aid and status='awaiting_admin_approval';
  perform notify(a.organizer_id,case when approve then 'activity_approved' else 'activity_rejected' end,
    case when approve then 'Møtet er godkjent' else 'Møtet ble avslått' end,a.title,aid);
  perform log_admin('review_activity',a.organizer_id,aid,note);
end $$;

create function admin_set_verification(uid uuid,new_status text,note text) returns void language plpgsql security definer set search_path=public,auth as $$
declare p profiles; em text;
begin
  if coalesce(staff_role(),'') not in ('owner','head_admin','admin') then raise exception 'NOT_ALLOWED'; end if;
  if new_status not in ('not_verified','pending','approved','rejected','suspended','banned') then raise exception 'BAD_STATUS'; end if;
  select * into p from profiles where id=uid;
  update profiles set verification_status=new_status, section=case when new_status='approved' then declared_section else section end where id=uid;
  if new_status='banned' then select email into em from auth.users where id=uid;
    insert into banned_emails(hash) values(encode(extensions.digest(lower(em),'sha256'),'hex')) on conflict do nothing; end if;
  perform notify(uid,'verification','Statusen din er oppdatert',new_status,null);
  perform log_admin('set_verification:'||new_status,uid,null,note);
end $$;

-- groups
create function create_group(p_name text,p_description text,p_rules text,p_municipality int,p_category int) returns uuid language plpgsql security definer set search_path=public as $$
declare id uuid;
begin
  if not is_member() then raise exception 'NOT_VERIFIED'; end if;
  insert into groups(owner_id,section,age_group,name,description,rules,municipality_id,category_id)
  values(auth.uid(),my_section(),my_age_group(),btrim(p_name),p_description,p_rules,p_municipality,p_category) returning groups.id into id;
  insert into group_members(group_id,user_id,role) values(id,auth.uid(),'admin');
  return id;
end $$;
create function can_see_group(g groups) returns bool language sql stable security definer set search_path=public as $$
  select is_staff() or (is_member() and g.section=my_section() and g.age_group=my_age_group()) $$;
create function join_group(gid uuid) returns void language plpgsql security definer set search_path=public as $$
declare g groups;
begin select * into g from groups where id=gid;
  if g.id is null or not can_see_group(g) or not is_member() then raise exception 'NOT_ALLOWED'; end if;
  insert into group_members(group_id,user_id) values(gid,auth.uid()) on conflict do nothing; end $$;
create function leave_group(gid uuid) returns void language plpgsql security definer set search_path=public as $$
begin delete from group_members where group_id=gid and user_id=auth.uid() and role<>'admin'; end $$;

-- chat
create function can_chat(aid uuid,gid uuid) returns bool language sql stable security definer set search_path=public as $$
  select is_member() and (
    (aid is not null and exists(select 1 from activity_participants where activity_id=aid and user_id=auth.uid() and status='confirmed'))
    or (gid is not null and exists(select 1 from group_members where group_id=gid and user_id=auth.uid()))) $$;
create function send_message(aid uuid,gid uuid,p_body text) returns uuid language plpgsql security definer set search_path=public as $$
declare mid uuid;
begin
  if not can_chat(aid,gid) then raise exception 'NOT_ALLOWED'; end if;
  if exists(select 1 from profiles where id=auth.uid() and verification_status<>'approved') then raise exception 'NOT_ALLOWED'; end if;
  insert into messages(activity_id,group_id,sender_id,body) values(aid,gid,auth.uid(),btrim(p_body)) returning messages.id into mid; return mid;
end $$;

-- safety
create function block_user(uid uuid) returns void language sql security definer set search_path=public as $$
  insert into blocks(blocker_id,blocked_id) select auth.uid(),uid where uid<>auth.uid() on conflict do nothing $$;
create function unblock_user(uid uuid) returns void language sql security definer set search_path=public as $$
  delete from blocks where blocker_id=auth.uid() and blocked_id=uid $$;
create function report_content(p_type text,p_target uuid,p_reason text,p_details text) returns void language sql security definer set search_path=public as $$
  insert into reports(reporter_id,target_type,target_id,reason,details) select auth.uid(),p_type,p_target,p_reason,p_details where auth.uid() is not null $$;
create function submit_appeal(p_message text) returns void language sql security definer set search_path=public as $$
  insert into appeals(user_id,message) select auth.uid(),p_message where auth.uid() is not null $$;
create function mark_notifications_read() returns void language sql security definer set search_path=public as $$
  update notifications set read=true where user_id=auth.uid() and not read $$;

-- privacy
create function export_my_data() returns jsonb language sql stable security definer set search_path=public,auth as $$
  select jsonb_build_object('email',(select email from auth.users where id=auth.uid()),'profile',(select to_jsonb(p) from profiles p where id=auth.uid()),
   'activities_organized',(select coalesce(jsonb_agg(to_jsonb(a)),'[]') from activities a where organizer_id=auth.uid()),
   'participation',(select coalesce(jsonb_agg(to_jsonb(x)),'[]') from activity_participants x where user_id=auth.uid()),
   'groups',(select coalesce(jsonb_agg(to_jsonb(g)),'[]') from group_members g where user_id=auth.uid()),
   'messages',(select coalesce(jsonb_agg(to_jsonb(m)),'[]') from messages m where sender_id=auth.uid()),
   'blocks',(select coalesce(jsonb_agg(to_jsonb(b)),'[]') from blocks b where blocker_id=auth.uid()),
   'notifications',(select coalesce(jsonb_agg(to_jsonb(n)),'[]') from notifications n where user_id=auth.uid())) $$;
create function delete_my_account() returns void language plpgsql security definer set search_path=public,auth as $$
begin
  if auth.uid() is null then raise exception 'NOT_ALLOWED'; end if;
  perform log_admin('account_deleted',auth.uid(),null,null);
  delete from auth.users where id=auth.uid();
end $$;

-- read views (security-definer views: every one filters on the caller's section/age group)
create view member_cards as
  select p.id, p.first_name, age_of(p.birth_date) as age, r.name as municipality, p.bio, p.interests, p.avatar_path, true as verified
  from profiles p left join regions r on r.id=p.municipality_id
  where p.verification_status='approved' and same_circle(p.id);
create view activity_cards as
  select a.id,a.organizer_id,a.section,a.age_group,a.category_id,c.name_no as category_no,c.name_en as category_en,c.icon as category_icon,a.title,a.description,a.starts_at,
   a.municipality_id,r.name as municipality,a.venue,a.cost_text,a.practical_info,a.status,a.registration_open,a.safety_hold,
   (select count(*) from activity_participants x where x.activity_id=a.id and x.status='confirmed')::int as participant_count,
   (select count(*) from activity_participants x where x.activity_id=a.id and x.status='requested')::int as request_count,
   (select x.status from activity_participants x where x.activity_id=a.id and x.user_id=auth.uid()) as my_status,
   (select first_name from profiles where id=a.organizer_id) as organizer_name,
   (select age_of(birth_date) from profiles where id=a.organizer_id) as organizer_age
  from activities a join categories c on c.id=a.category_id join regions r on r.id=a.municipality_id
  where can_see_activity(a);
create view participant_cards as
  select x.activity_id,x.user_id,x.status,p.first_name,age_of(p.birth_date) as age,p.avatar_path
  from activity_participants x join profiles p on p.id=x.user_id join activities a on a.id=x.activity_id
  where can_see_activity(a) and (x.status='confirmed' or a.organizer_id=auth.uid() or x.user_id=auth.uid()) and x.status in ('confirmed','requested');
create view group_cards as
  select g.id,g.owner_id,g.name,g.description,g.rules,g.municipality_id,r.name as municipality,g.category_id,
   (select count(*) from group_members m where m.group_id=g.id)::int as member_count,
   exists(select 1 from group_members m where m.group_id=g.id and m.user_id=auth.uid()) as is_member,
   exists(select 1 from group_members m where m.group_id=g.id and m.user_id=auth.uid() and m.role='admin') as is_admin
  from groups g left join regions r on r.id=g.municipality_id where can_see_group(g);
create view message_rows as
  select m.id,m.activity_id,m.group_id,m.sender_id,m.body,m.created_at,p.first_name as sender_name
  from messages m join profiles p on p.id=m.sender_id
  where not m.hidden and can_chat(m.activity_id,m.group_id) and not is_blocked_pair(m.sender_id,auth.uid());
create view blocked_cards as
  select b.blocked_id as id, p.first_name from blocks b join profiles p on p.id=b.blocked_id where b.blocker_id=auth.uid();
create view my_chats as
  select 'activity'::text as kind, a.id, a.title as name, a.starts_at as sort_at
    from activities a join activity_participants x on x.activity_id=a.id and x.user_id=auth.uid() and x.status='confirmed' where a.status not in ('rejected','cancelled')
  union all
  select 'group', g.id, g.name, g.created_at from groups g join group_members m on m.group_id=g.id and m.user_id=auth.uid();

-- RLS
alter table regions enable row level security; alter table categories enable row level security; alter table staff_roles enable row level security;
alter table banned_emails enable row level security; alter table profiles enable row level security; alter table activities enable row level security;
alter table activity_participants enable row level security; alter table groups enable row level security; alter table group_members enable row level security;
alter table messages enable row level security; alter table notifications enable row level security; alter table blocks enable row level security;
alter table reports enable row level security; alter table appeals enable row level security; alter table admin_log enable row level security;

create policy regions_read on regions for select using (true);
create policy categories_read on categories for select to authenticated using (true);
create policy profiles_own on profiles for select to authenticated using (id=auth.uid() or staff_role() is not null);
create policy profiles_update_own on profiles for update to authenticated using (id=auth.uid()) with check (id=auth.uid());
create policy notif_own on notifications for select to authenticated using (user_id=auth.uid());
create policy staff_self on staff_roles for select to authenticated using (user_id=auth.uid());
create policy reports_staff on reports for select to authenticated using (staff_role() is not null);
create policy appeals_own on appeals for select to authenticated using (user_id=auth.uid() or staff_role() is not null);
create policy adminlog_staff on admin_log for select to authenticated using (staff_role() in ('owner','head_admin'));
create policy blocks_own on blocks for select to authenticated using (blocker_id=auth.uid());
create policy staff_activities on activities for select to authenticated using (staff_role() is not null);
create policy staff_groups on groups for select to authenticated using (staff_role() is not null);
create policy staff_messages on messages for select to authenticated using (staff_role() in ('owner','head_admin','admin','moderator'));
create policy cat_staff_write on categories for all to authenticated using (staff_role() in ('owner','head_admin','admin')) with check (staff_role() in ('owner','head_admin','admin'));
create policy regions_staff_write on regions for all to authenticated using (staff_role() in ('owner','head_admin','admin')) with check (staff_role() in ('owner','head_admin','admin'));

-- privileges: default deny, then grant minimum
revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
grant select on regions to anon;
grant select on regions, categories, notifications, blocks, staff_roles, reports, appeals, admin_log, activities, groups, profiles to authenticated;
grant insert, update, delete on categories, regions to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant update(bio, interests, avatar_path, municipality_id, language, notify_messages, notify_activities, allow_contact) on profiles to authenticated;
grant select on member_cards, activity_cards, participant_cards, group_cards, message_rows, blocked_cards, my_chats to authenticated;
grant execute on function my_profile_row(), is_member(), my_section(), my_age_group(), staff_role(), is_staff(), is_blocked_pair(uuid,uuid), user_age_group(uuid), same_circle(uuid),
  can_see_activity(activities), can_see_group(groups), can_chat(uuid,uuid), age_of(date) to authenticated;
grant execute on function age_of(date) to anon;
grant execute on function create_activity(text,int,text,timestamptz,int,text,text,text), request_join(uuid), respond_join(uuid,uuid,bool), leave_activity(uuid),
  set_registration_open(uuid,bool), request_admin_review(uuid), cancel_activity(uuid), admin_review_activity(uuid,bool,text), admin_set_verification(uuid,text,text),
  create_group(text,text,text,int,int), join_group(uuid), leave_group(uuid), send_message(uuid,uuid,text), block_user(uuid), unblock_user(uuid),
  report_content(text,uuid,text,text), submit_appeal(text), mark_notifications_read(), export_my_data(), delete_my_account() to authenticated;

-- storage: private avatar bucket, visible only to same-section/age-group verified members
insert into storage.buckets(id,name,public) values('avatars','avatars',false) on conflict do nothing;
create policy avatars_read on storage.objects for select to authenticated using (bucket_id='avatars' and
  ((storage.foldername(name))[1]=auth.uid()::text or same_circle(((storage.foldername(name))[1])::uuid)));
create policy avatars_write on storage.objects for insert to authenticated with check (bucket_id='avatars' and (storage.foldername(name))[1]=auth.uid()::text);
create policy avatars_update on storage.objects for update to authenticated using (bucket_id='avatars' and (storage.foldername(name))[1]=auth.uid()::text);
create policy avatars_delete on storage.objects for delete to authenticated using (bucket_id='avatars' and (storage.foldername(name))[1]=auth.uid()::text);

-- seed
insert into categories(slug,name_no,name_en,icon) values
('fotball','Fotball','Football','soccerball'),('basketball','Basketball','Basketball','basketball'),('volleyball','Volleyball','Volleyball','volleyball'),
('padel','Padel','Padel','tennis.racket'),('trening','Trening','Workout','dumbbell'),('svomming','Svømming','Swimming','figure.pool.swim'),
('kampsport','Kampsport','Martial arts','figure.martial.arts'),('gaturer','Gåturer','Walks','figure.walk'),('fjellturer','Fjellturer','Mountain hikes','mountain.2'),
('friluftsliv','Friluftsliv','Outdoors','tent'),('kafe','Kafébesøk','Café','cup.and.saucer'),('restaurant','Restaurantbesøk','Restaurant','fork.knife'),
('bowling','Bowling','Bowling','figure.bowling'),('biljard','Biljard','Billiards','circle.grid.3x3'),('gaming','Gaming','Gaming','gamecontroller'),
('brettspill','Brettspill','Board games','dice'),('kino','Kino','Cinema','film'),('studier','Studier','Study','book'),('sprak','Språklæring','Language learning','character.bubble'),
('islamske-samlinger','Islamske samlinger','Islamic gatherings','moon.stars'),('moske','Moskébesøk','Mosque visit','building.columns'),('koran','Koranlesing','Quran reading','book.closed'),
('frivillig','Frivillig arbeid','Volunteering','hands.sparkles'),('reise','Reiseaktiviteter','Travel','airplane'),('sosialt','Sosiale sammenkomster','Social gatherings','person.3'),
('annet','Andre aktiviteter','Other','sparkles');
insert into regions(name,county) values
('Oslo','Oslo'),('Bærum','Akershus'),('Asker','Akershus'),('Lillestrøm','Akershus'),('Lørenskog','Akershus'),('Rælingen','Akershus'),('Nittedal','Akershus'),
('Ullensaker','Akershus'),('Nordre Follo','Akershus'),('Vestby','Akershus'),('Ås','Akershus'),('Enebakk','Akershus'),('Gjerdrum','Akershus'),
('Drammen','Buskerud'),('Lier','Buskerud'),('Kongsberg','Buskerud'),('Ringerike','Buskerud'),('Fredrikstad','Østfold'),('Sarpsborg','Østfold'),('Moss','Østfold'),
('Halden','Østfold'),('Indre Østfold','Østfold'),('Hamar','Innlandet'),('Gjøvik','Innlandet'),('Lillehammer','Innlandet'),('Elverum','Innlandet'),
('Skien','Telemark'),('Porsgrunn','Telemark'),('Larvik','Vestfold'),('Sandefjord','Vestfold'),('Tønsberg','Vestfold'),('Horten','Vestfold'),
('Kristiansand','Agder'),('Arendal','Agder'),('Grimstad','Agder'),('Stavanger','Rogaland'),('Sandnes','Rogaland'),('Sola','Rogaland'),('Haugesund','Rogaland'),
('Bergen','Vestland'),('Ålesund','Møre og Romsdal'),('Molde','Møre og Romsdal'),('Kristiansund','Møre og Romsdal'),('Trondheim','Trøndelag'),('Steinkjer','Trøndelag'),
('Bodø','Nordland'),('Narvik','Nordland'),('Tromsø','Troms'),('Harstad','Troms'),('Alta','Finnmark');
insert into regions(name,county,kind,parent_id) select t.n,r.county,'tettsted',r.id from (values ('Strømmen','Lillestrøm'),('Sandvika','Bærum'),('Jessheim','Ullensaker'),('Kjeller','Lillestrøm'),('Skedsmokorset','Lillestrøm')) t(n,p) join regions r on r.name=t.p and r.kind='kommune';

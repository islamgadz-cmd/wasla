-- 011: the owner role can read everything (both sections, all age groups).
-- Other staff stay section-bound. Joining/requesting stays limited to the
-- owner's own section: owner can look, not participate across sections.

create or replace function is_owner() returns bool language sql stable security definer set search_path=public as $$
  select coalesce((select role='owner' from staff_roles where user_id=auth.uid()),false) $$;
revoke execute on function is_owner() from public, anon;
grant execute on function is_owner() to authenticated;

create or replace function can_see_activity(a activities) returns bool language sql stable security definer set search_path=public as $$
  select is_owner() or (is_member() and a.section=my_section() and a.age_group=my_age_group() and not is_blocked_pair(a.organizer_id,auth.uid())) $$;
create or replace function can_see_group(g groups) returns bool language sql stable security definer set search_path=public as $$
  select is_owner() or (is_member() and g.section=my_section() and g.age_group=my_age_group()) $$;

create or replace function safe_profiles() returns table(
  id uuid, first_name text, age int, municipality_id int, bio text,
  interests text[], avatar_path text, allow_contact text)
language sql stable security definer set search_path=public as $$
  select p.id, p.first_name, age_of(p.birth_date), p.municipality_id, p.bio, p.interests, p.avatar_path, p.allow_contact
  from profiles p where p.verification_status='approved' and (is_owner() or same_circle(p.id)) $$;
create or replace function safe_profile(u uuid) returns table(
  id uuid, first_name text, age int, municipality_id int, bio text,
  interests text[], avatar_path text, allow_contact text)
language sql stable security definer set search_path=public as $$
  select p.id, p.first_name, age_of(p.birth_date), p.municipality_id, p.bio, p.interests, p.avatar_path, p.allow_contact
  from profiles p where p.id=u and p.verification_status='approved'
    and (is_owner() or u=auth.uid() or same_circle(u)
         or exists(select 1 from blocks b where b.blocker_id=auth.uid() and b.blocked_id=u)) $$;

drop policy if exists owner_activities on activities;
create policy owner_activities on activities for select to authenticated using (is_owner());
drop policy if exists owner_groups on groups;
create policy owner_groups on groups for select to authenticated using (is_owner());
drop policy if exists owner_participants on activity_participants;
create policy owner_participants on activity_participants for select to authenticated using (is_owner());
drop policy if exists owner_group_members on group_members;
create policy owner_group_members on group_members for select to authenticated using (is_owner());
drop policy if exists owner_messages on messages;
create policy owner_messages on messages for select to authenticated using (is_owner() and not hidden);

-- participation stays within the user's own section
create or replace function request_join(aid uuid) returns void language plpgsql security definer set search_path=public as $$
declare a activities;
begin
  select * into a from activities where id=aid;
  if a.id is null or not can_see_activity(a) or not is_member() or a.section<>my_section() or a.age_group<>my_age_group() then raise exception 'NOT_ALLOWED'; end if;
  if a.status in ('rejected','cancelled','completed') or a.starts_at<now() or not a.registration_open or a.safety_hold then raise exception 'REGISTRATION_CLOSED'; end if;
  insert into activity_participants(activity_id,user_id,status) values(aid,auth.uid(),'requested')
   on conflict(activity_id,user_id) do update set status='requested' where activity_participants.status='withdrawn';
  perform notify(a.organizer_id,'join_request','Ny deltakerforespørsel',a.title,aid);
end $$;
create or replace function join_group(gid uuid) returns void language plpgsql security definer set search_path=public as $$
declare g groups;
begin select * into g from groups where id=gid;
  if g.id is null or not can_see_group(g) or not is_member() or g.section<>my_section() or g.age_group<>my_age_group() then raise exception 'NOT_ALLOWED'; end if;
  insert into group_members(group_id,user_id) values(gid,auth.uid()) on conflict do nothing; end $$;

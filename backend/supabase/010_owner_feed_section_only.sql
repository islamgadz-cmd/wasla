-- 010: even staff/owner browses only their own section+age group in the feed.
-- Cross-section content is reachable only through moderation (reports,
-- verification queue, admin RPCs), which check staff_role() themselves.
-- Mirrors: can_see_activity/can_see_group lose the is_staff() override;
-- safe_profile(s) lose the staff bypass; 008 read policies drop staff branch;
-- staff_activities/staff_groups/staff_messages table policies are dropped
-- (admin RPCs are SECURITY DEFINER and unaffected).

create or replace function can_see_activity(a activities) returns bool language sql stable security definer set search_path=public as $$
  select is_member() and a.section=my_section() and a.age_group=my_age_group() and not is_blocked_pair(a.organizer_id,auth.uid()) $$;

create or replace function can_see_group(g groups) returns bool language sql stable security definer set search_path=public as $$
  select is_member() and g.section=my_section() and g.age_group=my_age_group() $$;

create or replace function safe_profiles() returns table(
  id uuid, first_name text, age int, municipality_id int, bio text,
  interests text[], avatar_path text, allow_contact text)
language sql stable security definer set search_path=public as $$
  select p.id, p.first_name, age_of(p.birth_date), p.municipality_id, p.bio,
         p.interests, p.avatar_path, p.allow_contact
  from profiles p
  where p.verification_status = 'approved' and same_circle(p.id)
$$;

create or replace function safe_profile(u uuid) returns table(
  id uuid, first_name text, age int, municipality_id int, bio text,
  interests text[], avatar_path text, allow_contact text)
language sql stable security definer set search_path=public as $$
  select p.id, p.first_name, age_of(p.birth_date), p.municipality_id, p.bio,
         p.interests, p.avatar_path, p.allow_contact
  from profiles p
  where p.id = u and p.verification_status = 'approved'
    and (u = auth.uid() or same_circle(u)
         or exists(select 1 from blocks b where b.blocker_id = auth.uid() and b.blocked_id = u))
$$;

drop policy if exists staff_activities on activities;
drop policy if exists staff_groups on groups;
drop policy if exists staff_messages on messages;

drop policy if exists activities_member_read on activities;
create policy activities_member_read on activities for select to authenticated using (
  is_member() and section = my_section() and age_group = my_age_group()
  and not is_blocked_pair(organizer_id, auth.uid()));

drop policy if exists groups_member_read on groups;
create policy groups_member_read on groups for select to authenticated using (
  is_member() and section = my_section() and age_group = my_age_group());

drop policy if exists participants_read on activity_participants;
create policy participants_read on activity_participants for select to authenticated using (
  exists(select 1 from activities a where a.id = activity_id
         and is_member() and a.section = my_section() and a.age_group = my_age_group()
         and not is_blocked_pair(a.organizer_id, auth.uid()))
  and (status = 'confirmed' or user_id = auth.uid()
       or exists(select 1 from activities a where a.id = activity_id and a.organizer_id = auth.uid())));

drop policy if exists group_members_read on group_members;
create policy group_members_read on group_members for select to authenticated using (
  exists(select 1 from groups g where g.id = group_id
         and is_member() and g.section = my_section() and g.age_group = my_age_group()));

drop policy if exists messages_member_read on messages;
create policy messages_member_read on messages for select to authenticated using (
  not hidden and not is_blocked_pair(sender_id, auth.uid()) and (
    can_chat(activity_id, group_id)
    or (receiver_id is not null and (
      (sender_id = auth.uid() and can_direct_chat(receiver_id))
      or (receiver_id = auth.uid() and can_direct_chat(sender_id))))));

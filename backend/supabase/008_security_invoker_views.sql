-- 008: make read views run as the caller (security_invoker) instead of the
-- owner, mirror the view filters as RLS select policies on the base tables,
-- and route profile reads through safe_profile(s), which only ever return
-- display-safe columns for people the caller may see. Also revoke PUBLIC/anon
-- EXECUTE on helper and DM functions (authenticated keeps it).

create function safe_profiles() returns table(
  id uuid, first_name text, age int, municipality_id int, bio text,
  interests text[], avatar_path text, allow_contact text)
language sql stable security definer set search_path=public as $$
  select p.id, p.first_name, age_of(p.birth_date), p.municipality_id, p.bio,
         p.interests, p.avatar_path, p.allow_contact
  from profiles p
  where p.verification_status = 'approved'
    and (staff_role() is not null or same_circle(p.id))
$$;

create function safe_profile(u uuid) returns table(
  id uuid, first_name text, age int, municipality_id int, bio text,
  interests text[], avatar_path text, allow_contact text)
language sql stable security definer set search_path=public as $$
  select p.id, p.first_name, age_of(p.birth_date), p.municipality_id, p.bio,
         p.interests, p.avatar_path, p.allow_contact
  from profiles p
  where p.id = u and p.verification_status = 'approved'
    and (staff_role() is not null or u = auth.uid() or same_circle(u)
         or exists(select 1 from blocks b where b.blocker_id = auth.uid() and b.blocked_id = u))
$$;

revoke execute on function safe_profiles(), safe_profile(uuid) from public, anon;
grant execute on function safe_profiles(), safe_profile(uuid) to authenticated;

-- base-table read policies mirroring the view filters (for invoker views)
drop policy if exists activities_member_read on activities;
create policy activities_member_read on activities for select to authenticated using (
  staff_role() is not null
  or (is_member() and section = my_section() and age_group = my_age_group()
      and not is_blocked_pair(organizer_id, auth.uid())));

drop policy if exists groups_member_read on groups;
create policy groups_member_read on groups for select to authenticated using (
  staff_role() is not null
  or (is_member() and section = my_section() and age_group = my_age_group()));

drop policy if exists participants_read on activity_participants;
create policy participants_read on activity_participants for select to authenticated using (
  exists(select 1 from activities a where a.id = activity_id
         and (staff_role() is not null
              or (is_member() and a.section = my_section() and a.age_group = my_age_group()
                  and not is_blocked_pair(a.organizer_id, auth.uid()))))
  and (status = 'confirmed' or user_id = auth.uid()
       or exists(select 1 from activities a where a.id = activity_id and a.organizer_id = auth.uid())));

drop policy if exists group_members_read on group_members;
create policy group_members_read on group_members for select to authenticated using (
  exists(select 1 from groups g where g.id = group_id
         and (staff_role() is not null
              or (is_member() and g.section = my_section() and g.age_group = my_age_group()))));

drop policy if exists messages_member_read on messages;
create policy messages_member_read on messages for select to authenticated using (
  staff_role() is not null
  or (not hidden and not is_blocked_pair(sender_id, auth.uid()) and (
    can_chat(activity_id, group_id)
    or (receiver_id is not null and (
      (sender_id = auth.uid() and can_direct_chat(receiver_id))
      or (receiver_id = auth.uid() and can_direct_chat(sender_id)))))));

-- recreate the eight views as security_invoker, reading profiles only via safe_profile(s)
create or replace view member_cards with (security_invoker = true) as
  select p.id, p.first_name, p.age, r.name as municipality, p.bio, p.interests, p.avatar_path, true as verified
  from safe_profiles() p left join regions r on r.id = p.municipality_id;

create or replace view activity_cards with (security_invoker = true) as
  select a.id,a.organizer_id,a.section,a.age_group,a.category_id,c.name_no as category_no,c.name_en as category_en,c.icon as category_icon,a.title,a.description,a.starts_at,
   a.municipality_id,r.name as municipality,a.venue,a.cost_text,a.practical_info,a.status,a.registration_open,a.safety_hold,
   (select count(*) from activity_participants x where x.activity_id=a.id and x.status='confirmed')::int as participant_count,
   (select count(*) from activity_participants x where x.activity_id=a.id and x.status='requested')::int as request_count,
   (select x.status from activity_participants x where x.activity_id=a.id and x.user_id=auth.uid()) as my_status,
   (select first_name from safe_profile(a.organizer_id)) as organizer_name,
   (select age from safe_profile(a.organizer_id)) as organizer_age,
   a.created_at
  from activities a join categories c on c.id=a.category_id join regions r on r.id=a.municipality_id
  where can_see_activity(a);

create or replace view participant_cards with (security_invoker = true) as
  select x.activity_id, x.user_id, x.status, p.first_name, p.age, p.avatar_path, p.allow_contact
  from activity_participants x join safe_profile(x.user_id) p on true
  join activities a on a.id = x.activity_id
  where can_see_activity(a) and (x.status = 'confirmed' or a.organizer_id = auth.uid() or x.user_id = auth.uid())
    and x.status in ('confirmed','requested');

create or replace view group_cards with (security_invoker = true) as
  select g.id,g.owner_id,g.name,g.description,g.rules,g.municipality_id,r.name as municipality,g.category_id,
   (select count(*) from group_members m where m.group_id=g.id)::int as member_count,
   exists(select 1 from group_members m where m.group_id=g.id and m.user_id=auth.uid()) as is_member,
   exists(select 1 from group_members m where m.group_id=g.id and m.user_id=auth.uid() and m.role='admin') as is_admin
  from groups g left join regions r on r.id=g.municipality_id where can_see_group(g);

create or replace view group_member_cards with (security_invoker = true) as
  select m.group_id, p.id as user_id, p.first_name, p.age, p.avatar_path, m.role, p.allow_contact
  from group_members m join safe_profile(m.user_id) p on true
  join groups g on g.id=m.group_id where can_see_group(g);

create or replace view message_rows with (security_invoker = true) as
  select m.id, m.activity_id, m.group_id, m.sender_id, m.body, m.created_at, p.first_name as sender_name,
    m.receiver_id,
    case when m.receiver_id is not null then case when m.sender_id = auth.uid() then m.receiver_id else m.sender_id end end as other_id
  from messages m join safe_profile(m.sender_id) p on true
  where not m.hidden and not is_blocked_pair(m.sender_id, auth.uid()) and (
    can_chat(m.activity_id, m.group_id)
    or (m.receiver_id is not null and (
      (m.sender_id = auth.uid() and can_direct_chat(m.receiver_id))
      or (m.receiver_id = auth.uid() and can_direct_chat(m.sender_id))))) ;

create or replace view blocked_cards with (security_invoker = true) as
  select b.blocked_id as id, p.first_name
  from blocks b join safe_profile(b.blocked_id) p on true
  where b.blocker_id = auth.uid();

create or replace view my_chats with (security_invoker = true) as
  select 'activity'::text as kind, a.id, a.title as name, a.starts_at as sort_at,
    (select m.body from messages m where m.activity_id = a.id order by m.created_at desc limit 1) as last_body
    from activities a join activity_participants x on x.activity_id = a.id and x.user_id = auth.uid() and x.status = 'confirmed' where a.status not in ('rejected','cancelled')
  union all
  select 'group', g.id, g.name, g.created_at,
    (select m.body from messages m where m.group_id = g.id order by m.created_at desc limit 1)
    from groups g join group_members m on m.group_id = g.id and m.user_id = auth.uid()
  union all
  select 'direct', other, p.first_name, max(m.created_at),
    (select m2.body from messages m2 where (m2.sender_id = auth.uid() and m2.receiver_id = other) or (m2.receiver_id = auth.uid() and m2.sender_id = other) order by m2.created_at desc limit 1)
    from (select case when sender_id = auth.uid() then receiver_id else sender_id end as other from messages
          where receiver_id is not null and (sender_id = auth.uid() or receiver_id = auth.uid())) o
    join messages m on (m.sender_id = auth.uid() and m.receiver_id = o.other) or (m.receiver_id = auth.uid() and m.sender_id = o.other)
    left join safe_profile(o.other) p on true
    where can_direct_chat(o.other) and not is_blocked_pair(o.other, auth.uid())
    group by o.other, p.first_name;

grant select on member_cards, activity_cards, participant_cards, group_cards,
  group_member_cards, message_rows, blocked_cards, my_chats to authenticated;

-- authenticated-only execution for helper + DM functions
revoke execute on function shares_context(uuid), can_direct_chat(uuid), send_direct_message(uuid, text) from public, anon;
grant execute on function shares_context(uuid), can_direct_chat(uuid), send_direct_message(uuid, text) to authenticated;
revoke execute on function is_member(), my_section(), my_age_group(), staff_role(), is_staff(),
  is_blocked_pair(uuid, uuid), same_circle(uuid), can_see_activity(activities), can_see_group(groups),
  can_chat(uuid, uuid), user_age_group(uuid), age_of(date) from public, anon;
grant execute on function is_member(), my_section(), my_age_group(), staff_role(), is_staff(),
  is_blocked_pair(uuid, uuid), same_circle(uuid), can_see_activity(activities), can_see_group(groups),
  can_chat(uuid, uuid), user_age_group(uuid), age_of(date) to authenticated;

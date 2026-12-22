-- Phase 6: direct (1-to-1) messages. Same rules as the app promises:
-- approved members only, same section + age group (same_circle), recipient's
-- allow_contact setting honoured, minors only with people they already share
-- an activity or group with, blocked pairs can neither send nor read.

alter table messages add column if not exists receiver_id uuid references auth.users(id) on delete cascade;
alter table messages drop constraint if exists messages_check;
alter table messages drop constraint if exists messages_target_check;
alter table messages add constraint messages_target_check check (
  (activity_id is not null)::int + (group_id is not null)::int + (receiver_id is not null)::int = 1);
create index if not exists messages_receiver_idx on messages(receiver_id, created_at);

create function shares_context(u uuid) returns bool language sql stable security definer set search_path=public as $$
  select exists(select 1 from activity_participants x join activity_participants y
      on y.activity_id=x.activity_id and y.user_id=auth.uid() and y.status='confirmed'
    where x.user_id=u and x.status='confirmed')
    or exists(select 1 from group_members x join group_members y
      on y.group_id=x.group_id and y.user_id=auth.uid()
    where x.user_id=u) $$;

create function can_direct_chat(u uuid) returns bool language sql stable security definer set search_path=public as $$
  select is_member() and u is not null and u <> auth.uid() and same_circle(u) and (
    select case p.allow_contact
      when 'nobody' then false
      when 'shared_activities' then shares_context(u)
      when 'members' then my_age_group() = 'adult' or shares_context(u)
      else false end
    from profiles p where p.id = u) $$;

create function send_direct_message(other uuid, p_body text) returns uuid language plpgsql security definer set search_path=public as $$
declare mid uuid; sender text;
begin
  if not can_direct_chat(other) then raise exception 'DM_NOT_ALLOWED'; end if;
  select first_name into sender from profiles where id = auth.uid();
  insert into messages(receiver_id, sender_id, body) values(other, auth.uid(), btrim(p_body)) returning messages.id into mid;
  if exists(select 1 from profiles where id = other and notify_messages) then
    perform notify(other, 'direct_message', 'Ny melding', sender, null);
  end if;
  return mid;
end $$;

-- message_rows: add receiver/other columns at the end; DM rows visible only to the pair
create or replace view message_rows as
  select m.id, m.activity_id, m.group_id, m.sender_id, m.body, m.created_at, p.first_name as sender_name,
    m.receiver_id,
    case when m.receiver_id is not null then case when m.sender_id = auth.uid() then m.receiver_id else m.sender_id end end as other_id
  from messages m join profiles p on p.id = m.sender_id
  where not m.hidden and not is_blocked_pair(m.sender_id, auth.uid()) and (
    can_chat(m.activity_id, m.group_id)
    or (m.receiver_id is not null and (
      (m.sender_id = auth.uid() and can_direct_chat(m.receiver_id))
      or (m.receiver_id = auth.uid() and can_direct_chat(m.sender_id))))) ;

-- my_chats: add last_body for previews, plus direct conversations
create or replace view my_chats as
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
    join profiles p on p.id = o.other
    where can_direct_chat(o.other) and not is_blocked_pair(o.other, auth.uid())
    group by o.other, p.first_name;

-- expose allow_contact so the app can hide/disable DM entry points honestly
create or replace view participant_cards as
  select x.activity_id, x.user_id, x.status, p.first_name, age_of(p.birth_date) as age, p.avatar_path, p.allow_contact
  from activity_participants x join profiles p on p.id = x.user_id join activities a on a.id = x.activity_id
  where can_see_activity(a) and (x.status = 'confirmed' or a.organizer_id = auth.uid() or x.user_id = auth.uid()) and x.status in ('confirmed','requested');

create or replace view group_member_cards as
  select m.group_id, p.id as user_id, p.first_name, age_of(p.birth_date) as age, p.avatar_path, m.role, p.allow_contact
  from group_members m join profiles p on p.id = m.user_id join groups g on g.id = m.group_id where can_see_group(g);

grant select on participant_cards, group_member_cards, my_chats, message_rows to authenticated;
grant execute on function shares_context(uuid), can_direct_chat(uuid), send_direct_message(uuid, text) to authenticated;

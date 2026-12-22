create or replace view activity_cards as
  select a.id,a.organizer_id,a.section,a.age_group,a.category_id,c.name_no as category_no,c.name_en as category_en,c.icon as category_icon,a.title,a.description,a.starts_at,
   a.municipality_id,r.name as municipality,a.venue,a.cost_text,a.practical_info,a.status,a.registration_open,a.safety_hold,
   (select count(*) from activity_participants x where x.activity_id=a.id and x.status='confirmed')::int as participant_count,
   (select count(*) from activity_participants x where x.activity_id=a.id and x.status='requested')::int as request_count,
   (select x.status from activity_participants x where x.activity_id=a.id and x.user_id=auth.uid()) as my_status,
   (select first_name from profiles where id=a.organizer_id) as organizer_name,
   (select age_of(birth_date) from profiles where id=a.organizer_id) as organizer_age,
   a.created_at
  from activities a join categories c on c.id=a.category_id join regions r on r.id=a.municipality_id
  where can_see_activity(a);
create view group_member_cards as
  select m.group_id,p.id as user_id,p.first_name,age_of(p.birth_date) as age,p.avatar_path,m.role
  from group_members m join profiles p on p.id=m.user_id join groups g on g.id=m.group_id where can_see_group(g);
grant select on activity_cards, group_member_cards to authenticated;

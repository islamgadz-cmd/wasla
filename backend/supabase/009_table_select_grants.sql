-- 009: security_invoker views (008) need table-level SELECT for authenticated;
-- RLS policies still decide which rows each user can see.
grant select on activities, activity_participants, groups, group_members, messages, blocks to authenticated;

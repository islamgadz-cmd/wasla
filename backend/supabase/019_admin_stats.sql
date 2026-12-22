-- 019: aggregate admin statistics. Prepared only -- do not apply to production until reviewed and approved.
-- Returns counts only (no names, emails or profiles). Access is through a SECURITY DEFINER RPC
-- restricted to owner / head_admin / admin; moderators and regular users are refused.
-- "waiting" means verification_status='pending'. Activities are labelled approved/agreed, not
-- completed: the schema has a 'completed' status but no code path sets it, so the database does
-- not actually record that a meeting took place.

create or replace function public.admin_stats()
returns table (
  brothers_registered bigint,
  sisters_registered bigint,
  total_registered bigint,
  brothers_approved bigint,
  sisters_approved bigint,
  approved bigint,
  waiting bigint,
  activities_total bigint,
  approved_activities bigint
)
language plpgsql stable security definer set search_path=public as $$
begin
  if auth.uid() is null then raise exception 'NOT_ALLOWED'; end if;
  if coalesce(staff_role(),'') not in ('owner','head_admin','admin') then raise exception 'NOT_ALLOWED'; end if;
  return query
    select
      count(*) filter (where p.declared_section='brothers'),
      count(*) filter (where p.declared_section='sisters'),
      count(*),
      count(*) filter (where p.declared_section='brothers' and p.verification_status='approved'),
      count(*) filter (where p.declared_section='sisters' and p.verification_status='approved'),
      count(*) filter (where p.verification_status='approved'),
      count(*) filter (where p.verification_status='pending'),
      (select count(*) from public.activities),
      (select count(*) from public.activities where status in ('auto_approved','manually_approved','completed'))
    from public.profiles p;
end $$;

revoke all on function public.admin_stats() from public, anon;
grant execute on function public.admin_stats() to authenticated;

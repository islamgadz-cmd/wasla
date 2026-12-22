-- 018: private user feedback (separate from bullying reports).
-- Prepared only -- do not apply to production until reviewed and approved.
-- Access is through SECURITY DEFINER RPCs only. The table itself grants
-- SELECT to authenticated (admins read via RLS); no client can INSERT/UPDATE/DELETE directly.

create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null check (category in ('bug','suggestion','other')),
  title text not null check (char_length(btrim(title)) between 3 and 80),
  body text not null check (char_length(btrim(body)) between 10 and 1000),
  status text not null default 'new' check (status in ('new','in_progress','resolved')),
  created_at timestamptz not null default now()
);
alter table public.feedback enable row level security;
revoke all on public.feedback from public, anon, authenticated;
grant select on public.feedback to authenticated;
-- Only owner / head_admin / admin may read. Moderators do not see feedback.
create policy feedback_admin_read on public.feedback for select to authenticated
  using (coalesce(staff_role(),'') in ('owner','head_admin','admin'));
create policy feedback_owner_read on public.feedback for select to authenticated
  using (user_id = auth.uid());

create or replace function submit_feedback(p_category text, p_title text, p_body text)
returns uuid language plpgsql security definer set search_path=public as $$
declare v_user uuid := auth.uid(); v_title text := btrim(coalesce(p_title,'')); v_body text := btrim(coalesce(p_body,'')); v_id uuid;
begin
  if v_user is null then raise exception 'NOT_ALLOWED'; end if;
  if p_category is null or p_category not in ('bug','suggestion','other')
     or char_length(v_title) not between 3 and 80
     or char_length(v_body) not between 10 and 1000 then
    raise exception 'BAD_FEEDBACK';
  end if;
  -- Server-side rate limiting: at most 5 feedback messages per hour per user.
  if (select count(*) from public.feedback where user_id = v_user and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'RATE_LIMITED';
  end if;
  insert into public.feedback(user_id, category, title, body) values (v_user, p_category, v_title, v_body) returning id into v_id;
  return v_id;
end $$;

create or replace function list_feedback()
returns table(id uuid, category text, title text, body text, status text, created_at timestamptz, sender_name text)
language plpgsql stable security definer set search_path=public as $$
begin
  if coalesce(staff_role(),'') not in ('owner','head_admin','admin') then raise exception 'NOT_ALLOWED'; end if;
  return query
    select f.id, f.category, f.title, f.body, f.status, f.created_at, p.first_name
    from public.feedback f left join public.profiles p on p.id = f.user_id
    order by f.created_at desc limit 200;
end $$;

create or replace function set_feedback_status(p_feedback_id uuid, p_status text)
returns void language plpgsql security definer set search_path=public as $$
begin
  if coalesce(staff_role(),'') not in ('owner','head_admin','admin') then raise exception 'NOT_ALLOWED'; end if;
  if p_status is null or p_status not in ('new','in_progress','resolved') then raise exception 'BAD_FEEDBACK'; end if;
  update public.feedback set status = p_status where id = p_feedback_id;
  if not found then raise exception 'NOT_FOUND'; end if;
  perform log_admin('feedback_status:' || p_status, null, p_feedback_id, null);
end $$;

revoke all on function submit_feedback(text,text,text), list_feedback(), set_feedback_status(uuid,text) from public, anon;
grant execute on function submit_feedback(text,text,text), list_feedback(), set_feedback_status(uuid,text) to authenticated;

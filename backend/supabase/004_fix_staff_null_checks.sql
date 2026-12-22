-- 004: NULL-safe staff checks (staff_role() is NULL for normal users; NOT (NULL IN ...) is NULL and skipped the guard)
create or replace function cancel_activity(aid uuid) returns void language plpgsql security definer set search_path=public as $$
declare a activities; r record;
begin
  select * into a from activities where id=aid;
  if a.organizer_id<>auth.uid() and not (coalesce(staff_role(),'') in ('owner','head_admin','admin','moderator')) then raise exception 'NOT_ALLOWED'; end if;
  update activities set status='cancelled' where id=aid and status not in ('completed');
  for r in select user_id from activity_participants where activity_id=aid and status='confirmed' and user_id<>auth.uid() loop
    perform notify(r.user_id,'activity_cancelled','Møtet er avlyst',a.title,aid); end loop;
  if a.organizer_id<>auth.uid() then perform log_admin('cancel_activity',a.organizer_id,aid,null); end if;
end $$;
create or replace function admin_review_activity(aid uuid,approve bool,note text) returns void language plpgsql security definer set search_path=public as $$
declare a activities;
begin
  if coalesce(staff_role(),'') not in ('owner','head_admin','admin') then raise exception 'NOT_ALLOWED'; end if;
  select * into a from activities where id=aid;
  update activities set status=case when approve then 'manually_approved' else 'rejected' end where id=aid and status='awaiting_admin_approval';
  perform notify(a.organizer_id,case when approve then 'activity_approved' else 'activity_rejected' end,
    case when approve then 'Møtet er godkjent' else 'Møtet ble avslått' end,a.title,aid);
  perform log_admin('review_activity',a.organizer_id,aid,note);
end $$;
create or replace function admin_set_verification(uid uuid,new_status text,note text) returns void language plpgsql security definer set search_path=public,auth as $$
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

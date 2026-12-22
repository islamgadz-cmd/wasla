-- 005: send_message variable name clashed with column id (42702)
create or replace function send_message(aid uuid,gid uuid,p_body text) returns uuid language plpgsql security definer set search_path=public as $$
declare mid uuid;
begin
  if not can_chat(aid,gid) then raise exception 'NOT_ALLOWED'; end if;
  if exists(select 1 from profiles where id=auth.uid() and verification_status<>'approved') then raise exception 'NOT_ALLOWED'; end if;
  insert into messages(activity_id,group_id,sender_id,body) values(aid,gid,auth.uid(),btrim(p_body)) returning messages.id into mid; return mid;
end $$;

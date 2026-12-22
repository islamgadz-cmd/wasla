-- 007: manual verification is the chosen method (no BankID provider).
-- The user requests verification; their own status becomes 'pending' and all
-- staff receive a notification. Staff review the registration data and decide
-- with admin_set_verification (existing). No ID photos / national ID numbers.

create or replace function request_manual_verification() returns void
language plpgsql security definer set search_path=public,auth as $$
declare cur text;
begin
  if auth.uid() is null then raise exception 'NOT_ALLOWED'; end if;
  select verification_status into cur from profiles where id=auth.uid();
  if cur is null then raise exception 'NOT_ALLOWED'; end if;
  if cur not in ('not_verified','rejected') then raise exception 'ALREADY_VERIFIED_OR_PENDING'; end if;
  if exists(select 1 from profiles where id=auth.uid() and (not declared_muslim or not declared_norway or age_of(birth_date)<16)) then
    raise exception 'NOT_ELIGIBLE';
  end if;
  update profiles set verification_status='pending' where id=auth.uid();
  insert into notifications(user_id,kind,title,body,activity_id)
    select user_id,'verification_request','Ny verifiseringsforespørsel','En bruker venter på manuell verifisering',null from staff_roles;
  perform notify(auth.uid(),'verification','Forespørselen er mottatt','En moderator vurderer verifiseringen manuelt',null);
end $$;

-- staff-only queue for the (future) admin panel
create or replace function pending_verifications() returns table(
  user_id uuid, first_name text, birth_date date, municipality_id int,
  declared_section text, language text, created_at timestamptz)
language plpgsql stable security definer set search_path=public as $$
begin
  if coalesce(staff_role(),'') not in ('owner','head_admin','admin','moderator') then raise exception 'NOT_ALLOWED'; end if;
  return query select p.id, p.first_name, p.birth_date, p.municipality_id, p.declared_section, p.language, p.created_at
    from profiles p where p.verification_status='pending' order by p.created_at;
end $$;

revoke all on function request_manual_verification(), pending_verifications() from public, anon;
grant execute on function request_manual_verification(), pending_verifications() to authenticated;

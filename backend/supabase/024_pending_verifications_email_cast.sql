-- Fiks 023: auth.users.email er varchar live, men funksjonen lover text -> "structure of query does not match".
begin;
drop function if exists public.pending_verifications();
create function public.pending_verifications()
returns table(user_id uuid, first_name text, birth_date date, municipality_id integer,
  declared_section text, language text, created_at timestamp with time zone,
  verification_status text, email text)
language plpgsql stable security definer set search_path to 'public', 'auth'
as $$
begin
  if not is_member() or coalesce(staff_role(),'') not in ('owner','head_admin','admin')
    then raise exception 'NOT_ALLOWED'; end if;
  return query select p.id, p.first_name, p.birth_date, p.municipality_id,
      p.declared_section, p.language, p.created_at, p.verification_status, u.email::text
    from public.profiles p left join auth.users u on u.id = p.id
    where p.verification_status in ('pending','not_verified')
    order by case when p.verification_status='pending' then 0 else 1 end, p.created_at;
end $$;
revoke all on function public.pending_verifications() from public, anon;
grant execute on function public.pending_verifications() to authenticated;
notify pgrst, 'reload schema';
commit;

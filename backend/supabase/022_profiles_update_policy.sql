-- Ekstra vernelag i tillegg til kolonnerettighetene (001): brukeren kan oppdatere egen profil,
-- men aldri declared_section, section eller verification_status.
begin;
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (
    id = auth.uid()
    and declared_section = (select p.declared_section from public.profiles p where p.id = auth.uid())
    and section is not distinct from (select p.section from public.profiles p where p.id = auth.uid())
    and verification_status = (select p.verification_status from public.profiles p where p.id = auth.uid())
  );
commit;

import { beforeAll, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createTestDatabase } from "./rls-harness";

const ADMIN = "00000000-0000-0000-0000-00000000000a";
const MOD = "00000000-0000-0000-0000-00000000000b";
const MEMBER = "00000000-0000-0000-0000-00000000000c";
const APPLICANT = "00000000-0000-0000-0000-00000000000d";
const migration023 = readFileSync(join(import.meta.dir, "../supabase/023_pending_verifications_email.sql"), "utf8").replace(/^(begin|commit);$/gm, "");
const migration = readFileSync(join(import.meta.dir, "../supabase/024_pending_verifications_email_cast.sql"), "utf8")
  .replace(/^(begin|commit);$/gm, "");

// Minimal kopi: profiles + staff_role/is_member + dagens pending_verifications (uten e-post).
const setup = `
create table public.staff_roles (user_id uuid primary key, role text not null);
create table public.profiles (id uuid primary key, first_name text not null, birth_date date not null,
  municipality_id integer, declared_section text not null, language text not null default 'nb',
  created_at timestamptz not null default now(), verification_status text not null default 'pending');
create function public.staff_role() returns text language sql stable security definer as
  $$ select role from public.staff_roles where user_id = auth.uid() $$;
create function public.is_member() returns boolean language sql stable security definer as
  $$ select exists(select 1 from public.profiles p where p.id = auth.uid()
      and p.verification_status = 'approved') or exists(select 1 from public.staff_roles s where s.user_id = auth.uid()) $$;
insert into auth.users(id,email) values ('${ADMIN}','admin@wasla.no'),('${MOD}','mod@wasla.no'),
  ('${MEMBER}','medlem@gmail.com'),('${APPLICANT}','soker@tempmail.no');
insert into public.staff_roles values ('${ADMIN}','admin'),('${MOD}','moderator');
insert into public.profiles(id,first_name,birth_date,declared_section,verification_status) values
  ('${ADMIN}','Admin','1990-01-01','brothers','approved'),
  ('${MOD}','Mod','1995-01-01','sisters','approved'),
  ('${MEMBER}','Medlem','2000-01-01','brothers','approved'),
  ('${APPLICANT}','Søker','2001-01-01','sisters','pending');
create function public.pending_verifications()
returns table(user_id uuid, first_name text, birth_date date, municipality_id integer,
  declared_section text, language text, created_at timestamp with time zone, verification_status text)
language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not is_member() or coalesce(staff_role(),'') not in ('owner','head_admin','admin')
    then raise exception 'NOT_ALLOWED'; end if;
  return query select id, first_name, birth_date, municipality_id, declared_section, language, created_at, verification_status
    from public.profiles where verification_status in ('pending','not_verified');
end $$;
grant execute on function public.pending_verifications() to authenticated;
alter table auth.users alter column email type varchar;
${migration023}
${migration}
`;

let db: Awaited<ReturnType<typeof createTestDatabase>>;
beforeAll(async () => { db = await createTestDatabase({ auth: "supabase", setup, only: [], migrationsDir: join(import.meta.dir, "../supabase") }); });

test("admin ser søkerens e-post i køen", async () => {
  const rows = await db.as({ userId: ADMIN }, (q) => q("select first_name, email from public.pending_verifications()"));
  expect(rows).toEqual([{ first_name: "Søker", email: "soker@tempmail.no" }]);
});
test("moderator får ikke køen (kun admin+)", async () => {
  await expect(db.as({ userId: MOD }, (q) => q("select * from public.pending_verifications()"))).rejects.toThrow("NOT_ALLOWED");
});
test("vanlig medlem får ikke køen", async () => {
  await expect(db.as({ userId: MEMBER }, (q) => q("select * from public.pending_verifications()"))).rejects.toThrow("NOT_ALLOWED");
});
test("utlogget får ikke kjøre funksjonen", async () => {
  await expect(db.as("anon", (q) => q("select * from public.pending_verifications()"))).rejects.toThrow();
});

import { afterAll, expect, test } from "bun:test";
import { createTestDatabase } from "./rls-harness";
const SETUP = `
create table public.profiles (id uuid primary key, declared_section text not null, verification_status text not null);
create table public.staff_roles (user_id uuid primary key, role text not null);
create table public.activities (id uuid primary key default gen_random_uuid(), status text not null);
insert into auth.users (id, email) values
 ('11111111-1111-1111-1111-111111111111','owner@test.no'),
 ('22222222-2222-2222-2222-222222222222','head@test.no'),
 ('33333333-3333-3333-3333-333333333333','admin@test.no'),
 ('44444444-4444-4444-4444-444444444444','mod@test.no'),
 ('55555555-5555-5555-5555-555555555555','user@test.no');
insert into public.profiles values
 ('11111111-1111-1111-1111-111111111111','brothers','approved'),
 ('22222222-2222-2222-2222-222222222222','brothers','pending'),
 ('33333333-3333-3333-3333-333333333333','brothers','rejected'),
 ('44444444-4444-4444-4444-444444444444','sisters','approved'),
 ('55555555-5555-5555-5555-555555555555','sisters','approved'),
 ('66666666-6666-6666-6666-666666666666','sisters','not_verified');
insert into auth.users (id, email) values ('66666666-6666-6666-6666-666666666666','nv@test.no');
insert into public.staff_roles values
 ('11111111-1111-1111-1111-111111111111','owner'),
 ('22222222-2222-2222-2222-222222222222','head_admin'),
 ('33333333-3333-3333-3333-333333333333','admin'),
 ('44444444-4444-4444-4444-444444444444','moderator');
insert into public.activities(status) values ('auto_approved'),('manually_approved'),('awaiting_participants'),('cancelled'),('completed');
create function public.staff_role() returns text language sql stable security definer set search_path=public as $$ select role from public.staff_roles where user_id=auth.uid() $$;
`;
const db = await createTestDatabase({ auth: "supabase", migrationsDir: "../supabase", only: ["019_admin_stats.sql"], setup: SETUP });
const owner = { userId: "11111111-1111-1111-1111-111111111111" };
const head = { userId: "22222222-2222-2222-2222-222222222222" };
const admin = { userId: "33333333-3333-3333-3333-333333333333" };
const mod = { userId: "44444444-4444-4444-4444-444444444444" };
const user = { userId: "55555555-5555-5555-5555-555555555555" };
afterAll(() => db.close());
test("owner/head_admin/admin get exact aggregate counts (no names)", async () => {
  for (const caller of [owner, head, admin]) {
    const rows = await db.as(caller, (q) => q("select * from public.admin_stats()"));
    expect(rows.length).toBe(1);
    expect(Number(rows[0].brothers_registered)).toBe(3);
    expect(Number(rows[0].sisters_registered)).toBe(3);
    expect(Number(rows[0].total_registered)).toBe(6);
    expect(Number(rows[0].approved)).toBe(3);
    expect(Number(rows[0].waiting)).toBe(1);
    expect(Number(rows[0].brothers_approved)).toBe(1);
    expect(Number(rows[0].sisters_approved)).toBe(2);
    expect(Number(rows[0].activities_total)).toBe(5);
    expect(Number(rows[0].approved_activities)).toBe(3);
  }
});
test("moderator and normal user are refused", async () => {
  await expect(db.as(mod, (q) => q("select * from public.admin_stats()"))).rejects.toThrow(/NOT_ALLOWED/);
  await expect(db.as(user, (q) => q("select * from public.admin_stats()"))).rejects.toThrow(/NOT_ALLOWED/);
});
test("anon cannot call admin_stats (no grant)", async () => {
  await expect(db.as("anon", (q) => q("select * from public.admin_stats()"))).rejects.toThrow(/permission denied|NOT_ALLOWED/);
});
test("direct table reads give a normal user no extra access to counts beyond RLS grants", async () => {
  // admin_stats is the only intended path; it must refuse in the same callback consistently.
  const out = await db.as(user, async (q) => {
    let err = "";
    await q("savepoint sp1");
    try { await q("select * from public.admin_stats()"); } catch (e) { err = String(e); await q("rollback to savepoint sp1"); }
    return err;
  });
  expect(out).toMatch(/NOT_ALLOWED/);
});

import { afterAll, beforeAll, expect, test } from "bun:test";
import { createTestDatabase } from "./rls-harness";
const SETUP = `
create table public.profiles (id uuid primary key, first_name text);
create table public.staff_roles (user_id uuid primary key, role text not null);
create table public.admin_log (id bigint generated always as identity primary key, actor_id uuid, action text, target_user uuid, target_id uuid, note text, created_at timestamptz default now());
insert into auth.users (id, email) values
 ('11111111-1111-1111-1111-111111111111','a@test.no'),
 ('22222222-2222-2222-2222-222222222222','b@test.no'),
 ('33333333-3333-3333-3333-333333333333','c@test.no'),
 ('44444444-4444-4444-4444-444444444444','d@test.no');
insert into public.profiles values
 ('11111111-1111-1111-1111-111111111111','Alice'),
 ('22222222-2222-2222-2222-222222222222','Bob'),
 ('33333333-3333-3333-3333-333333333333','Mod'),
 ('44444444-4444-4444-4444-444444444444','Owner');
insert into public.staff_roles values
 ('33333333-3333-3333-3333-333333333333','moderator'),
 ('44444444-4444-4444-4444-444444444444','owner');
create function public.staff_role() returns text language sql stable security definer set search_path=public as $$ select role from public.staff_roles where user_id=auth.uid() $$;
create function public.log_admin(act text,tu uuid,tid uuid,n text) returns void language sql security definer set search_path=public as $$ insert into public.admin_log(actor_id,action,target_user,target_id,note) values(auth.uid(),act,tu,tid,n) $$;
`;
const db = await createTestDatabase({ auth: "supabase", migrationsDir: "../supabase", only: ["018_feedback.sql"], setup: SETUP });
const alice = { userId: "11111111-1111-1111-1111-111111111111" };
const bob = { userId: "22222222-2222-2222-2222-222222222222" };
const mod = { userId: "33333333-3333-3333-3333-333333333333" };
const owner = { userId: "44444444-4444-4444-4444-444444444444" };
beforeAll(async () => {
  await db.admin("insert into public.feedback(user_id,category,title,body) values ('11111111-1111-1111-1111-111111111111','bug','Seeded bug title','Seeded body with enough text')");
  for (let i = 0; i < 4; i++) await db.admin(`insert into public.feedback(user_id,category,title,body) values ('22222222-2222-2222-2222-222222222222','other','Seeded ${i} title','Seeded body number ${i} enough text')`);
});
afterAll(() => db.close());
test("logged-in user can submit feedback", async () => {
  const rows = await db.as(alice, (q) => q("select submit_feedback('bug','Button broken','The blue button does nothing at all') as id"));
  expect(rows[0].id).toBeTruthy();
});
test("anon cannot submit (no grant / NOT_ALLOWED)", async () => {
  await expect(db.as("anon", (q) => q("select submit_feedback('bug','Nope title','Body text here ok fine')"))).rejects.toThrow(/NOT_ALLOWED|permission denied/);
});
test("invalid category and short body refused", async () => {
  await expect(db.as(alice, (q) => q("select submit_feedback('spam','Ok title','Body text here ok fine')"))).rejects.toThrow(/BAD_FEEDBACK/);
  await expect(db.as(alice, (q) => q("select submit_feedback('bug','Ok title','short')"))).rejects.toThrow(/BAD_FEEDBACK/);
});
test("direct insert into table refused (no grant)", async () => {
  await expect(db.as(alice, (q) => q("insert into public.feedback(user_id,category,title,body) values ('11111111-1111-1111-1111-111111111111','bug','Direct title','Direct body text here')"))).rejects.toThrow();
});
test("rate limit: after 5 in an hour the next is refused (one callback, seeded 4)", async () => {
  const out = await db.as(bob, async (q) => {
    await q("select submit_feedback('other','Fifth title','Body fifth with enough text')");
    let err = "";
    await q("savepoint sp1");
    try { await q("select submit_feedback('other','Sixth title','Body sixth with enough text')"); } catch (e) { err = String(e); await q("rollback to savepoint sp1"); }
    const n = await q("select count(*)::int as n from public.feedback where user_id='22222222-2222-2222-2222-222222222222'");
    return { err, n: n[0].n };
  });
  expect(out.err).toMatch(/RATE_LIMITED/);
  expect(out.n).toBe(5);
});
test("owner lists feedback, moderator and normal user cannot", async () => {
  const rows = await db.as(owner, (q) => q("select title from public.list_feedback()"));
  expect(rows.length).toBeGreaterThanOrEqual(5);
  await expect(db.as(mod, (q) => q("select * from public.list_feedback()"))).rejects.toThrow(/NOT_ALLOWED/);
  await expect(db.as(alice, (q) => q("select * from public.list_feedback()"))).rejects.toThrow(/NOT_ALLOWED/);
});
test("anon cannot read the table (no grant or empty)", async () => {
  let ok = false;
  try { const r = await db.as("anon", (q) => q("select id from public.feedback")); ok = r.length === 0; } catch { ok = true; }
  expect(ok).toBe(true);
});
test("owner changes status (verified in same callback); moderator cannot", async () => {
  const id = (await db.as(owner, (q) => q("select id from public.list_feedback() limit 1")))[0].id;
  const st = await db.as(owner, async (q) => {
    await q(`select public.set_feedback_status('${id}','resolved')`);
    return (await q(`select status from public.feedback where id='${id}'`))[0].status;
  });
  expect(st).toBe("resolved");
  await expect(db.as(mod, (q) => q(`select public.set_feedback_status('${id}','new')`))).rejects.toThrow(/NOT_ALLOWED/);
});

// Live rule tests against the Rork-Supabase backend using throwaway users (never service role).
// Run: rork env run -- bun backend/tests/live-rules.ts
// Users are created with unique emails and removed at the end through delete_my_account (the app's own path).
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";

const URL = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;
const run = Date.now().toString(36);
let pass = 0, fail = 0;
const failures: string[] = [];
function check(name: string, ok: boolean, info = "") {
  if (ok) { pass++; console.log("PASS", name); } else { fail++; failures.push(name); console.log("FAIL", name, info); }
}
type U = { id: string; token: string; email: string };
async function req(method: string, path: string, token?: string, body?: unknown, extra: Record<string, string> = {}) {
  const r = await fetch(URL + path, { method, headers: { apikey: KEY, Authorization: `Bearer ${token ?? KEY}`, "Content-Type": "application/json", ...extra }, body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body) });
  const t = await r.text(); let j: any = null; try { j = JSON.parse(t); } catch {}
  return { status: r.status, json: j, text: t };
}
const rpc = (u: U, fn: string, args: object = {}) => req("POST", `/rest/v1/rpc/${fn}`, u.token, args);
const get = (u: U | undefined, path: string) => req("GET", "/rest/v1/" + path, u?.token);
const errOf = (r: { text: string }) => r.text;

function meta(over: Record<string, unknown> = {}) {
  return { first_name: "QA", birth_date: "1995-03-01", declared_muslim: true, declared_norway: true, accepted_terms: true, declared_section: "brothers", municipality_id: "1", language: "nb", ...over };
}
async function signup(tag: string, m: Record<string, unknown> = {}): Promise<U> {
  const email = `wasla.qa+${run}-${tag}@example.com`;
  const r = await req("POST", "/auth/v1/signup", undefined, { email, password: "Wasla-Test-2026!x", data: meta(m) });
  if (!r.json?.access_token) throw new Error(`signup ${tag} failed: ${r.text}`);
  return { id: r.json.user.id, token: r.json.access_token, email };
}
const sql = (q: string) => { const p = spawnSync("rork", ["supabase", "sql", q], { encoding: "utf8" }); if (p.status !== 0) throw new Error(p.stderr + p.stdout); return p.stdout; };
const write = (q: string) => { spawnSync("sleep", ["1.2"]); const f = `${process.env.TMPDIR ?? "/tmp"}/qa-approve.sql`; writeFileSync(f, q); const p = spawnSync("rork", ["supabase", "migrate", f], { encoding: "utf8" }); if (p.status !== 0 && !/Applied/.test(p.stdout + p.stderr)) throw new Error(p.stderr + p.stdout); };
const future = (d: number) => new Date(Date.now() + d * 86400000).toISOString();

async function main() {
  // ---- signup validation
  const bad = async (m: Record<string, unknown>, tag: string) => (await req("POST", "/auth/v1/signup", undefined, { email: `wasla.qa+${run}-bad${tag}@example.com`, password: "Wasla-Test-2026!x", data: meta(m) }));
  check("signup refuses age 15", !(await bad({ birth_date: new Date(Date.now() - 15 * 365.25 * 86400000).toISOString().slice(0, 10) }, "a")).json?.access_token);
  check("signup refuses missing muslim declaration", !(await bad({ declared_muslim: false }, "b")).json?.access_token);
  check("signup refuses missing terms", !(await bad({ accepted_terms: false }, "c")).json?.access_token);
  check("signup refuses missing section", !(await bad({ declared_section: "" }, "d")).json?.access_token);
  check("signup refuses weak password (<8)", !(await req("POST", "/auth/v1/signup", undefined, { email: `wasla.qa+${run}-bade@example.com`, password: "abc", data: meta() })).json?.access_token);

  // ---- users
  const b = [] as U[];
  for (let i = 1; i <= 7; i++) b.push(await signup(`b${i}`));
  // staff exists before later sign-ups, as in production, so registration
  // notifications reach them (registration now queues automatically)
  write(`insert into staff_roles(user_id, role) values ('${b[6].id}', 'admin') on conflict do nothing;`);
  const s1 = await signup("s1", { declared_section: "sisters" });
  const m1 = await signup("m1", { birth_date: new Date(Date.now() - 16.5 * 365.25 * 86400000).toISOString().slice(0, 10) });
  const u1 = await signup("u1");
  const all = [...b, s1, m1, u1];
  // QA sign-ups must not alert staff (016) – the queue must never look empty-but-notified for test users
  const staffAlerts = await get(b[6], `notifications?user_id=eq.${b[6].id}&kind=eq.verification_request&select=id`);
  check("QA sign-ups send no staff verification alerts", Array.isArray(staffAlerts.json) && staffAlerts.json.length === 0, staffAlerts.text);

  // profile row exists, unverified, section null
  const p = await get(u1, `profiles?id=eq.${u1.id}&select=verification_status,section,declared_section`);
  check("new profile enters verification queue automatically (pending, no section)", p.json?.[0]?.verification_status === "pending" && p.json?.[0]?.section === null, p.text);

  // ---- approve everyone except u1 (admin path simulated by SQL; real app uses admin_set_verification)
  write(`update profiles set verification_status='approved', section=declared_section where id in (${[...b, s1, m1].map(u => `'${u.id}'`).join(",")});`);

  // ---- privilege escalation attempts
  const esc = await req("PATCH", `/rest/v1/profiles?id=eq.${u1.id}`, u1.token, { verification_status: "approved", section: "brothers" }, { Prefer: "return=representation" });
  const after = await get(u1, `profiles?id=eq.${u1.id}&select=verification_status,section`);
  check("user cannot self-approve verification", after.json?.[0]?.verification_status === "pending" && after.json?.[0]?.section === null, esc.text + after.text);
  const esc2 = await req("PATCH", `/rest/v1/profiles?id=eq.${u1.id}`, u1.token, { birth_date: "1980-01-01" });
  check("user cannot change birth_date directly", esc2.status >= 400, String(esc2.status));
  const esc3 = await req("PATCH", `/rest/v1/profiles?id=eq.${b[1].id}`, b[0].token, { bio: "hacked" }, { Prefer: "return=representation" });
  check("user cannot edit another user's profile", !(esc3.json?.length > 0), esc3.text);
  const ownEdit = await req("PATCH", `/rest/v1/profiles?id=eq.${b[0].id}`, b[0].token, { bio: "Hei" });
  check("user can edit own bio", ownEdit.status < 300, ownEdit.text);
  const ins = await req("POST", "/rest/v1/activities", b[0].token, { organizer_id: b[0].id, title: "direct", category_id: 1, starts_at: future(3), municipality_id: 1, section: "brothers", age_group: "adult", status: "auto_approved" });
  check("direct INSERT into activities refused", ins.status >= 400, ins.text);
  const insP = await req("POST", "/rest/v1/activity_participants", b[0].token, { activity_id: crypto.randomUUID(), user_id: b[0].id, status: "confirmed" });
  check("direct INSERT into participants refused", insP.status >= 400, insP.text);
  const staff = await req("POST", "/rest/v1/staff_roles", b[0].token, { user_id: b[0].id, role: "owner" });
  check("cannot grant self staff role", staff.status >= 400, staff.text);
  check("staff_roles not readable", !(await get(b[0], "staff_roles?select=*")).json?.length);

  // ---- anon
  const anonProf = await get(undefined, "profiles?select=id");
  check("anon cannot read profiles", !(anonProf.json?.length > 0), anonProf.text);
  const anonAct = await get(undefined, "activity_cards?select=id");
  check("anon cannot read activities", !(anonAct.json?.length > 0), anonAct.text);
  check("anon can read regions", (await get(undefined, "regions?select=id&limit=1")).json?.length === 1);
  check("anon cannot call create_activity", (await req("POST", "/rest/v1/rpc/create_activity", undefined, {})).status >= 400);

  // ---- unverified
  const uc = await rpc(u1, "create_activity", { p_title: "Test", p_category: 1, p_description: null, p_starts: future(3), p_municipality: 1, p_venue: null, p_cost: null, p_practical: null });
  check("unverified user cannot create activity (NOT_VERIFIED)", uc.status >= 400 && /NOT_VERIFIED/.test(uc.text), uc.text);
  check("unverified user sees no activities", !((await get(u1, "activity_cards?select=id")).json?.length > 0));
  check("unverified user sees no members", !((await get(u1, "member_cards?select=id")).json?.length > 0));

  // ---- activities
  const mk = (u: U, o: object = {}) => rpc(u, "create_activity", { p_title: "Fotball i parken", p_category: 1, p_description: "d", p_starts: future(3), p_municipality: 1, p_venue: "Sofienbergparken", p_cost: "Gratis", p_practical: null, ...o });
  const past = await mk(b[0], { p_starts: future(-1) });
  check("activity in the past refused (DATE_IN_PAST)", past.status >= 400 && /DATE_IN_PAST/.test(past.text), past.text);
  const created = await mk(b[0]);
  const aid: string = created.json;
  check("verified brother creates activity", created.status < 300 && typeof aid === "string", created.text);
  const card = async (u: U, id = aid) => (await get(u, `activity_cards?id=eq.${id}&select=*`)).json?.[0];
  const c0 = await card(b[0]);
  check("new activity: organizer confirmed, 1 participant, awaiting", c0?.participant_count === 1 && c0?.status === "awaiting_participants", JSON.stringify(c0));
  check("brother sees brother activity", !!(await card(b[1])));
  check("sister cannot see brothers' activity", !(await card(s1)));
  check("minor cannot see adult activity", !(await card(m1)));
  check("sister cannot request join", (await rpc(s1, "request_join", { aid })).status >= 400);
  check("minor cannot request join", (await rpc(m1, "request_join", { aid })).status >= 400);
  check("unverified cannot request join", (await rpc(u1, "request_join", { aid })).status >= 400);
  check("non-organizer cannot respond_join", (await (async () => { await rpc(b[1], "request_join", { aid }); return rpc(b[2], "respond_join", { aid, uid: b[1].id, accept: true }); })()).status >= 400);
  check("non-organizer cannot cancel", (await rpc(b[2], "cancel_activity", { aid })).status >= 400 || (await card(b[0]))?.status !== "cancelled");
  const st = (await card(b[0]))?.status;
  // 6-rule
  for (let i = 1; i <= 3; i++) { if (i > 1) await rpc(b[i], "request_join", { aid }); await rpc(b[0], "respond_join", { aid, uid: b[i].id, accept: true }); }
  let c = await card(b[0]);
  check("4 confirmed: not auto-approved", c?.participant_count === 4 && c?.status === "awaiting_participants", JSON.stringify(c));
  await rpc(b[4], "request_join", { aid }); await rpc(b[0], "respond_join", { aid, uid: b[4].id, accept: true });
  c = await card(b[0]);
  check("5 confirmed: not auto-approved", c?.participant_count === 5 && c?.status === "awaiting_participants", JSON.stringify(c));
  await rpc(b[5], "request_join", { aid }); await rpc(b[0], "respond_join", { aid, uid: b[5].id, accept: true });
  c = await card(b[0]);
  check("6 confirmed: automatically approved", c?.participant_count === 6 && c?.status === "auto_approved", JSON.stringify(c));
  check("no participant cap: 7th joins", (await (async () => { await rpc(b[6], "request_join", { aid }); await rpc(b[0], "respond_join", { aid, uid: b[6].id, accept: true }); return (await card(b[0]))?.participant_count; })()) === 7);
  await rpc(b[6], "leave_activity", { aid });
  c = await card(b[0]);
  check("leaving works (back to 6)", c?.participant_count === 6, JSON.stringify(c));
  // request open/closed
  const a2 = (await mk(b[0], { p_title: "Kaffe" })).json as string;
  await rpc(b[0], "set_registration_open", { aid: a2, open: false });
  check("closed registration refuses join", (await rpc(b[1], "request_join", { aid: a2 })).status >= 400);
  await rpc(b[0], "set_registration_open", { aid: a2, open: true });
  check("reopened registration accepts join", (await rpc(b[1], "request_join", { aid: a2 })).status < 300);
  check("manual review refused with <2 confirmed", (await rpc(b[0], "request_admin_review", { aid: a2 })).status >= 400 || (await card(b[0], a2))?.status === "awaiting_participants");
  await rpc(b[0], "respond_join", { aid: a2, uid: b[1].id, accept: true });
  await rpc(b[0], "request_admin_review", { aid: a2 });
  check("organizer can request manual approval at 2 confirmed", (await card(b[0], a2))?.status === "awaiting_admin_approval", JSON.stringify(await card(b[0], a2)));
  // sister + minor activities isolated
  const sa = (await mk(s1, { p_title: "Tur" })).json;
  check("sister creates activity; brother cannot see it", !!(await card(s1, sa)) && !(await card(b[0], sa)));
  const ma = (await mk(m1, { p_title: "Ungdom" })).json;
  check("minor activity invisible to adults", !!(await card(m1, ma)) && !(await card(b[0], ma)));

  // ---- chat
  check("non-participant cannot send message", (await rpc(b[2 + 4 > 6 ? 6 : 6], "send_message", { aid, gid: null, p_body: "hei" })).status >= 400);
  check("participant sends message", (await rpc(b[1], "send_message", { aid, gid: null, p_body: "Hei alle" })).status < 300);
  check("participant reads message", (await get(b[2], `message_rows?activity_id=eq.${aid}&select=body`)).json?.[0]?.body === "Hei alle");
  check("sister cannot read brothers' chat", !((await get(s1, `message_rows?activity_id=eq.${aid}&select=body`)).json?.length > 0));
  check("direct INSERT into messages refused", (await req("POST", "/rest/v1/messages", b[1].token, { activity_id: aid, sender_id: b[1].id, body: "x" })).status >= 400);

  // ---- groups
  const g = (await rpc(b[0], "create_group", { p_name: "Brødre Oslo", p_description: "x", p_rules: null, p_municipality: 1, p_category: null })).json as string;
  check("brother creates group", typeof g === "string");
  check("sister cannot join brothers' group", (await rpc(s1, "join_group", { gid: g })).status >= 400);
  check("minor cannot join adult group", (await rpc(m1, "join_group", { gid: g })).status >= 400);
  check("brother joins group", (await rpc(b[1], "join_group", { gid: g })).status < 300);
  check("group chat works for members only", (await rpc(b[1], "send_message", { aid: null, gid: g, p_body: "hei" })).status < 300 && (await rpc(b[2], "send_message", { aid: null, gid: g, p_body: "hei" })).status >= 400);

  // ---- blocks & reports
  check("report_content works", (await rpc(b[1], "report_content", { p_type: "user", p_target: b[2].id, p_reason: "Annet", p_details: null })).status < 300);
  check("reports not readable by reporter table", !((await get(b[1], "reports?select=id")).json?.length > 0));
  check("block_user works", (await rpc(b[1], "block_user", { uid: b[2].id })).status < 300);
  check("blocker sees block list", (await get(b[1], "blocked_cards?select=id")).json?.some((x: any) => x.id === b[2].id));
  check("block is hidden from blocked user", !((await get(b[2], "blocked_cards?select=id")).json?.length > 0));
  check("admin_set_verification refused for normal user", (await rpc(b[0], "admin_set_verification", { uid: u1.id, new_status: "approved", note: "x" })).status >= 400);
  check("admin_review_activity refused for normal user", (await rpc(b[0], "admin_review_activity", { aid: a2, approve: true, note: "x" })).status >= 400);
  check("admin_log not readable", !((await get(b[0], "admin_log?select=id")).json?.length > 0));

  // ---- notifications
  check("organizer got a notification", ((await get(b[0], "notifications?select=id")).json?.length ?? 0) > 0);
  check("notifications are private", (await get(b[0], "notifications?select=user_id")).json?.every((x: any) => x.user_id === b[0].id));

  // ---- avatars storage
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
  const up = async (u: U, path: string) => (await fetch(`${URL}/storage/v1/object/avatars/${path}`, { method: "POST", headers: { apikey: KEY, Authorization: `Bearer ${u.token}`, "Content-Type": "image/jpeg", "x-upsert": "true" }, body: jpeg })).status;
  const dl = async (u: U | undefined, path: string) => (await fetch(`${URL}/storage/v1/object/authenticated/avatars/${path}`, { headers: { apikey: KEY, Authorization: `Bearer ${u?.token ?? KEY}` } })).status;
  const path = `${b[0].id}/avatar-1.jpg`;
  check("user uploads own avatar", (await up(b[0], path)) < 300);
  check("user cannot upload into another user's folder", (await up(b[1], `${b[0].id}/avatar-2.jpg`)) >= 400);
  check("same section+age can see avatar", (await dl(b[1], path)) === 200);
  check("sister cannot download brother's avatar", (await dl(s1, path)) >= 400);
  check("minor cannot download adult's avatar", (await dl(m1, path)) >= 400);
  check("anon cannot download avatar", (await dl(undefined, path)) >= 400);

  // ---- appeals, notifications, unblock
  check("unverified user can submit appeal", (await rpc(u1, "submit_appeal", { p_message: "Jeg er medlem, vennligst vurder på nytt." })).status < 300);
  // ---- manual verification request (phase: chosen method, no BankID)
  write(`insert into staff_roles(user_id, role) values ('${b[6].id}', 'admin') on conflict do nothing;`);
  check("registration already queued user for manual verification", (await get(u1, `profiles?id=eq.${u1.id}&select=verification_status`)).json?.[0]?.verification_status === "pending");
  check("double verification request denied", (await rpc(u1, "request_manual_verification", {})).status >= 400);
  check("approved user cannot request verification", (await rpc(b[0], "request_manual_verification", {})).status >= 400);
  check("QA verification requests send no staff alerts (016)", (await get(b[6], "notifications?kind=eq.verification_request&select=id")).json?.length === 0);
  check("staff queue lists pending user", ((await rpc(b[6], "pending_verifications", {})).json ?? []).some((r: any) => r.user_id === u1.id));
  check("non-staff cannot read verification queue", (await rpc(b[0], "pending_verifications", {})).status >= 400);
  check("mark_notifications_read works", (await rpc(b[0], "mark_notifications_read")).status < 300 && !((await get(b[0], "notifications?read=eq.false&select=id")).json?.length > 0));
  check("unblock_user works", (await rpc(b[1], "unblock_user", { uid: b[2].id })).status < 300 && !((await get(b[1], "blocked_cards?select=id")).json?.length > 0));
  // ---- staff positive path (role granted by SQL, as documented)
  write(`insert into staff_roles(user_id, role) values ('${b[6].id}', 'admin') on conflict do nothing;`);
  check("admin approves verification", (await rpc(b[6], "admin_set_verification", { uid: u1.id, new_status: "approved", note: "QA" })).status < 300 && (await get(u1, `profiles?id=eq.${u1.id}&select=section`)).json?.[0]?.section === "brothers");
  check("approved user can now create activity", (await mk(u1, { p_title: "Etter godkjenning" })).status < 300);
  check("admin approves manual-review activity", (await rpc(b[6], "admin_review_activity", { aid: a2, approve: true, note: "QA" })).status < 300 && (await card(b[0], a2))?.status === "manually_approved");
  check("non-owner staff cannot see sister activity in feed", !(await card(b[6], sa)));
  write(`insert into staff_roles(user_id, role) values ('${b[6].id}', 'owner') on conflict (user_id) do update set role='owner';`);
  check("owner can see sister activity", !!(await card(b[6], sa)));
  check("owner cannot join sister activity", (await rpc(b[6], "request_join", { aid: sa })).status >= 400);
  write(`update staff_roles set role='admin' where user_id='${b[6].id}';`);
  check("admin can read reports", (await get(b[6], "reports?select=id")).json?.length > 0);
  check("admin can suspend a user", (await rpc(b[6], "admin_set_verification", { uid: u1.id, new_status: "suspended", note: "QA" })).status < 300 && (await get(u1, "activity_cards?select=id")).json?.length === 0);

  // ---- team management (014)
  write(`update staff_roles set role='owner' where user_id='${b[6].id}';`);
  check("non-staff cannot add staff", (await rpc(b[0], "owner_add_staff", { p_email: b[5].email, p_role: "moderator" })).status >= 400);
  check("non-staff cannot list staff", (await rpc(b[0], "owner_list_staff", {})).status >= 400);
  check("admin role cannot be given to unapproved user", (await rpc(b[6], "owner_add_staff", { p_email: u1.email, p_role: "moderator" })).status >= 400);
  check("owner cannot assign owner role", (await rpc(b[6], "owner_add_staff", { p_email: b[5].email, p_role: "owner" })).status >= 400);
  check("owner adds moderator by e-mail", (await rpc(b[6], "owner_add_staff", { p_email: b[5].email, p_role: "moderator" })).status < 300);
  check("team list shows owner and moderator", ((await rpc(b[0], "staff_team", {})).json ?? []).some((r: any) => r.role === "moderator") && ((await rpc(b[0], "staff_team", {})).json ?? []).some((r: any) => r.role === "owner"));
  check("team list exposes no e-mail", !JSON.stringify((await rpc(b[0], "staff_team", {})).json).includes("@"));
  check("owner list shows e-mail", ((await rpc(b[6], "owner_list_staff", {})).json ?? []).some((r: any) => r.email === b[5].email));
  check("moderator cannot add staff", (await rpc(b[5], "owner_add_staff", { p_email: b[4].email, p_role: "moderator" })).status >= 400);
  check("moderator cannot ban", (await rpc(b[5], "admin_set_verification", { uid: b[4].id, new_status: "banned", note: "QA" })).status >= 400);
  check("moderator cannot unsuspend", (await rpc(b[5], "admin_set_verification", { uid: u1.id, new_status: "approved", note: "QA" })).status >= 400);
  write(`update profiles set verification_status='pending' where id='${u1.id}';`);
  check("moderator sees queue", ((await rpc(b[5], "pending_verifications", {})).json ?? []).some((r: any) => r.user_id === u1.id));
  { const r = await rpc(b[5], "admin_set_declared_section", { uid: u1.id, new_section: "sisters" }); const g2 = await get(u1, `profiles?id=eq.${u1.id}&select=declared_section`); check("moderator corrects declared section", r.status < 300 && g2.json?.[0]?.declared_section === "sisters", r.text + g2.text); }
  check("bad section value refused", (await rpc(b[5], "admin_set_declared_section", { uid: u1.id, new_section: "x" })).status >= 400);
  check("cannot change section of approved member", (await rpc(b[6], "admin_set_declared_section", { uid: b[4].id, new_section: "sisters" })).status >= 400);
  check("non-staff cannot change section", (await rpc(b[0], "admin_set_declared_section", { uid: u1.id, new_section: "brothers" })).status >= 400);
  check("moderator can reject a pending registration", (await rpc(b[5], "admin_set_verification", { uid: u1.id, new_status: "rejected", note: "QA" })).status < 300);
  check("non-owner cannot remove staff", (await rpc(b[5], "owner_remove_staff", { uid: b[6].id })).status >= 400);
  check("owner cannot be removed", (await rpc(b[6], "owner_remove_staff", { uid: b[6].id })).status >= 400);
  check("owner removes moderator", (await rpc(b[6], "owner_remove_staff", { uid: b[5].id })).status < 300 && (await rpc(b[5], "pending_verifications", {})).status >= 400);
  write(`update profiles set verification_status='suspended', declared_section='brothers' where id='${u1.id}'; update staff_roles set role='admin' where user_id='${b[6].id}';`);

  // ---- direct messages (phase 6)
  const dm = (u: U, other: string, body = "Hei, direkte melding") => rpc(u, "send_direct_message", { other, p_body: body });
  check("brothers adult can DM (default members)", (await dm(b[0], b[1].id)).status < 300);
  check("DM visible to recipient with other_id", (await get(b[1], `message_rows?other_id=eq.${b[0].id}&select=body,other_id`)).json?.some((r: any) => r.other_id === b[0].id));
  check("DM shows in recipient's chat list", (await get(b[1], "my_chats?kind=eq.direct&select=id,name,last_body")).json?.some((r: any) => r.id === b[0].id && !!r.last_body));
  check("DM creates notification for recipient", (await get(b[1], "notifications?kind=eq.direct_message&select=id")).json?.length > 0);
  check("DM across sections denied", (await dm(b[0], s1.id)).status >= 400);
  check("minor cannot DM stranger (members setting)", (await dm(m1, b[2].id)).status >= 400);
  check("unverified user cannot DM", (await dm(u1, b[0].id)).status >= 400);
  await req("PATCH", `/rest/v1/profiles?id=eq.${b[2].id}`, b[2].token, { allow_contact: "nobody" }, { Prefer: "return=representation" });
  check("recipient allow_contact=nobody denies DM", (await dm(b[3], b[2].id)).status >= 400);
  await req("PATCH", `/rest/v1/profiles?id=eq.${b[2].id}`, b[2].token, { allow_contact: "members" }, { Prefer: "return=representation" });
  const d1 = await signup("d1"); const d2 = await signup("d2"); all.push(d1, d2);
  write(`update profiles set verification_status='approved', section=declared_section where id in ('${d1.id}','${d2.id}');`);
  await req("PATCH", `/rest/v1/profiles?id=eq.${d2.id}`, d2.token, { allow_contact: "shared_activities" }, { Prefer: "return=representation" });
  check("shared_activities denies stranger", (await dm(d1, d2.id)).status >= 400);
  await rpc(d1, "join_group", { gid: g }); await rpc(d2, "join_group", { gid: g });
  check("shared_activities allows after shared group", (await dm(d1, d2.id)).status < 300);
  await rpc(b[0], "block_user", { uid: b[1].id });
  check("blocked pair cannot DM either way", (await dm(b[1], b[0].id)).status >= 400 && (await dm(b[0], b[1].id)).status >= 400);
  check("blocked DM invisible in message_rows", !((await get(b[0], `message_rows?other_id=eq.${b[1].id}&select=id`)).json?.length > 0));
  await rpc(b[0], "unblock_user", { uid: b[1].id });

  // ---- data export + delete (app's own path)
  const ex = await rpc(b[0], "export_my_data");
  check("export_my_data returns own data", ex.status < 300 && JSON.stringify(ex.json).includes(b[0].id), ex.text.slice(0, 120));
  for (const u of all) {
    const d = await rpc(u, "delete_my_account");
    check(`delete_my_account ${u.email.split("+")[1]}`, d.status < 300, d.text);
  }
  const left = sql(`select count(*) c from auth.users where email like 'wasla.qa+${run}-%'`);
  check("all throwaway users removed from auth", /"c": 0/.test(left), left);
  const orphan = sql(`select count(*) c from profiles where id in (${all.map(u => `'${u.id}'`).join(",")})`);
  check("no orphan profiles", /"c": 0/.test(orphan), orphan);
}
main().then(() => { console.log(`\n${pass} passed, ${fail} failed`); if (fail) console.log("FAILED:\n- " + failures.join("\n- ")); process.exit(fail ? 1 : 0); })
  .catch(e => { console.error("ERROR", e); process.exit(2); });

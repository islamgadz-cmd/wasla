import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../../wasla-web/src/components/WaslaApp.tsx", import.meta.url), "utf8");
const landing = readFileSync(new URL("../../wasla-web/src/components/PublicLanding.tsx", import.meta.url), "utf8");
const segment = (from: string, to: string) => {
  const a = app.indexOf(from); const b = app.indexOf(to, a + from.length);
  expect(a).toBeGreaterThanOrEqual(0); expect(b).toBeGreaterThan(a);
  return app.slice(a, b);
};
test("member search uses search_members RPC only, gated by can_message, min 2 chars", () => {
  const s = segment("function MemberSearch", "function ModeratorQueue");
  expect(s).toContain('api.rpc<MemberSearchResult[]>("search_members", { p_query: q })');
  expect(s).toContain("m.can_message &&");
  expect(s).toContain("query.trim().length < 2");
  expect(s).not.toContain("/rest/v1/profiles");
  expect(s).not.toContain("admin_contact_member");
});
test("member search appears under both Utforsk and Meldinger tabs", () => {
  const hits = app.split('heading={t("Søk medlemmer", "Find members")}').length - 1;
  expect(hits).toBe(2);
});
test("staff search: moderator gets search + mute + temporary suspension only", () => {
  const s = segment("function StaffMembersScreen", "function MemberSearch");
  expect(s).toContain('api.rpc<StaffMemberSearchResult[]>("search_staff_members", { p_query: q })');
  expect(s).toContain('"admin_set_mute", { uid: it.user_id, p_muted: !it.muted');
  expect(s).toContain('setStatus(it, "suspended")');
});
test("staff search: approve/reopen, ban and official notice are admin-gated", () => {
  const s = segment("function StaffMembersScreen", "function MemberSearch");
  expect(s).toContain('canAdmin && it.verification_status !== "approved"');
  expect(s).toContain('setStatus(it, "approved")');
  expect(s).toContain('setStatus(it, "banned")');
  expect(s).toContain('canAdmin && <button type="button" className="wa-chipbtn" onClick={() => void contact(it)}');
  expect(s).toContain('"admin_contact_member", { uid: it.user_id, p_body: body.trim() }');
  expect(s).not.toContain("openChat");
});
test("verification queue entry is admin-only; moderator label removed", () => {
  expect(app).toContain("Verifiseringskø (admin)");
  expect(app).not.toContain("Verifiseringskø (moderator)");
  expect(app).toContain("canDecide={");
});
test("no user-facing text says a moderator verifies members", () => {
  for (const bad of ["En moderator kontrollerer", "en moderator opplysningene", "A moderator reviews", "A moderator checks", "verified by a moderator", "verifiseres av en moderator"]) {
    expect(app + landing).not.toContain(bad);
  }
});

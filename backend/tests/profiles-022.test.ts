import { beforeAll, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createTestDatabase } from "./rls-harness";

const A = "00000000-0000-0000-0000-00000000000a";
const B = "00000000-0000-0000-0000-00000000000b";
const migration = readFileSync(join(import.meta.dir, "../supabase/022_profiles_update_policy.sql"), "utf8")
  .replace(/^(begin|commit);$/gm, "");

// Minimal kopi av profiles. Gir bevisst UPDATE på alle kolonner, slik at policyen testes alene.
const setup = `
create table public.profiles (id uuid primary key, declared_section text not null, section text,
  verification_status text not null, bio text);
alter table public.profiles enable row level security;
create function public.staff_role() returns text language sql stable security definer as $$ select null::text $$;
create policy profiles_own on public.profiles for select to authenticated
  using (id = auth.uid() or coalesce(staff_role(), '') = any (array['owner','head_admin','admin']));
create policy profiles_update_own on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
insert into public.profiles values ('${A}','brothers','brothers','approved','a'), ('${B}','sisters',null,'pending','b');
${migration}
`;

let db: Awaited<ReturnType<typeof createTestDatabase>>;
beforeAll(async () => { db = await createTestDatabase({ auth: "supabase", setup, only: [], migrationsDir: join(import.meta.dir, "../supabase") }); });

const update = (user: string, set: string, target = user) =>
  db.as({ userId: user }, (q) => q(`update public.profiles set ${set} where id = '${target}' returning id`));

test("egen bio kan endres, også uten avdeling", async () => {
  expect(await update(A, "bio = 'ny'")).toHaveLength(1);
  expect(await update(B, "bio = 'ny'")).toHaveLength(1);
});
for (const [user, set] of [
  [A, "declared_section = 'sisters'"], [A, "section = 'sisters'"], [A, "section = null"],
  [B, "section = 'sisters'"], [A, "verification_status = 'pending'"], [B, "verification_status = 'approved'"],
  [A, `id = '00000000-0000-0000-0000-00000000000c'`],
] as const) {
  test(`avvist: ${user.slice(-1)} ${set}`, async () => {
    await expect(update(user, set)).rejects.toThrow("row-level security");
  });
}
test("kan ikke endre andres profil", async () => {
  expect(await update(A, "bio = 'x'", B)).toHaveLength(0);
});
test("utlogget endrer ingenting", async () => {
  expect(await db.as("anon", (q) => q(`update public.profiles set bio = 'x' returning id`))).toHaveLength(0);
});

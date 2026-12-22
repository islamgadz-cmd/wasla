import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Bell, MessageSquare, BookOpen, Calendar, Check, ChevronRight, Copy, Coffee, Flag, Gamepad2, Heart, Home, Landmark, LogOut, MessageCircle, Mountain, Plus, RefreshCw, Search, Send, ShieldCheck, Share2, Sparkles, Trash2, TrendingUp, Trophy, User, Users, X } from "lucide-react";
import { PublicLanding, WhyPage } from "@/components/PublicLanding";
import { Api, ApiError, type ActivityCard, type BlockedCard, type Category, type ChatRow, type GroupCard, type GroupMemberCard, type MessageRow, type NotificationRow, type ParticipantCard, type AdminStats, type MemberSearchResult, type PendingVerification, type StaffMemberSearchResult, type Profile, type Region } from "@/lib/wasla";

type Lang = "nb" | "en";
type T = (no: string, en: string) => string;
const NAV_KEY = "wasla-nav";
const APP_URL = "https://wasla-app.no";
function validScreen(v: unknown): Screen | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  if (o.type === "rules" || o.type === "tabs" || o.type === "moderator" || o.type === "team" || o.type === "feedback" || o.type === "stats" || o.type === "staffMembers" || o.type === "createActivity" || o.type === "createGroup") return { type: o.type };
  if ((o.type === "activity" || o.type === "group") && typeof o.id === "string" && o.id !== "") return { type: o.type, id: o.id };
  if (o.type === "chat" && (o.kind === "activity" || o.kind === "group" || o.kind === "direct") && typeof o.id === "string" && o.id !== "") return { type: "chat", kind: o.kind, id: o.id, title: typeof o.title === "string" ? o.title : "" };
  return null;
}
type Screen =
  | { type: "rules" }
  | { type: "tabs" }
  | { type: "activity"; id: string }
  | { type: "group"; id: string }
  | { type: "chat"; kind: "activity" | "group" | "direct"; id: string; title: string }
  | { type: "moderator" }
  | { type: "team" }
  | { type: "feedback" }
  | { type: "stats" }
  | { type: "staffMembers" }
  | { type: "createActivity" }
  | { type: "createGroup" };

function ageOf(birth: string): number { const d = new Date(birth); const now = new Date(); let a = now.getFullYear() - d.getFullYear(); if (now.getMonth() < d.getMonth() || (now.getMonth() === d.getMonth() && now.getDate() < d.getDate())) a--; return a; }
function fmtDate(iso: string, lang: Lang): string { try { return new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "nb-NO", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso)); } catch { return iso; } }
function fmtDay(iso: string, lang: Lang): string { try { return new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "nb-NO", { day: "numeric", month: "short" }).format(new Date(iso)); } catch { return iso; } }

export function friendly(raw: unknown, t: T): string {
  const m = raw instanceof ApiError ? raw.message : raw instanceof Error ? raw.message : String(raw ?? "");
  const map: Array<[string, string, string]> = [
    ["NOT_CONFIGURED", "Backend er ikke koblet til ennå.", "The backend is not connected yet."],
    ["NOT_VERIFIED", "Du må være verifisert for å gjøre dette.", "You must be verified to do this."],
    ["RATE_LIMITED", "Du har sendt flere tilbakemeldinger nylig. Vent litt og prøv igjen.", "You've sent several feedback messages recently. Please wait a bit and try again."],
    ["BAD_FEEDBACK", "Sjekk kategori, tittel og beskrivelse og prøv igjen.", "Check the category, title and description and try again."],
    ["DATE_IN_PAST", "Tidspunktet må være frem i tid.", "The time must be in the future."],
    ["REGISTRATION_CLOSED", "Påmeldingen er stengt.", "Registration is closed."],
    ["MUTED", "Du er dempet og kan ikke sende nye meldinger eller opprette innhold.", "You are muted and cannot send new messages or create content."],
    ["NOT_ALLOWED", "Du har ikke tilgang til dette.", "You don't have access to this."],
    ["USER_NOT_FOUND", "Fant ingen bruker med den e-posten. Personen må registrere seg først.", "No user with that e-mail. They must register first."],
    ["USER_NOT_APPROVED", "Personen må først være et godkjent medlem.", "The person must be an approved member first."],
    ["BAD_ROLE", "Ugyldig rolle.", "Invalid role."],
    ["ALREADY_VERIFIED_OR_PENDING", "Verifiseringen er allerede godkjent eller pågår.", "Verification is already approved or in progress."],
    ["NOT_ORGANIZER", "Bare arrangøren kan gjøre dette.", "Only the organizer can do this."],
    ["ORGANIZER_CANNOT_LEAVE", "Arrangøren kan ikke melde seg av. Avlys aktiviteten i stedet.", "The organizer can't leave. Cancel the activity instead."],
    ["REVIEW_NOT_APPLICABLE", "Manuell godkjenning kan søkes med 2–5 bekreftede deltakere.", "Manual approval can be requested with 2–5 confirmed participants."],
    ["Invalid login credentials", "Feil e-post eller passord.", "Wrong email or password."],
    ["already registered", "Denne e-posten er allerede registrert.", "This email is already registered."],
    ["Database error saving new user", "Registreringen ble avvist. Sjekk alder (minst 16 år) og at alle samtykker er gitt.", "Registration was rejected. Check your age (16+) and that all consents are given."],
    ["pwned", "Dette passordet har lekket på nett. Velg et annet.", "This password appeared in a data leak. Choose another."],
    ["Password should be", "Passordet er for svakt (minst 8 tegn).", "Password is too weak (min 8 characters)."],
    ["CONSENT_REQUIRED", "Alle samtykker må gis før registrering.", "All consents must be given before registering."],
    ["MIN_AGE_16", "Du må være minst 16 år for å bruke WASLA.", "You must be at least 16 to use WASLA."],
    ["SECTION_REQUIRED", "Velg avdeling (Brødre eller Søstre).", "Choose a section (Brothers or Sisters)."],
    ["rate limit", "For mange forsøk akkurat nå. Vent litt og prøv igjen.", "Too many attempts right now. Please wait a bit and try again."],
    ["Too many requests", "For mange forsøk akkurat nå. Vent litt og prøv igjen.", "Too many attempts right now. Please wait a bit and try again."],
    ["already exists", "Denne e-posten er allerede registrert. Prøv å logge inn.", "This email is already registered. Try logging in."],
    ["Failed to fetch", "Ingen nettforbindelse. Prøv igjen.", "No connection. Try again."],
  ];
  for (const [k, no, en] of map) if (m.toLowerCase().includes(k.toLowerCase())) return t(no, en);
  return m || t("Noe gikk galt. Prøv igjen.", "Something went wrong. Try again.");
}


interface CategoryGroupDef { key: string; no: string; en: string; slugs: string[]; icon: React.ReactNode }
const CATEGORY_GROUPS: CategoryGroupDef[] = [
  { key: "idrett", no: "Idrett", en: "Sports", slugs: ["fotball", "basketball", "volleyball", "padel", "trening", "svomming", "kampsport"], icon: <Trophy size={14} /> },
  { key: "fritid", no: "Fritid og spill", en: "Leisure & games", slugs: ["bowling", "biljard", "gaming", "brettspill", "kino", "sosialt"], icon: <Gamepad2 size={14} /> },
  { key: "mat", no: "Mat og kafé", en: "Food & café", slugs: ["kafe", "restaurant"], icon: <Coffee size={14} /> },
  { key: "ut", no: "Ut i naturen og på reise", en: "Outdoors & travel", slugs: ["gaturer", "fjellturer", "friluftsliv", "reise"], icon: <Mountain size={14} /> },
  { key: "moske", no: "Moské og islamsk liv", en: "Mosque & Islamic life", slugs: ["moske", "jummah", "islamske-samlinger", "koran"], icon: <Landmark size={14} /> },
  { key: "laering", no: "Læring og frivillighet", en: "Learning & volunteering", slugs: ["studier", "sprak", "frivillig"], icon: <BookOpen size={14} /> },
  { key: "annet", no: "Annet", en: "Other", slugs: ["annet"], icon: <Sparkles size={14} /> },
];
function categoryGroup(c: Category): CategoryGroupDef {
  return CATEGORY_GROUPS.find((g) => g.slugs.includes(c.slug)) ?? CATEGORY_GROUPS[CATEGORY_GROUPS.length - 1];
}
function sortedCategories(rows: Category[]): Category[] {
  const rank = (c: Category) => { const g = categoryGroup(c); const gi = CATEGORY_GROUPS.indexOf(g); const si = g.slugs.indexOf(c.slug); return gi * 1000 + (si >= 0 ? si : 500) + c.id / 100000; };
  return [...rows].sort((a, b) => rank(a) - rank(b));
}
function CategorySelect({ categories, t, lang, value, onChange }: { categories: Category[]; t: T; lang: Lang; value: number | ""; onChange: (v: number | "") => void }) {
  const [groupKey, setGroupKey] = useState("");
  const inGroup = groupKey ? sortedCategories(categories.filter((c) => categoryGroup(c).key === groupKey)) : [];
  const present = CATEGORY_GROUPS.filter((g) => categories.some((c) => categoryGroup(c).key === g.key));
  return (<>
    <label className="wa-label">{t("Område", "Area")}
      <select className="wa-input" value={groupKey} onChange={(e) => { setGroupKey(e.target.value); onChange(""); }}>
        <option value="">{t("Velg område", "Choose area")}</option>
        {present.map((g) => <option key={g.key} value={g.key}>{lang === "en" ? g.en : g.no}</option>)}
      </select>
    </label>
    <label className="wa-label">{t("Kategori", "Category")}
      <select className="wa-input" value={value} onChange={(e) => onChange(e.target.value === "" ? "" : Number(e.target.value))} disabled={!groupKey}>
        <option value="">{groupKey ? t("Velg kategori", "Choose category") : t("Velg område først", "Choose an area first")}</option>
        {inGroup.map((c) => <option key={c.id} value={c.id}>{lang === "en" ? c.name_en : c.name_no}</option>)}
      </select>
    </label>
  </>);
}

function Logo({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="14" fill="#0B3028" />
      <circle cx="25" cy="32" r="11" fill="none" stroke="#D5B875" strokeWidth="4" />
      <circle cx="39" cy="32" r="11" fill="none" stroke="#D5B875" strokeWidth="4" />
    </svg>
  );
}

function Avatar({ api, path, name, size = 42 }: { api: Api; path: string | null; name: string; size?: number }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => { let live = true; setUrl(null); void api.avatarUrl(path).then((u) => { if (live) setUrl(u); }); return () => { live = false; }; }, [api, path]);
  return (
    <span className="wa-avatar" style={{ width: size, height: size, fontSize: size * 0.42 }} aria-hidden="true">
      {url ? <img src={url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "50%" }} /> : (name.trim()[0] ?? "?").toUpperCase()}
    </span>
  );
}

function LangToggle({ lang, setLang }: { lang: Lang; setLang: (l: Lang) => void }) {
  return (
    <div className="wa-seg" role="group" aria-label="Språk / Language">
      <button type="button" className={lang === "nb" ? "on" : ""} onClick={() => setLang("nb")}>NO</button>
      <button type="button" className={lang === "en" ? "on" : ""} onClick={() => setLang("en")}>EN</button>
    </div>
  );
}

function Consent({ text, checked, onChange }: { text: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="wa-consent">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{text}</span>
    </label>
  );
}

function SignUp({ api, t, lang, regions, onDone }: { api: Api; t: T; lang: Lang; regions: Region[]; onDone: () => void }) {
  const [name, setName] = useState(""); const [email, setEmail] = useState(""); const [password, setPassword] = useState("");
  const [birth, setBirth] = useState(""); const [municipality, setMunicipality] = useState<number | "">("");
  const [section, setSection] = useState("");
  const [cMuslim, setCMuslim] = useState(false); const [cNorway, setCNorway] = useState(false); const [cSpecial, setCSpecial] = useState(false);
  const [cTerms, setCTerms] = useState(false); const [cPrivacy, setCPrivacy] = useState(false); const [cRules, setCRules] = useState(false); const [cAnti, setCAnti] = useState(false);
  const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null); const [needsEmail, setNeedsEmail] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const submittingRef = useRef(false);
  const touch = (k: string) => setTouched((prev) => (prev[k] ? prev : { ...prev, [k]: true }));
  const [step, setStep] = useState(0);
  const age = ageOf(birth);
  const identityValid = name.trim().length > 0 && Number.isFinite(age) && age >= 16 && municipality !== "" && (section === "brothers" || section === "sisters");
  const credentialsValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) && password.length >= 8;
  const valid = identityValid && credentialsValid && cMuslim && cNorway && cSpecial && cTerms && cPrivacy && cRules && cAnti;
  function moveStep(next: number) { setStep(next); setError(null); }
  async function submit() {
    if (!valid || busy || submittingRef.current) return;
    submittingRef.current = true;
    setBusy(true); setError(null);
    try {
      const meta: Record<string, unknown> = { first_name: name.trim(), birth_date: birth, municipality_id: String(municipality), declared_section: section, declared_muslim: cMuslim, declared_norway: cNorway, accepted_terms: cTerms && cPrivacy && cRules && cAnti && cSpecial, language: lang };
      const signedIn = await api.signUp(email.trim(), password, meta);
      if (signedIn) onDone(); else setNeedsEmail(true);
    } catch (e) {
      const raw = e instanceof ApiError ? e.message : e instanceof Error ? e.message : String(e ?? "");
      if (/500|database error|internal server/i.test(raw)) {
        setError(t("Registreringen kunne ikke fullføres på grunn av en serverfeil. Kontoen er ikke nødvendigvis opprettet – vent litt og prøv igjen. Hvis e-posten allerede finnes, kan du logge inn i stedet.", "Registration could not be completed due to a server error. Your account may not have been created – please wait a bit and try again. If the email already exists, you can log in instead."));
      } else { setError(friendly(e, t)); }
    }
    submittingRef.current = false;
    setBusy(false);
  }
  return (
    <div className="wa-col">
      <div className="wl-register-progress" aria-label={t("Registreringsfremdrift", "Registration progress")}>
        {[t("Om deg", "About you"), t("Konto", "Account"), t("Regler", "Rules")].map((label, i) => <span key={label} className={i === step ? "current" : i < step ? "complete" : ""} aria-current={i === step ? "step" : undefined}><span>{i < step ? "✓" : i + 1}</span>{label}</span>)}
      </div>
      <h1 className="wa-h1">{[t("Bli kjent med WASLA", "Get to know WASLA"), t("Opprett din konto", "Create your account"), t("Før du blir med", "Before you join")][step]}</h1>
      {step === 0 && <>
      <div className="wl-review-info"><ShieldCheck size={22} /><div><strong>{t("Et trygt fellesskap", "A safe community")}</strong><p>{t("For å sikre at WASLA er et trygt rom, går alle nye profiler gjennom en rask, manuell sjekk av teamet vårt. Du får tilgang så snart du er godkjent – vanligvis innen 24 timer.", "To keep WASLA safe, every new profile goes through a quick manual check by our team. You get access as soon as you are approved – usually within 24 hours.")}</p></div></div>
      <p className="wa-p">{t("Fortell litt om deg selv. Fødselsdato brukes til å beregne alder og beskytte mindreårige, og vises ikke til andre medlemmer.", "Tell us a little about yourself. Your birth date is used to calculate age and protect minors and is not shown to other members.")}</p>
      <label className="wa-label">{t("Fornavn", "First name")}<input className="wa-input" value={name} onChange={(e) => setName(e.target.value)} onBlur={() => touch("name")} autoComplete="given-name" maxLength={40} /></label>
      {touched.name && !name.trim() && <p className="wa-danger">{t("Fornavn er påkrevd.", "First name is required.")}</p>}
      <label className="wa-label">{t("Fødselsdato", "Date of birth")}<input className="wa-input" type="date" value={birth} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setBirth(e.target.value)} onBlur={() => touch("birth")} /></label>
      {touched.birth && !birth && <p className="wa-danger">{t("Fødselsdato er påkrevd.", "Date of birth is required.")}</p>}
      {birth && (!Number.isFinite(age) || age < 16) && <p className="wa-danger">{t("Du må være minst 16 år for å bruke WASLA.", "You must be at least 16 to use WASLA.")}</p>}
      <label className="wa-label">{t("By eller kommune", "City or municipality")}
        <select className="wa-input" value={municipality} onChange={(e) => setMunicipality(e.target.value === "" ? "" : Number(e.target.value))} onBlur={() => touch("municipality")}>
          <option value="">–</option>
          {regions.map((r) => <option key={r.id} value={r.id}>{r.name}{r.county ? ` · ${r.county}` : ""}</option>)}
        </select>
      </label>
      {touched.municipality && municipality === "" && <p className="wa-danger">{t("Velg by eller kommune.", "Choose a city or municipality.")}</p>}
      <div>
        <p className="wa-label-text">{t("Jeg registrerer meg som", "I'm registering as")}</p>
        <div className="wa-seg wa-seg-wide">
          <button type="button" className={section === "brothers" ? "on" : ""} onClick={() => { setSection("brothers"); touch("section"); }}>{t("Gutt / mann (Brødre)", "Boy / man (Brothers)")}</button>
          <button type="button" className={section === "sisters" ? "on" : ""} onClick={() => { setSection("sisters"); touch("section"); }}>{t("Jente / kvinne (Søstre)", "Girl / woman (Sisters)")}</button>
        </div>
        {touched.section && section !== "brothers" && section !== "sisters" && <p className="wa-danger">{t("Velg avdeling.", "Choose a section.")}</p>}
        <p className="wa-small">{t("Valget kan ikke endres senere, og avdelingen låses opp først etter godkjent manuell verifisering.", "This can't be changed later, and your section only unlocks after manual verification is approved.")}</p>
      </div>
      </>}
      {step === 1 && <>
        <p className="wa-p">{t("E-post brukes til innlogging. Bruk et passord du ikke bruker andre steder.", "Email is used to log in. Choose a password you do not use elsewhere.")}</p>
      <label className="wa-label">{t("E-post", "Email")}<input className="wa-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} onBlur={() => touch("email")} autoComplete="email" /></label>
      {touched.email && email.trim() !== "" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) && <p className="wa-danger">{t("Skriv en gyldig e-postadresse.", "Enter a valid email address.")}</p>}
      <label className="wa-label">{t("Passord (minst 8 tegn)", "Password (min 8 characters)")}<input className="wa-input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} onBlur={() => touch("password")} autoComplete="new-password" /></label>
      {touched.password && password.length > 0 && password.length < 8 && <p className="wa-danger">{t("Passordet må være minst 8 tegn.", "The password must be at least 8 characters.")}</p>}
      </>}
      {step === 2 && <>
      <div className="wl-review-info"><ShieldCheck size={22} /><div><strong>{t("Manuell godkjenning før tilgang", "Manual approval before access")}</strong><p>{t("Etter registrering vurderer en administrator opplysningene dine. Du får ikke tilgang til medlemsområdet før godkjenning. Ikke send ID-bilder eller fødselsnummer i chat.", "After registration an administrator reviews your details. You cannot access the member area until approved. Do not send identity documents or national ID numbers in chat.")}</p></div></div>
      <div className="wa-card wa-pad wa-stack">
        <Consent text={t("Jeg bekrefter at jeg er muslim (selvdeklarert).", "I confirm that I am Muslim (self-declared).")} checked={cMuslim} onChange={setCMuslim} />
        <Consent text={t("Jeg bekrefter at jeg bor i Norge.", "I confirm that I live in Norway.")} checked={cNorway} onChange={setCNorway} />
        <Consent text={t("Jeg samtykker eksplisitt til at WASLA behandler opplysningen om min religiøse tilhørighet for å gi tilgang til fellesskapet (GDPR). Samtykket kan trekkes tilbake ved å slette kontoen.", "I explicitly consent to WASLA processing my religious affiliation to grant access to the community (GDPR). I can withdraw consent by deleting my account.")} checked={cSpecial} onChange={setCSpecial} />
        <details><summary className="wa-linklike">{t("Les fellesskapsreglene", "Read the community rules")}</summary><CommunityRules t={t} /></details>
        <Consent text={t("Jeg godtar brukervilkårene, personvernerklæringen og fellesskapsreglene.", "I accept the terms of use, the privacy policy and the community rules.")} checked={cTerms && cPrivacy && cRules} onChange={(v) => { setCTerms(v); setCPrivacy(v); setCRules(v); }} />
        <Consent text={t("Jeg godtar reglene mot mobbing og trakassering.", "I accept the rules against bullying and harassment.")} checked={cAnti} onChange={setCAnti} />
      </div>
      </>}
      {error && <p className="wa-danger" role="alert">{error}</p>}
      {needsEmail && <p className="wa-gold-text" role="status">{t("Sjekk e-posten din for å bekrefte kontoen, og logg deretter inn.", "Check your email to confirm your account, then log in.")}</p>}
      <div className="wl-register-actions">
        {step > 0 && <button type="button" className="wa-btn wa-btn-outline" disabled={busy || needsEmail} onClick={() => moveStep(step-1)}>{t("Tilbake", "Back")}</button>}
        {step < 2 ? <button type="button" className="wa-btn wa-btn-primary" disabled={step === 0 ? !identityValid : !credentialsValid} onClick={() => moveStep(step+1)}>{t("Fortsett", "Continue")}</button> : <button type="button" className="wa-btn wa-btn-primary" disabled={!valid || busy || needsEmail} onClick={() => void submit()}>{busy ? "…" : t("Send registrering", "Submit registration")}</button>}
      </div>
      {step === 2 && !valid && <p className="wa-small">{t("Les og godta alle nødvendige vilkår og samtykker for å sende registreringen.", "Read and accept all required terms and consents before submitting.")}</p>}
      <p className="wa-small">{t("Dette er en betaversjon. Vilkår og personvern er foreløpige tekster.", "This is a beta version. Terms and privacy texts are preliminary.")}</p>
    </div>
  );
}

function SignIn({ api, t, onDone }: { api: Api; t: T; onDone: () => void }) {
  const [email, setEmail] = useState(""); const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null);
  async function submit() { if (busy || !email.trim() || !password) return; setBusy(true); setError(null); try { await api.signIn(email.trim(), password); onDone(); } catch (e) { setError(friendly(e, t)); } setBusy(false); }
  return (
    <div className="wa-col">
      <h1 className="wa-h1">{t("Logg inn", "Log in")}</h1>
      <label className="wa-label">{t("E-post", "Email")}<input className="wa-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></label>
      <label className="wa-label">{t("Passord", "Password")}<input className="wa-input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" onKeyDown={(e) => { if (e.key === "Enter" && email && password) void submit(); }} /></label>
      {error && <p className="wa-danger">{error}</p>}
      <button type="button" className="wa-btn wa-btn-primary" disabled={busy || !email || !password} onClick={() => void submit()}>{busy ? "…" : t("Logg inn", "Log in")}</button>
    </div>
  );
}

function Verification({ api, t, profile, onRefresh, onSignOut }: { api: Api; t: T; profile: Profile | null; onRefresh: () => Promise<void>; onSignOut: () => void }) {
  const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null); const [appeal, setAppeal] = useState(""); const [appealSent, setAppealSent] = useState(false);
  const status = profile?.verification_status ?? "not_verified";
  const statusText = status === "pending" ? t("Verifisering pågår", "Verification in progress") : status === "approved" ? t("Verifisering godkjent", "Verification approved") : status === "rejected" ? t("Verifisering avslått", "Verification rejected") : status === "suspended" ? t("Kontoen er suspendert", "Account suspended") : status === "banned" ? t("Kontoen er permanent utestengt", "Account permanently banned") : t("Ikke verifisert", "Not verified");
  async function request() {
    if (!window.confirm(t("Be om manuell verifisering? WASLA-teamet går gjennom opplysningene dine og kan bekrefte med deg på e-post. Du får ikke tilgang før verifiseringen er godkjent.", "Request manual verification? The WASLA team reviews your information and may confirm with you by email. You won't get access until verification is approved."))) return;
    setBusy(true); setError(null);
    try { await api.rpcVoid("request_manual_verification", {}); await onRefresh(); } catch (e) { setError(friendly(e, t)); }
    setBusy(false);
  }
  async function del() {
    if (!window.confirm(t("Slette kontoen? Kontoen og alle dine data slettes permanent.", "Delete account? Your account and all data are permanently deleted."))) return;
    try { await api.rpcVoid("delete_my_account", {}); api.clear(); onSignOut(); } catch (e) { setError(friendly(e, t)); }
  }
  return (
    <div className="wa-col">
      <h1 className="wa-h1">{t("Verifiser kontoen din", "Verify your account")}</h1>
      <p className="wa-p">{t("Alle medlemmer i WASLA er verifisert manuelt. En administrator kontrollerer opplysningene du oppga ved registrering – navn, alder, kommune og avdeling – og kan bekrefte med deg på e-post. Vi lagrer aldri fødselsnummer eller ID-bilder. Ingen avdelinger, profiler eller aktiviteter er tilgjengelige før verifiseringen er godkjent.", "Every WASLA member is manually verified. An administrator checks the information you gave at registration – name, age, municipality and section – and may confirm with you by email. We never store national ID numbers or ID photos. No sections, profiles or activities are available until verification is approved.")}</p>
      <div className="wa-card wa-pad">
        <p className="wa-label-text">{t("Status", "Status")}</p>
        <p className="wa-status-line"><ShieldCheck size={20} className="wa-gold-text" /> {statusText}</p>
        {profile && <p className="wa-small">{t("Valgt avdeling ved registrering: ", "Section chosen at registration: ")}{profile.declared_section === "brothers" ? t("Brødre", "Brothers") : t("Søstre", "Sisters")}</p>}
      </div>
      {(status === "not_verified" || status === "rejected") && (
        <>
          <button type="button" className="wa-btn wa-btn-primary" disabled={busy} onClick={() => void request()}>{busy ? "…" : t("Be om manuell verifisering", "Request manual verification")}</button>
          <p className="wa-small">{t("En administrator kontrollerer registreringen din manuelt. Religiøs tilhørighet er selvdeklarert og behandles etter GDPR.", "An administrator manually checks your registration. Religious affiliation is self-declared and processed under GDPR.")}</p>
        </>
      )}
      {status === "pending" && <p className="wa-p">{t("Forespørselen er sendt. En administrator kontrollerer opplysningene dine manuelt og kan bekrefte med deg på e-post. Du får beskjed når avgjørelsen er tatt, og fellesskapet låses opp først etter godkjenning.", "Your request was sent. An administrator manually checks your information and may confirm with you by email. You'll be notified when a decision is made, and the community unlocks only after approval.")}</p>}
      {(status === "rejected" || status === "suspended" || status === "banned") && (
        <div className="wa-card wa-pad wa-stack">
          <h2 className="wa-h2">{t("Klage", "Appeal")}</h2>
          {appealSent ? <p className="wa-gold-text">{t("Klagen er sendt. Et menneske vurderer saken.", "Your appeal was sent. A person will review it.")}</p> : (
            <>
              <textarea className="wa-input" rows={4} value={appeal} onChange={(e) => setAppeal(e.target.value)} placeholder={t("Forklar hvorfor avgjørelsen er feil", "Explain why the decision is wrong")} />
              <button type="button" className="wa-btn wa-btn-outline" disabled={appeal.trim().length < 5} onClick={() => void (async () => { try { await api.rpcVoid("submit_appeal", { p_message: appeal }); setAppealSent(true); } catch (e) { setError(friendly(e, t)); } })()}>{t("Send klage", "Send appeal")}</button>
            </>
          )}
        </div>
      )}
      {error && <p className="wa-danger">{error}</p>}
      <button type="button" className="wa-btn wa-btn-outline" onClick={() => void onRefresh()}>{t("Sjekk status på nytt", "Refresh status")}</button>
      <div className="wa-row-between">
        <button type="button" className="wa-linklike" onClick={onSignOut}>{t("Logg ut", "Log out")}</button>
        <button type="button" className="wa-linklike wa-danger" onClick={() => void del()}>{t("Slett konto", "Delete account")}</button>
      </div>
    </div>
  );
}

const REMINDERS: { no: string; en: string; source: "quran" | "bukhari"; ref: string }[] = [
  { no: "Med vanskeligheten kommer lettelsen.", en: "With hardship comes ease.", source: "quran", ref: "94:6" },
  { no: "Hjertene finner ro i Allahs minne.", en: "Hearts find rest in the remembrance of Allah.", source: "quran", ref: "13:28" },
  { no: "De troende er brødre – så skap fred mellom brødrene deres.", en: "The believers are but brothers – so make peace between your brothers.", source: "quran", ref: "49:10" },
  { no: "Husk Meg, så husker Jeg dere.", en: "Remember Me, and I will remember you.", source: "quran", ref: "2:152" },
  { no: "Den som stoler på Allah – Han er nok for ham.", en: "Whoever relies upon Allah – He is sufficient for him.", source: "quran", ref: "65:3" },
  { no: "Han er med dere hvor dere enn er.", en: "He is with you wherever you are.", source: "quran", ref: "57:4" },
  { no: "Ingen av dere tror fullt ut før han elsker for sin bror det han elsker for seg selv.", en: "None of you truly believes until he loves for his brother what he loves for himself.", source: "bukhari", ref: "13" },
  { no: "Handlingene dine teller etter intensjonen din.", en: "Your actions are judged by your intentions.", source: "bukhari", ref: "1" },
  { no: "Gjør ting enkle, og vanskeliggjør dem ikke.", en: "Make things easy, and do not make them difficult.", source: "bukhari", ref: "69" },
  { no: "Den beste av dere er den som lærer Koranen og lærer den bort til andre.", en: "The best among you are those who learn the Qur'an and teach it to others.", source: "bukhari", ref: "5027" },
];

function DailyReminder({ t, lang }: { t: T; lang: Lang }) {
  const [idx, setIdx] = useState(() => {
    const start = new Date(new Date().getFullYear(), 0, 0).getTime();
    return Math.floor((Date.now() - start) / 86400000) % REMINDERS.length;
  });
  const [copied, setCopied] = useState(false);
  const item = REMINDERS[idx];
  const text = lang === "en" ? item.en : item.no;
  const sourceLabel = item.source === "quran" ? `${t("Koranen", "Qur'an")} ${item.ref}` : `${t("Hadith", "Hadith")} · Sahih al-Bukhari ${item.ref}`;
  async function copy() {
    try { await navigator.clipboard.writeText(`${text} (${sourceLabel})`); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* clipboard unavailable */ }
  }
  return (
    <section className="wa-reminder" aria-label={t("Dagens påminnelse", "Daily reminder")}>
      <p className="wa-reminder-label"><Sparkles size={14} /> {t("Dagens påminnelse", "Daily reminder")}</p>
      <p className="wa-reminder-text">«{text}»</p>
      <p className="wa-reminder-source">{sourceLabel}</p>
      <div className="wa-reminder-actions">
        <button type="button" className="wa-chipbtn" onClick={() => setIdx((i) => (i + 1) % REMINDERS.length)}><RefreshCw size={14} /> {t("Ny påminnelse", "Another reminder")}</button>
        <button type="button" className="wa-chipbtn" onClick={() => void copy()} aria-label={t("Kopier påminnelsen", "Copy the reminder")}><Copy size={14} /> {copied ? t("Kopiert", "Copied") : t("Kopier", "Copy")}</button>
      </div>
    </section>
  );
}

function nextJummah(now: Date): Date {
  // Fredag (5) kl. 13:00 lokal tid som veiledende nedtelling – moskéene varierer.
  const d = new Date(now);
  d.setHours(13, 0, 0, 0);
  const add = (5 - d.getDay() + 7) % 7;
  d.setDate(d.getDate() + add);
  if (d.getTime() <= now.getTime()) d.setDate(d.getDate() + 7);
  return d;
}

function JummahCountdown({ t, lang }: { t: T; lang: Lang }) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const iv = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(iv);
  }, []);
  const target = now ? nextJummah(now) : null;
  const diff = target && now ? target.getTime() - now.getTime() : 0;
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  const mins = Math.floor((diff % 3600000) / 60000);
  const isToday = target ? target.toDateString() === new Date().toDateString() : false;
  const dateText = target
    ? new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "nb-NO", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(target)
    : "";
  return (
    <section className="wa-jummah" aria-label={t("Nedtelling til Jummah", "Countdown to Jumu'ah")}>
      <p className="wa-jummah-label"><Landmark size={15} /> {t("Neste Jummah", "Next Jumu'ah")}</p>
      {target && now ? (
        <>
          <p className="wa-jummah-main">
            {isToday
              ? t(`Jummah er i dag om ${hours} t og ${mins} min`, `Jumu'ah is today in ${hours}h ${mins}min`)
              : days === 1
                ? t(`Jummah er i morgen om ${hours} t og ${mins} min`, `Jumu'ah is tomorrow in ${hours}h ${mins}min`)
                : t(`Fredag om ${days} dager, ${hours} t og ${mins} min`, `Friday in ${days} days, ${hours}h ${mins}min`)}
          </p>
          <p className="wa-jummah-date">{dateText} · {t("kl. 13:00", "at 13:00")}</p>
          <p className="wa-jummah-note">{t("Tidene varierer mellom moskéer – sjekk tidene hos din lokale moské. Finn Jummah-aktiviteter i Utforsk.", "Times vary between mosques – check your local mosque's times. Find Jumu'ah activities in Explore.")}</p>
        </>
      ) : (
        <p className="wa-jummah-main">{t("Fredag kl. 13:00", "Friday at 13:00")}</p>
      )}
    </section>
  );
}

function InviteFriend({ t }: { t: T }) {
  const [copied, setCopied] = useState(false);
  const text = t("Sjekk ut WASLA – en verifisert vennskaps- og aktivitetsapp for muslimer i Norge:", "Check out WASLA – a verified friendship and activities app for Muslims in Norway:");
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(`${text} ${APP_URL}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch { /* clipboard unavailable */ }
  }
  async function share() {
    const nav = navigator as Navigator & { share?: (data: { title: string; text: string; url: string }) => Promise<void> };
    if (typeof nav.share === "function") {
      try { await nav.share({ title: "WASLA", text, url: APP_URL }); return; }
      catch { /* user cancelled or share failed – fall back to copy */ }
    }
    await copyLink();
  }
  return (
    <section className="wa-invite" aria-label={t("Inviter en venn", "Invite a friend")}>
      <div className="wa-invite-text">
        <h2 className="wa-h2" style={{ marginTop: 0 }}>{t("Inviter en venn", "Invite a friend")}</h2>
        <p className="wa-small">{t("Kjenner du en bror eller søster som burde være med? Del WASLA – nye medlemmer registrerer seg selv og verifiseres av WASLA-teamet.", "Know a brother or sister who should join? Share WASLA – new members register themselves and are verified by the WASLA team.")}</p>
      </div>
      <div className="wa-invite-actions">
        <button type="button" className="wa-btn wa-btn-primary" onClick={() => void share()}><Share2 size={17} /> {t("Del WASLA", "Share WASLA")}</button>
        <button type="button" className="wa-btn wa-btn-outline" onClick={() => void copyLink()}><Copy size={16} /> {copied ? t("Lenke kopiert", "Link copied") : t("Kopier lenken", "Copy link")}</button>
      </div>
      <p className="wa-small wa-invite-url">{APP_URL}</p>
    </section>
  );
}

function BackBar({ title, onBack }: { title?: string; onBack: () => void }) {
  return <div className="wa-backbar"><button type="button" className="wa-iconbtn" onClick={onBack} aria-label="Tilbake"><ArrowLeft size={20} /></button>{title && <h1 className="wa-h1-sm">{title}</h1>}</div>;
}

function ChatScreen({ api, t, me, kind, id, title, onBack, onChanged }: { api: Api; t: T; me: string; kind: "activity" | "group" | "direct"; id: string; title: string; onBack: () => void; onChanged: () => void }) {
  const [rows, setRows] = useState<MessageRow[]>([]); const [text, setText] = useState(""); const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    const filter = kind === "direct" ? `other_id=eq.${id}` : kind === "activity" ? `activity_id=eq.${id}` : `group_id=eq.${id}`;
    try { const r = await api.get<MessageRow[]>(`/rest/v1/message_rows?${filter}&select=*&order=created_at.asc&limit=300`); setRows(r); } catch { /* polling keeps trying */ }
  }, [api, kind, id]);
  useEffect(() => { void load(); const iv = setInterval(() => void load(), 4000); return () => clearInterval(iv); }, [load]);
  async function send() {
    const body = text.trim(); if (!body) return;
    try {
      if (kind === "direct") await api.rpcVoid("send_direct_message", { other: id, p_body: body });
      else await api.rpcVoid("send_message", { aid: kind === "activity" ? id : null, gid: kind === "group" ? id : null, p_body: body });
      setText(""); setError(null); await load(); onChanged();
    } catch { setError(kind === "direct" ? t("Denne personen godtar ikke meldinger fra deg (privatinnstillinger eller blokkering), eller dere er ikke i samme avdeling/aldersgruppe.", "This person doesn't accept messages from you (privacy settings or a block), or you're not in the same section/age group.") : t("Meldingen kunne ikke sendes.", "The message couldn't be sent.")); }
  }
  async function report(m: MessageRow) {
    const reason = window.prompt(t("Hvorfor rapporterer du meldingen?", "Why are you reporting this message?"), t("Upassende melding", "Inappropriate message"));
    if (reason === null) return;
    try { await api.rpcVoid("report_content", { p_type: "message", p_target: m.id, p_reason: reason || t("Upassende melding", "Inappropriate message"), p_details: null }); window.alert(t("Rapporten er sendt. Et menneske vurderer saken.", "Report sent. A person will review it.")); } catch (e) { setError(friendly(e, t)); }
  }
  async function block() {
    if (!window.confirm(t("Blokkere denne brukeren? Dere kan ikke sende meldinger til hverandre etterpå.", "Block this user? You won't be able to message each other afterwards."))) return;
    try { await api.rpcVoid("block_user", { uid: id }); onChanged(); onBack(); } catch (e) { setError(friendly(e, t)); }
  }
  return (
    <div className="wa-chatwrap">
      <div className="wa-backbar">
        <button type="button" className="wa-iconbtn" onClick={onBack} aria-label="Tilbake"><ArrowLeft size={20} /></button>
        <h1 className="wa-h1-sm">{title}</h1>
        <span style={{ flex: 1 }} />
        {kind === "direct" && <button type="button" className="wa-linklike wa-danger" onClick={() => void block()}>{t("Blokker", "Block")}</button>}
      </div>
      <div className="wa-chatlog">
        {rows.length === 0 && <p className="wa-empty">{t("Ingen meldinger ennå. Vær høflig og respektfull.", "No messages yet. Be polite and respectful.")}</p>}
        {rows.map((m) => { const mine = m.sender_id.toLowerCase() === me; return (
          <div key={m.id} className={mine ? "wa-msg-row mine" : "wa-msg-row"}>
            <div className={mine ? "wa-bubble mine" : "wa-bubble"}>
              {!mine && <div className="wa-msg-name">{m.sender_name}</div>}
              <div>{m.body}</div>
              {!mine && <button type="button" className="wa-flag" onClick={() => void report(m)} aria-label={t("Rapporter melding", "Report message")}><Flag size={12} /></button>}
            </div>
          </div> ); })}
      </div>
      {error && <p className="wa-danger wa-pad-x">{error}</p>}
      <div className="wa-chatinput">
        <input className="wa-input" value={text} onChange={(e) => setText(e.target.value)} placeholder={t("Skriv en melding", "Write a message")} onKeyDown={(e) => { if (e.key === "Enter" && text.trim()) void send(); }} />
        <button type="button" className="wa-send" disabled={!text.trim()} onClick={() => void send()} aria-label={t("Send", "Send")}><Send size={20} /></button>
      </div>
    </div>
  );
}

function statusLabel(a: ActivityCard, t: T, lang: Lang): string {
  const past = new Date(a.starts_at) < new Date();
  if (a.status === "cancelled") return t("Avlyst", "Cancelled");
  if (a.status === "rejected") return t("Avslått", "Rejected");
  if (a.status === "completed" || (past && (a.status === "auto_approved" || a.status === "manually_approved"))) return t("Gjennomført", "Completed");
  if (a.status === "auto_approved") return t("Automatisk godkjent", "Automatically approved");
  if (a.status === "manually_approved") return t("Manuelt godkjent", "Manually approved");
  if (a.status === "awaiting_admin_approval") return t("Avventer administrativ godkjenning", "Awaiting admin approval");
  return t("Avventer deltakere", "Awaiting participants");
}

function ActivityDetail({ api, t, lang, a, me, onBack, onRefresh, openChat, openDM }: { api: Api; t: T; lang: Lang; a: ActivityCard; me: string; onBack: () => void; onRefresh: () => Promise<void>; openChat: (id: string, title: string) => void; openDM: (id: string, name: string) => void }) {
  const [people, setPeople] = useState<ParticipantCard[]>([]); const [error, setError] = useState<string | null>(null);
  const isOrganizer = a.organizer_id.toLowerCase() === me;
  const load = useCallback(async () => { try { setPeople(await api.get<ParticipantCard[]>(`/rest/v1/participant_cards?activity_id=eq.${a.id}&select=*`)); } catch { /* ignore */ } }, [api, a.id]);
  useEffect(() => { void load(); }, [load]);
  async function run(fn: () => Promise<void>) { try { await fn(); await onRefresh(); await load(); } catch (e) { setError(friendly(e, t)); } }
  const confirmed = people.filter((x) => x.status === "confirmed");
  const requested = people.filter((x) => x.status === "requested");
  return (
    <div className="wa-col">
      <BackBar onBack={onBack} />
      <span className="wa-chip">{lang === "en" ? a.category_en : a.category_no}</span>
      <h1 className="wa-h1">{a.title}</h1>
      <p className="wa-p">{fmtDate(a.starts_at, lang)} · {a.municipality}{a.venue ? ` · ${a.venue}` : ""}</p>
      <p className="wa-p">{t(`${a.participant_count} deltakere`, `${a.participant_count} participants`)} · {statusLabel(a, t, lang)}</p>
      {a.description && <p className="wa-p">{a.description}</p>}
      {a.cost_text && <p className="wa-p"><strong>{t("Pris", "Cost")}:</strong> {a.cost_text}</p>}
      {a.practical_info && <p className="wa-p"><strong>{t("Praktisk info", "Practical info")}:</strong> {a.practical_info}</p>}
      <p className="wa-p">{t("Arrangør", "Organizer")}: {a.organizer_name}{a.organizer_age != null ? `, ${a.organizer_age}` : ""}</p>
      {error && <p className="wa-danger">{error}</p>}
      <div className="wa-stack">
        {a.my_status === "confirmed" && <button type="button" className="wa-btn wa-btn-emerald" onClick={() => openChat(a.id, a.title)}>{t("Åpne aktivitetschat", "Open activity chat")}</button>}
        {isOrganizer && a.my_status !== "confirmed" && <p className="wa-small">{t("Du er arrangør. Chat åpnes når du er bekreftet deltaker.", "You're the organizer. Chat opens once you're a confirmed participant.")}</p>}
        {!isOrganizer && a.my_status !== "confirmed" && a.my_status !== "requested" && <button type="button" className="wa-btn wa-btn-primary" disabled={!a.registration_open} onClick={() => void run(() => api.rpcVoid("request_join", { aid: a.id }))}>{t("Jeg blir med", "I'll join")}</button>}
        {a.my_status === "requested" && <button type="button" className="wa-btn wa-btn-outline" onClick={() => { if (window.confirm(t("Trekke forespørselen om å bli med?", "Withdraw your join request?"))) void run(() => api.rpcVoid("leave_activity", { aid: a.id })); }}>{t("Trekk forespørsel", "Withdraw request")}</button>}
        {a.my_status === "confirmed" && !isOrganizer && <button type="button" className="wa-btn wa-btn-outline" onClick={() => { if (window.confirm(t("Melde deg av aktiviteten?", "Leave this activity?"))) void run(() => api.rpcVoid("leave_activity", { aid: a.id })); }}>{t("Meld meg av", "Leave")}</button>}
        {isOrganizer && (
          <>
            <label className="wa-checkrow"><input type="checkbox" checked={a.registration_open} onChange={(e) => void run(() => api.rpcVoid("set_registration_open", { aid: a.id, open: e.target.checked }))} /> {t("Påmelding åpen", "Registration open")}</label>
            {a.status === "awaiting_admin_approval" && <button type="button" className="wa-btn wa-btn-outline" onClick={() => void run(() => api.rpcVoid("request_admin_review", { aid: a.id }))}>{t("Be om manuell godkjenning", "Request manual approval")}</button>}
            <button type="button" className="wa-btn wa-btn-danger-outline" onClick={() => { if (window.confirm(t("Avlyse aktiviteten?", "Cancel this activity?"))) void run(() => api.rpcVoid("cancel_activity", { aid: a.id })); }}>{t("Avlys aktivitet", "Cancel activity")}</button>
          </>
        )}
      </div>
      <h2 className="wa-h2">{t("Deltakere", "Participants")} ({confirmed.length})</h2>
      <div className="wa-stack">
        {confirmed.map((x) => (
          <div key={x.user_id} className="wa-personrow">
            <Avatar api={api} path={x.avatar_path} name={x.first_name} />
            <span>{x.first_name}, {x.age}</span>
            <span style={{ flex: 1 }} />
            {x.user_id.toLowerCase() !== me && x.allow_contact !== "nobody" && <button type="button" className="wa-chipbtn" onClick={() => openDM(x.user_id, x.first_name)}><MessageCircle size={15} /> {t("Melding", "Message")}</button>}
          </div>
        ))}
        {confirmed.length === 0 && <p className="wa-small">{t("Ingen bekreftede deltakere ennå.", "No confirmed participants yet.")}</p>}
      </div>
      {isOrganizer && requested.length > 0 && (
        <>
          <h2 className="wa-h2">{t("Forespørsler", "Requests")} ({requested.length})</h2>
          <div className="wa-stack">
            {requested.map((x) => (
              <div key={x.user_id} className="wa-personrow">
                <Avatar api={api} path={x.avatar_path} name={x.first_name} />
                <span>{x.first_name}, {x.age}</span>
                <span style={{ flex: 1 }} />
                <button type="button" className="wa-btn wa-btn-outline wa-btn-sm" onClick={() => void run(() => api.rpcVoid("respond_join", { aid: a.id, uid: x.user_id, accept: false }))}>{t("Avslå", "Decline")}</button>
                <button type="button" className="wa-btn wa-btn-emerald wa-btn-sm" onClick={() => void run(() => api.rpcVoid("respond_join", { aid: a.id, uid: x.user_id, accept: true }))}>{t("Godta", "Accept")}</button>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function GroupDetail({ api, t, g, me, onBack, onRefresh, openChat, openDM }: { api: Api; t: T; g: GroupCard; me: string; onBack: () => void; onRefresh: () => Promise<void>; openChat: (id: string, title: string) => void; openDM: (id: string, name: string) => void }) {
  const [members, setMembers] = useState<GroupMemberCard[]>([]); const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => { try { setMembers(await api.get<GroupMemberCard[]>(`/rest/v1/group_member_cards?group_id=eq.${g.id}&select=*`)); } catch { /* ignore */ } }, [api, g.id]);
  useEffect(() => { void load(); }, [load]);
  async function run(fn: () => Promise<void>) { try { await fn(); await onRefresh(); await load(); } catch (e) { setError(friendly(e, t)); } }
  return (
    <div className="wa-col">
      <BackBar title={g.name} onBack={onBack} />
      {g.description && <p className="wa-p">{g.description}</p>}
      {g.rules && <p className="wa-p"><strong>{t("Regler", "Rules")}:</strong> {g.rules}</p>}
      <p className="wa-p">{t(`${g.member_count} medlemmer`, `${g.member_count} members`)}{g.municipality ? ` · ${g.municipality}` : ""}</p>
      {error && <p className="wa-danger">{error}</p>}
      {g.is_member
        ? <div className="wa-stack"><button type="button" className="wa-btn wa-btn-emerald" onClick={() => openChat(g.id, g.name)}>{t("Åpne gruppechat", "Open group chat")}</button>
            <button type="button" className="wa-btn wa-btn-outline" onClick={() => { if (window.confirm(t("Forlate gruppen?", "Leave this group?"))) void run(() => api.rpcVoid("leave_group", { gid: g.id })); }}>{t("Forlat gruppe", "Leave group")}</button></div>
        : <button type="button" className="wa-btn wa-btn-primary" onClick={() => void run(() => api.rpcVoid("join_group", { gid: g.id }))}>{t("Bli med i gruppe", "Join group")}</button>}
      <h2 className="wa-h2">{t("Medlemmer", "Members")}</h2>
      <div className="wa-stack">
        {members.map((x) => (
          <div key={x.user_id} className="wa-personrow">
            <Avatar api={api} path={x.avatar_path} name={x.first_name} />
            <span>{x.first_name}, {x.age}</span>
            {x.role === "admin" && <span className="wa-chip">{t("Admin", "Admin")}</span>}
            <span style={{ flex: 1 }} />
            {x.user_id.toLowerCase() !== me && x.allow_contact !== "nobody" && <button type="button" className="wa-chipbtn" onClick={() => openDM(x.user_id, x.first_name)}><MessageCircle size={15} /> {t("Melding", "Message")}</button>}
          </div>
        ))}
      </div>
    </div>
  );
}

type StaffMemberProfile = StaffMemberSearchResult & { age: number; municipality: string | null; email: string | null; created_at: string; avatar_path: string | null };

function StaffProfileAvatar({api, path, name}: {api: Api; path: string | null; name: string}) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let active = true; let allocated: string | null = null;
    setUrl(null);
    void api.avatarUrl(path).then((value) => { if (!active) { if (value) URL.revokeObjectURL(value); return; } allocated = value; setUrl(value); });
    return () => { active = false; if (allocated) URL.revokeObjectURL(allocated); };
  }, [api, path]);
  return <span className="wa-avatar" style={{width: 76, height: 76, fontSize: 30, flexShrink: 0}} aria-hidden="true">{url ? <img src={url} alt="" onError={() => setUrl(null)} style={{width:"100%",height:"100%",objectFit:"cover",borderRadius:"50%"}} /> : (name.trim()[0] ?? "?").toUpperCase()}</span>;
}

function StaffMembersScreen({ api, t, onBack, canAdmin }: { api: Api; t: T; onBack: () => void; canAdmin: boolean }) {
  const [query, setQuery] = useState(""); const [results, setResults] = useState<StaffMemberSearchResult[] | null>(null);
  const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null); const [notice, setNotice] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<StaffMemberProfile | null>(null);
  const [detailError, setDetailError] = useState(false);
  const [detailRevision, setDetailRevision] = useState(0);
  useEffect(() => {
    let active = true;
    setDetail(null); setDetailError(false);
    if (selectedId) void api.rpc<StaffMemberProfile>("admin_member_profile", { p_member_id: selectedId }).then((value) => {
      if (!active) return;
      if (!value || value.user_id !== selectedId || typeof value.first_name !== "string") { setDetailError(true); return; }
      setDetail(value);
    }).catch(() => { if (active) setDetailError(true); });
    return () => { active = false; };
  }, [api, selectedId, detailRevision]);
  const statusLabel = (st: string) => st === "approved" ? t("Godkjent", "Approved") : st === "pending" ? t("Venter", "Waiting") : st === "rejected" ? t("Avslått", "Rejected") : st === "suspended" ? t("Suspendert", "Suspended") : st === "banned" ? t("Utestengt", "Banned") : t("Ikke sendt inn", "Not submitted");
  async function search() {
    const q = query.trim();
    if (q.length < 2 || busy) return;
    setBusy(true); setError(null); setNotice(null);
    try { setResults(await api.rpc<StaffMemberSearchResult[]>("search_staff_members", { p_query: q })); }
    catch (e) { setResults(null); setError(friendly(e, t)); }
    setBusy(false);
  }
  async function reload() { await search(); setDetailRevision((n) => n + 1); }
  async function setMute(it: StaffMemberSearchResult) {
    const note = window.prompt(it.muted ? t("Oppheve dempingen? Notat (valgfritt) – handlingen loggføres.", "Unmute? Note (optional) – the action is logged.") : t("Dempe medlemmet? Notat (valgfritt) – handlingen loggføres.", "Mute the member? Note (optional) – the action is logged."), "");
    if (note === null) return;
    try { await api.rpcVoid("admin_set_mute", { uid: it.user_id, p_muted: !it.muted, note: note.trim() === "" ? null : note }); setNotice(t("Oppdatert.", "Updated.")); await reload(); } catch (e) { setError(friendly(e, t)); }
  }
  async function setStatus(it: StaffMemberSearchResult, status: string) {
    const labels: Record<string, string> = { suspended: t("Suspendere medlemmet midlertidig? Notat (valgfritt) – avgjørelsen loggføres.", "Temporarily suspend the member? Note (optional) – the decision is logged."), approved: t("Godkjenne/gjenåpne medlemmet etter manuell vurdering? Vurderingsnotat er påkrevd – avgjørelsen loggføres.", "Approve/reopen the member after manual review? A review note is required – the decision is logged."), banned: t("Utestenge medlemmet permanent? Notat (valgfritt) – avgjørelsen loggføres.", "Permanently ban the member? Note (optional) – the decision is logged.") };
    const note = window.prompt(labels[status] ?? "", "");
    if (note === null) return;
    if (status === "approved" && !note.trim()) { setError(t("Skriv et notat om vurderingen før godkjenning.", "Enter a review note before approval.")); return; }
    try { await api.rpcVoid("admin_set_verification", { uid: it.user_id, new_status: status, note: note.trim() === "" ? null : note }); setNotice(t("Oppdatert.", "Updated.")); await reload(); } catch (e) { setError(friendly(e, t)); }
  }
  async function contact(it: StaffMemberSearchResult) {
    const body = window.prompt(t("Send et offisielt varsel fra WASLA til medlemmet (vises som appvarsel, ikke som privat chat):", "Send an official WASLA notice to the member (shown as an app notification, not a private chat):"), "");
    if (body === null || body.trim().length < 3) return;
    try { await api.rpcVoid("admin_contact_member", { uid: it.user_id, p_body: body.trim() }); setNotice(t("Varsel sendt.", "Notice sent.")); } catch (e) { setError(friendly(e, t)); }
  }
  const isSelf = (id: string) => id.toLowerCase() === (api.userId ?? "").toLowerCase();
  const renderActions = (it: StaffMemberSearchResult) => (<>
          {!it.staff_role && !isSelf(it.user_id) && (
            <div className="wa-row">
              <button type="button" className="wa-chipbtn" onClick={() => void setMute(it)}>{it.muted ? t("Opphev demping", "Unmute") : t("Demp", "Mute")}</button>
              {it.verification_status !== "suspended" && it.verification_status !== "banned" && <button type="button" className="wa-chipbtn" onClick={() => void setStatus(it, "suspended")}>{t("Suspender midlertidig", "Suspend temporarily")}</button>}
              {(["pending", "not_verified"].includes(it.verification_status) || (canAdmin && it.verification_status === "suspended")) && <button type="button" className="wa-chipbtn" onClick={() => void setStatus(it, "approved")}>{it.verification_status === "suspended" ? t("Gjenåpne", "Reopen") : t("Godkjenn", "Approve")}</button>}
              {canAdmin && it.verification_status !== "banned" && <button type="button" className="wa-chipbtn" onClick={() => void setStatus(it, "banned")}>{t("Utesteng permanent", "Ban permanently")}</button>}
              {canAdmin && it.verification_status !== "banned" && <button type="button" className="wa-chipbtn" onClick={() => void contact(it)}><Send size={14} /> {t("Offisielt varsel", "Official notice")}</button>}
            </div>
          )}
  </>);
  if (selectedId) return <div className="wa-col">
    <BackBar title={t("Medlemsprofil", "Member profile")} onBack={() => { setSelectedId(null); setDetail(null); setDetailError(false); setError(null); setNotice(null); }} />
    <p className="wa-small">{t("Kun for WASLA-teamet. Profiloppslag loggføres.", "WASLA staff only. Profile views are logged.")}</p>
    {notice && <p role="status" className="wa-gold-text">{notice}</p>}
    {error && <p role="alert" className="wa-danger">{error}</p>}
    {detailError ? <div className="wa-card wa-pad wa-stack"><p role="alert">{t("Kunne ikke hente profilen. Prøv igjen eller gå tilbake.", "Could not load profile. Try again or go back.")}</p><button type="button" className="wa-btn wa-btn-outline" onClick={() => { setDetailError(false); setDetailRevision(n=>n+1); }}>{t("Prøv igjen", "Retry")}</button></div> : !detail ? <p role="status" className="wa-small">{t("Henter profil …", "Loading profile …")}</p> : <>
      <div className="wa-card wa-pad wa-stack"><div className="wa-row" style={{alignItems:"center",gap:16}}><StaffProfileAvatar key={detail.user_id} api={api} path={detail.avatar_path} name={detail.first_name} /><div style={{minWidth:0}}><h2 className="wa-h2" style={{overflowWrap:"anywhere"}}>{detail.first_name}, {detail.age}</h2><p className="wa-small">{detail.municipality ?? t("Ikke oppgitt", "Not provided")} · {detail.section === "brothers" ? t("Brødre","Brothers") : detail.section === "sisters" ? t("Søstre","Sisters") : t("Ikke oppgitt","Not provided")}</p><p className="wa-gold-text">{statusLabel(detail.verification_status)}{detail.muted ? " · " + t("Dempet","Muted") : ""}</p></div></div></div>
      <div className="wa-card wa-pad wa-stack"><p className="wa-small">{t("E-post", "Email")}</p><p className="wa-strong" style={{overflowWrap:"anywhere"}}>{detail.email || t("Ikke oppgitt", "Not provided")}</p><p className="wa-small">{t("Registrert", "Registered")}</p><p className="wa-strong">{new Date(detail.created_at).toLocaleDateString(t("nb-NO","en-GB"))}</p><p className="wa-small">{t("Rolle", "Role")}</p><p className="wa-strong">{detail.staff_role === "owner" ? t("Eier","Owner") : detail.staff_role === "head_admin" ? t("Hovedadmin","Head admin") : detail.staff_role === "admin" ? t("Admin","Admin") : detail.staff_role === "moderator" ? t("Moderator","Moderator") : t("Medlem","Member")}</p></div>
      {!detail.staff_role && !isSelf(detail.user_id) && <div className="wa-card wa-pad wa-stack"><h3 className="wa-strong">{t("Administrer medlem", "Manage member")}</h3>{renderActions(detail)}</div>}
    </>}
  </div>;
  return (
    <div className="wa-col">
      <BackBar title={t("Medlemssøk (staff)", "Member search (staff)")} onBack={onBack} />
      <p className="wa-p">{t("Administrativt søk. Moderator kan godkjenne nye medlemmer etter manuell vurdering, dempe/oppheve demping og suspendere midlertidig. Administrator kan i tillegg gjenåpne, permanent utestenge og sende offisielle varsler.", "Administrative search. Moderators can approve new members after manual review, mute/unmute and temporarily suspend. Administrators can also reopen, permanently ban and send official notices.")}</p>
      <label className="wa-search"><Search size={18} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("Skriv minst 2 tegn …", "Type at least 2 characters …")} onKeyDown={(e) => { if (e.key === "Enter" && query.trim().length >= 2) void search(); }} /></label>
      {query.trim().length > 0 && query.trim().length < 2 && <p className="wa-small">{t("Skriv minst 2 tegn for å søke.", "Type at least 2 characters to search.")}</p>}
      <button type="button" className="wa-btn wa-btn-primary" disabled={busy || query.trim().length < 2} onClick={() => void search()}>{busy ? "…" : t("Søk", "Search")}</button>
      {notice && <p className="wa-gold-text" role="status">{notice}</p>}
      {error && <p className="wa-danger" role="alert">{error}</p>}
      {results !== null && results.length === 0 && !error && <p className="wa-empty">{t("Ingen medlemmer funnet.", "No members found.")}</p>}
      {results?.map((it) => (
        <div key={it.user_id} className="wa-card wa-pad wa-stack">
          <p className="wa-strong">{it.first_name}</p>
          <p className="wa-small">{it.section === "brothers" ? t("Brødre", "Brothers") : t("Søstre", "Sisters")} · {statusLabel(it.verification_status)}{it.muted ? ` · ${t("Dempet", "Muted")}` : ""}{it.staff_role ? ` · ${t("Staff", "Staff")}: ${it.staff_role}` : ""}</p>
          <button type="button" className="wa-btn wa-btn-outline" onClick={() => { setDetail(null); setDetailError(false); setError(null); setNotice(null); setSelectedId(it.user_id); }}>{t("Vis profil", "View profile")} <ChevronRight size={16} /></button>
          {renderActions(it)}
        </div>
      ))}
    </div>
  );
}

function MemberSearch({ api, t, lang, onMessage, heading }: { api: Api; t: T; lang: Lang; onMessage: (id: string, name: string) => void; heading: string }) {
  const [query, setQuery] = useState(""); const [results, setResults] = useState<MemberSearchResult[] | null>(null);
  const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null);
  async function search() {
    const q = query.trim();
    if (q.length < 2 || busy) return;
    setBusy(true); setError(null);
    try { setResults(await api.rpc<MemberSearchResult[]>("search_members", { p_query: q })); }
    catch (e) { setResults(null); setError(friendly(e, t)); }
    setBusy(false);
  }
  return (
    <div className="wa-col">
      <h2 className="wa-h2 wa-section">{heading}</h2>
      <p className="wa-small">{t("Finn godkjente medlemmer og send melding direkte, uten felles gruppe hvis kontaktinnstillingene tillater det.", "Find approved members and message them directly, without a shared group if their contact settings allow it.")}</p>
      <label className="wa-search"><Search size={18} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("Skriv minst 2 tegn …", "Type at least 2 characters …")} onKeyDown={(e) => { if (e.key === "Enter" && query.trim().length >= 2) void search(); }} /></label>
      {query.trim().length > 0 && query.trim().length < 2 && <p className="wa-small">{t("Skriv minst 2 tegn for å søke.", "Type at least 2 characters to search.")}</p>}
      <button type="button" className="wa-btn wa-btn-outline" disabled={busy || query.trim().length < 2} onClick={() => void search()}>{busy ? "…" : t("Søk", "Search")}</button>
      {error && <p className="wa-danger" role="alert">{error}</p>}
      {results !== null && results.length === 0 && !error && <p className="wa-empty">{t("Ingen medlemmer funnet.", "No members found.")}</p>}
      {results?.map((m) => (
        <div key={m.id} className="wa-personrow">
          <Avatar api={api} path={null} name={m.first_name} />
          <span><strong>{m.first_name}</strong>, {m.age}<br /><span className="wa-small">{m.section === "brothers" ? t("Brødre", "Brothers") : t("Søstre", "Sisters")}{m.municipality ? ` · ${m.municipality}` : ""}</span></span>
          <span style={{ flex: 1 }} />
          {m.can_message && <button type="button" className="wa-chipbtn" onClick={() => onMessage(m.id, m.first_name)}><MessageCircle size={15} /> {t("Send melding", "Message")}</button>}
          {!m.can_message && <span className="wa-small">{t("Kontakt begrenset", "Contact limited")}</span>}
        </div>
      ))}
    </div>
  );
}

// Engangsmail-domener som bør få admin til å sjekke søkeren ekstra nøye.
// Merker bevisst ikke bare "mail" – det ville flagget Gmail/Hotmail osv.
const SUSPICIOUS_DOMAINS = ["temp", "guerrilla", "mailinator", "10minutemail", "throwaway", "yopmail", "trashmail", "disposable", "mintemail", "fakemail"];
function suspiciousDomain(email: string | null): boolean {
  const d = email?.split("@")[1]?.toLowerCase() ?? "";
  return d !== "" && SUSPICIOUS_DOMAINS.some((x) => d.includes(x));
}

function ModeratorQueue({ api, t, lang, regions, onBack, canDecide }: { api: Api; t: T; lang: Lang; regions: Region[]; onBack: () => void; canDecide?: boolean }) {
  const [items, setItems] = useState<PendingVerification[]>([]); const [loading, setLoading] = useState(true); const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => { setLoading(true); try { setItems(await api.rpc<PendingVerification[]>("pending_verifications", {})); setError(null); } catch (e) { setError(friendly(e, t)); } setLoading(false); }, [api, t]);
  useEffect(() => { void load(); }, [load]);
  async function decide(it: PendingVerification, status: string) {
    const note = window.prompt(status === "approved" ? t("Godkjenne medlemmet? Notat (valgfritt) – avgjørelsen loggføres.", "Approve member? Note (optional) – the decision is logged.") : t("Avslå medlemmet? Notat (valgfritt) – avgjørelsen loggføres.", "Reject member? Note (optional) – the decision is logged."), "");
    if (note === null) return;
    try { await api.rpcVoid("admin_set_verification", { uid: it.user_id, new_status: status, note: note.trim() === "" ? null : note }); await load(); } catch (e) { setError(friendly(e, t)); }
  }
  async function changeSection(it: PendingVerification) {
    const next = it.declared_section === "brothers" ? "sisters" : "brothers";
    const label = next === "brothers" ? t("Brødre", "Brothers") : t("Søstre", "Sisters");
    if (!window.confirm(t(`Flytte ${it.first_name} til ${label}? Gjør dette bare hvis personen har valgt feil avdeling.`, `Move ${it.first_name} to ${label}? Only do this if the person chose the wrong section.`))) return;
    try { await api.rpcVoid("admin_set_declared_section", { uid: it.user_id, new_section: next }); await load(); } catch (e) { setError(friendly(e, t)); }
  }
  const regionName = (id: number | null) => regions.find((r) => r.id === id)?.name ?? "–";
  return (
    <div className="wa-col">
      <BackBar title={t("Verifiseringskø", "Verification queue")} onBack={onBack} />
      <p className="wa-p">{t("Kontroller opplysningene manuelt. Bekreft gjerne med brukeren på e-post før du godkjenner. Avgjørelsen loggføres.", "Check the details manually. Feel free to confirm with the user by email before approving. The decision is logged.")}</p>
      {loading && <p className="wa-p">…</p>}
      {!loading && items.length === 0 && <p className="wa-empty">{t("Ingen ventende verifiseringer.", "No pending verifications.")}</p>}
      {items.map((it) => (
        <div key={it.user_id} className="wa-card wa-pad wa-stack">
          <p className="wa-strong">{it.first_name}, {ageOf(it.birth_date)}</p>
          {it.email && <p className="wa-small">{it.email}{suspiciousDomain(it.email) && <span className="wa-danger"> — {t("Mulig engangs-e-post – kontroller nøye før godkjenning.", "Possible disposable email – check carefully before approving.")}</span>}</p>}
          <p className="wa-small">{it.declared_section === "brothers" ? t("Brødre", "Brothers") : t("Søstre", "Sisters")} · {regionName(it.municipality_id)} · {fmtDay(it.created_at, lang)}{it.verification_status === "not_verified" ? ` · ${t("Ikke sendt inn ennå", "Not submitted yet")}` : ""}</p>
          {canDecide && <>
          <div className="wa-row">
            <button type="button" className="wa-btn wa-btn-emerald wa-btn-sm" onClick={() => void decide(it, "approved")}>{t("Godkjenn", "Approve")}</button>
            <button type="button" className="wa-btn wa-btn-outline wa-btn-sm" onClick={() => void decide(it, "rejected")}>{t("Avslå", "Reject")}</button>
          </div>
          <button type="button" className="wa-linklike" onClick={() => void changeSection(it)}>{t("Endre avdeling til ", "Change section to ")}{it.declared_section === "brothers" ? t("Søstre", "Sisters") : t("Brødre", "Brothers")}</button>
          </>}
        </div>
      ))}
      {error && <p className="wa-danger">{error}</p>}
      <button type="button" className="wa-btn wa-btn-outline" onClick={() => void load()}>{t("Oppdater", "Refresh")}</button>
    </div>
  );
}


type FeedbackRow = { id: string; category: string; title: string; body: string; status: string; created_at: string; sender_name: string | null };

function FeedbackForm({ api, t, onRequireLogin }: { api: Api; t: T; onRequireLogin?: () => void }) {
  const [category, setCategory] = useState("suggestion");
  const [title, setTitle] = useState(""); const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null); const [sent, setSent] = useState(false);
  const valid = title.trim().length >= 3 && title.trim().length <= 80 && body.trim().length >= 10 && body.trim().length <= 1000;
  async function submit() {
    if (!api.userId) { onRequireLogin?.(); return; }
    if (!valid || busy) return;
    setBusy(true); setError(null);
    try { await api.rpcVoid("submit_feedback", { p_category: category, p_title: title.trim(), p_body: body.trim() }); setSent(true); }
    catch (e) { setError(friendly(e, t)); }
    setBusy(false);
  }
  if (sent) return <p className="wa-gold-text" role="status">{t("Takk! Tilbakemeldingen er sendt til WASLA-teamet.", "Thank you! Your feedback has been sent to the WASLA team.")}</p>;
  return (
    <div className="wa-col wl-feedback-form">
      <h2 className="wa-h2">{t("Gi tilbakemelding", "Give feedback")}</h2>
      <p className="wa-small">{t("Del en feil du fant, eller et forslag. Tilbakemeldinger er private og går kun til teamet – ikke legg ved sensitive opplysninger eller personopplysninger om andre.", "Share a bug you found, or a suggestion. Feedback is private and goes only to the team – do not include sensitive information or personal details about others.")}</p>
      <label className="wa-label">{t("Kategori", "Category")}
        <select className="wa-input" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="bug">{t("Feil/bug", "Bug")}</option>
          <option value="suggestion">{t("Forslag til forbedring", "Suggestion for improvement")}</option>
          <option value="other">{t("Annet", "Other")}</option>
        </select>
      </label>
      <label className="wa-label">{t("Tittel (maks 80 tegn)", "Title (max 80 characters)")}<input className="wa-input" value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} /></label>
      <p className="wa-small">{title.trim().length}/80</p>
      <label className="wa-label">{t("Beskrivelse (10–1000 tegn)", "Description (10–1000 characters)")}<textarea className="wa-input" rows={5} value={body} maxLength={1000} onChange={(e) => setBody(e.target.value)} /></label>
      <p className="wa-small">{body.trim().length}/1000</p>
      {error && <p className="wa-danger" role="alert">{error}</p>}
      {!api.userId ? (
        <>
          <p className="wa-small">{t("Du må logge inn før du kan sende tilbakemelding. Det hindrer spam.", "You need to log in before you can send feedback. This prevents spam.")}</p>
          <button type="button" className="wa-btn wa-btn-primary" onClick={() => onRequireLogin?.()}>{t("Logg inn for å sende", "Log in to send")}</button>
        </>
      ) : (
        <button type="button" className="wa-btn wa-btn-primary" disabled={!valid || busy} onClick={() => void submit()}>{busy ? "…" : t("Send tilbakemelding", "Send feedback")}</button>
      )}
    </div>
  );
}

function FeedbackInbox({ api, t, lang, onBack }: { api: Api; t: T; lang: Lang; onBack: () => void }) {
  const [items, setItems] = useState<FeedbackRow[]>([]); const [loading, setLoading] = useState(true); const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => { setLoading(true); try { setItems(await api.rpc<FeedbackRow[]>("list_feedback", {})); setError(null); } catch (e) { setError(friendly(e, t)); } setLoading(false); }, [api, t]);
  useEffect(() => { void load(); }, [load]);
  const statusLabel = (st: string) => st === "in_progress" ? t("Under arbeid", "In progress") : st === "resolved" ? t("Løst", "Resolved") : t("Ny", "New");
  const catLabel = (c: string) => c === "bug" ? t("Feil/bug", "Bug") : c === "suggestion" ? t("Forslag til forbedring", "Suggestion for improvement") : t("Annet", "Other");
  async function setStatus(it: FeedbackRow, st: string) {
    try { await api.rpcVoid("set_feedback_status", { p_feedback_id: it.id, p_status: st }); await load(); } catch (e) { setError(friendly(e, t)); }
  }
  return (
    <div className="wa-col">
      <BackBar title={t("Tilbakemeldinger", "Feedback")} onBack={onBack} />
      <p className="wa-p">{t("Private tilbakemeldinger fra brukere. Dette er ikke mobberapporter – de finnes under rapportering i databasen.", "Private feedback from users. This is not bullying reports – those are handled separately.")}</p>
      {loading && <p className="wa-p">…</p>}
      {!loading && items.length === 0 && !error && <p className="wa-empty">{t("Ingen tilbakemeldinger ennå.", "No feedback yet.")}</p>}
      {items.map((it) => (
        <div key={it.id} className="wa-card wa-pad wa-stack">
          <p className="wa-strong">{it.title}</p>
          <p className="wa-small">{catLabel(it.category)} · {statusLabel(it.status)} · {fmtDay(it.created_at, lang)}{it.sender_name ? ` · ${it.sender_name}` : ""}</p>
          <p className="wa-p">{it.body}</p>
          <div className="wa-row">
            {(["new", "in_progress", "resolved"] as const).map((st) => (
              <button key={st} type="button" className={it.status === st ? "wa-chip on" : "wa-chip"} onClick={() => void setStatus(it, st)}>{statusLabel(st)}</button>
            ))}
          </div>
        </div>
      ))}
      {error && <p className="wa-danger" role="alert">{error}</p>}
      <button type="button" className="wa-btn wa-btn-outline" onClick={() => void load()}>{t("Oppdater", "Refresh")}</button>
    </div>
  );
}

function StatsScreen({ api, t, onBack }: { api: Api; t: T; onBack: () => void }) {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true); const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => { setLoading(true); try { const rows = await api.rpc<AdminStats[]>("admin_stats", {}); setStats(rows[0] ?? null); setError(null); } catch (e) { setError(friendly(e, t)); } setLoading(false); }, [api, t]);
  useEffect(() => { void load(); }, [load]);
  const cards: Array<[string, number | undefined]> = stats ? [
    [t("Registrerte totalt", "Total registered"), stats.total_registered],
    [t("Brødre", "Brothers"), stats.brothers_registered],
    [t("Søstre", "Sisters"), stats.sisters_registered],
    [t("Godkjent", "Approved"), stats.approved],
    [t("Venter på godkjenning", "Waiting for approval"), stats.waiting],
    [t("Brødre godkjent", "Brothers approved"), stats.brothers_approved],
    [t("Søstre godkjent", "Sisters approved"), stats.sisters_approved],
    [t("Aktiviteter totalt", "Total activities"), stats.activities_total],
    [t("Avtalte/godkjente aktiviteter", "Agreed/approved activities"), stats.approved_activities],
  ] : [];
  return (
    <div className="wa-col">
      <BackBar title={t("Statistikk", "Statistics")} onBack={onBack} />
      <p className="wa-p">{t("Kun antall – ingen navn eller profiler vises her.", "Counts only – no names or profiles are shown here.")}</p>
      {loading && <p className="wa-p">…</p>}
      {error && <p className="wa-danger" role="alert">{error}</p>}
      {stats && <div className="wa-stats-grid">{cards.map(([label, value]) => (
        <div key={label} className="wa-card wa-pad wa-stat-card"><span className="wa-stat-num">{value ?? 0}</span><span className="wa-small">{label}</span></div>
      ))}</div>}
      {stats && <p className="wa-small">{t("Databasen registrerer ikke om et møte faktisk ble gjennomført ennå, så tallet over viser avtalte/godkjente aktiviteter – ikke gjennomførte møter.", "The database does not yet record whether a meeting actually took place, so the figure above shows agreed/approved activities – not completed meetings.")}</p>}
      <button type="button" className="wa-btn wa-btn-outline" onClick={() => void load()}>{t("Oppdater", "Refresh")}</button>
    </div>
  );
}

const DONATE_URL: string = "https://qr.vipps.no/box/40a9f49c-1576-400c-b581-e275d2277964/pay-in";

function DonateButton({ t }: { t: T }) {
  if (DONATE_URL === "") return null;
  return (
    <a className="wa-donatepill" href={DONATE_URL} target="_blank" rel="noreferrer" aria-label={t("Støtt WASLA med en donasjon via Vipps", "Support WASLA with a donation via Vipps")}>
      <Heart size={16} className="wa-heart" />{t("Støtt", "Support")}
    </a>
  );
}

function TeamScreen({ api, t, onBack }: { api: Api; t: T; onBack: () => void }) {
  const [team, setTeam] = useState<{ first_name: string; role: string }[]>([]);
  const [staff, setStaff] = useState<{ user_id: string; first_name: string | null; email: string; role: string }[] | null>(null);
  const [email, setEmail] = useState(""); const [role, setRole] = useState("moderator"); const [error, setError] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const roleName = (r: string) => r === "owner" ? t("Eier", "Owner") : r === "head_admin" ? t("Hovedadministrator", "Head admin") : r === "admin" ? t("Administrator", "Administrator") : r === "moderator" ? t("Moderator", "Moderator") : r;
  const load = useCallback(async () => {
    try { setTeam(await api.rpc<{ first_name: string; role: string }[]>("staff_team", {})); } catch (e) { setError(friendly(e, t)); }
    try { setStaff(await api.rpc<{ user_id: string; first_name: string | null; email: string; role: string }[]>("owner_list_staff", {})); } catch { setStaff(null); }
  }, [api, t]);
  useEffect(() => { void load(); }, [load]);
  async function add() {
    setBusy(true); setError(null);
    try { await api.rpcVoid("owner_add_staff", { p_email: email.trim(), p_role: role }); setEmail(""); await load(); } catch (e) { setError(friendly(e, t)); }
    setBusy(false);
  }
  async function remove(uid: string, name: string) {
    if (!window.confirm(t(`Fjerne ${name} fra teamet?`, `Remove ${name} from the team?`))) return;
    try { await api.rpcVoid("owner_remove_staff", { uid }); await load(); } catch (e) { setError(friendly(e, t)); }
  }
  return (
    <div className="wa-col">
      <BackBar title={t("Om WASLA og teamet", "About WASLA and the team")} onBack={onBack} />
      <p className="wa-p">{t("WASLA drives av frivillige. Alle medlemmer verifiseres manuelt av menneskene under, og avgjørelsene loggføres.", "WASLA is run by volunteers. Every member is verified manually by the people below, and decisions are logged.")}</p>
      <div className="wa-card wa-pad wa-stack">
        <h2 className="wa-h2">{t("Teamet", "The team")}</h2>
        {team.map((m, i) => <div key={i} className="wa-row-between"><span className="wa-strong">{m.first_name}</span><span className="wa-chip">{roleName(m.role)}</span></div>)}
        {team.length === 0 && <p className="wa-small">–</p>}
      </div>
      {staff && (
        <div className="wa-card wa-pad wa-stack">
          <h2 className="wa-h2">{t("Administrer teamet (kun eier)", "Manage the team (owner only)")}</h2>
          <p className="wa-small">{t("Legg til en hjelper med e-posten de registrerte seg med. Personen må allerede være et godkjent medlem. Moderator kan søke medlemmer administrativt, godkjenne nye medlemmer etter manuell vurdering, dempe/oppheve demping og suspendere midlertidig. Administrator kan i tillegg avslå registreringer, rette avdeling, gjenåpne kontoer, permanent utestenge og behandle rapporter.", "Add a helper by the e-mail they registered with. They must already be an approved member. Moderators can search members administratively, approve new members after manual review, mute/unmute and temporarily suspend. Administrators can also reject registrations, fix sections, reopen accounts, permanently ban and handle reports.")}</p>
          {staff.map((m) => (
            <div key={m.user_id} className="wa-row-between">
              <span><span className="wa-strong">{m.first_name ?? "–"}</span><br /><span className="wa-small">{m.email} · {roleName(m.role)}</span></span>
              {m.role !== "owner" && <button type="button" className="wa-chipbtn" onClick={() => void remove(m.user_id, m.first_name ?? m.email)}>{t("Fjern", "Remove")}</button>}
            </div>
          ))}
          <input className="wa-input" type="email" placeholder={t("E-post til ny hjelper", "New helper's e-mail")} value={email} onChange={(e) => setEmail(e.target.value)} />
          <select className="wa-input" value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="moderator">{t("Moderator", "Moderator")}</option>
            <option value="admin">{t("Administrator", "Administrator")}</option>
          </select>
          <button type="button" className="wa-btn wa-btn-primary" disabled={busy || !email.includes("@")} onClick={() => void add()}>{busy ? "…" : t("Legg til i teamet", "Add to team")}</button>
        </div>
      )}
      {error && <p className="wa-danger">{error}</p>}
      {DONATE_URL !== "" && (
        <div className="wa-card wa-pad wa-stack">
          <h2 className="wa-h2">{t("Støtt WASLA", "Support WASLA")}</h2>
          <p className="wa-small">{t("WASLA er gratis. En donasjon hjelper oss å dekke drift og utvikling. Helt frivillig.", "WASLA is free. A donation helps cover running costs and development. Entirely voluntary.")}</p>
          <a className="wa-btn wa-btn-primary" href={DONATE_URL} target="_blank" rel="noreferrer">{t("Doner med Vipps", "Donate with Vipps")}</a>
        </div>
      )}
    </div>
  );
}

function RegionSelect({ regions, value, onChange, label }: { regions: Region[]; value: number | ""; onChange: (v: number | "") => void; label: string }) {
  return (
    <label className="wa-label">{label}
      <select className="wa-input" value={value} onChange={(e) => onChange(e.target.value === "" ? "" : Number(e.target.value))}>
        <option value="">–</option>
        {regions.map((r) => <option key={r.id} value={r.id}>{r.name}{r.county ? ` · ${r.county}` : ""}</option>)}
      </select>
    </label>
  );
}

function CreateActivity({ api, t, lang, regions, categories, onBack, onDone }: { api: Api; t: T; lang: Lang; regions: Region[]; categories: Category[]; onBack: () => void; onDone: () => Promise<void> }) {
  const [title, setTitle] = useState(""); const [category, setCategory] = useState<number | "">(""); const [region, setRegion] = useState<number | "">("");
  const [starts, setStarts] = useState(""); const [venue, setVenue] = useState(""); const [cost, setCost] = useState(""); const [desc, setDesc] = useState(""); const [practical, setPractical] = useState("");
  const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null);
  const valid = title.trim().length >= 3 && category !== "" && starts !== "" && region !== "";
  async function submit() {
    setBusy(true); setError(null);
    try { await api.rpcVoid("create_activity", { p_title: title.trim(), p_category: category, p_description: desc.trim() === "" ? null : desc, p_starts: new Date(starts).toISOString(), p_municipality: region, p_venue: venue.trim() === "" ? null : venue, p_cost: cost.trim() === "" ? null : cost, p_practical: practical.trim() === "" ? null : practical }); await onDone(); }
    catch (e) { setError(friendly(e, t)); }
    setBusy(false);
  }
  return (
    <div className="wa-col">
      <BackBar title={t("Ny aktivitet", "New activity")} onBack={onBack} />
      <label className="wa-label">{t("Tittel", "Title")}<input className="wa-input" value={title} onChange={(e) => setTitle(e.target.value)} /></label>
      <CategorySelect categories={categories} t={t} lang={lang} value={category} onChange={setCategory} />
      <label className="wa-label">{t("Dato og tid", "Date and time")}<input className="wa-input" type="datetime-local" value={starts} onChange={(e) => setStarts(e.target.value)} /></label>
      <RegionSelect regions={regions} value={region} onChange={setRegion} label={t("Kommune", "Municipality")} />
      <label className="wa-label">{t("Sted (valgfritt)", "Venue (optional)")}<input className="wa-input" value={venue} onChange={(e) => setVenue(e.target.value)} /></label>
      <label className="wa-label">{t("Pris (valgfritt)", "Cost (optional)")}<input className="wa-input" value={cost} onChange={(e) => setCost(e.target.value)} placeholder={t("Gratis", "Free")} /></label>
      <label className="wa-label">{t("Beskrivelse", "Description")}<textarea className="wa-input" rows={3} value={desc} onChange={(e) => setDesc(e.target.value)} /></label>
      <label className="wa-label">{t("Praktisk info (valgfritt)", "Practical info (optional)")}<textarea className="wa-input" rows={2} value={practical} onChange={(e) => setPractical(e.target.value)} /></label>
      {error && <p className="wa-danger">{error}</p>}
      <button type="button" className="wa-btn wa-btn-primary" disabled={!valid || busy} onClick={() => void submit()}>{busy ? "…" : t("Opprett", "Create")}</button>
    </div>
  );
}

function CreateGroup({ api, t, regions, categories, lang, onBack, onDone }: { api: Api; t: T; lang: Lang; regions: Region[]; categories: Category[]; onBack: () => void; onDone: () => Promise<void> }) {
  const [name, setName] = useState(""); const [desc, setDesc] = useState(""); const [rules, setRules] = useState(""); const [region, setRegion] = useState<number | "">(""); const [category, setCategory] = useState<number | "">("");
  const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null);
  async function submit() {
    setBusy(true); setError(null);
    try { await api.rpcVoid("create_group", { p_name: name.trim(), p_description: desc.trim() === "" ? null : desc, p_rules: rules.trim() === "" ? null : rules, p_municipality: region === "" ? null : region, p_category: category === "" ? null : category }); await onDone(); }
    catch (e) { setError(friendly(e, t)); }
    setBusy(false);
  }
  return (
    <div className="wa-col">
      <BackBar title={t("Ny gruppe", "New group")} onBack={onBack} />
      <label className="wa-label">{t("Gruppenavn", "Group name")}<input className="wa-input" value={name} onChange={(e) => setName(e.target.value)} /></label>
      <label className="wa-label">{t("Beskrivelse", "Description")}<textarea className="wa-input" rows={3} value={desc} onChange={(e) => setDesc(e.target.value)} /></label>
      <label className="wa-label">{t("Gruppens regler", "Group rules")}<textarea className="wa-input" rows={3} value={rules} onChange={(e) => setRules(e.target.value)} /></label>
      <RegionSelect regions={regions} value={region} onChange={setRegion} label={t("Kommune (valgfritt)", "Municipality (optional)")} />
      <CategorySelect categories={categories} t={t} lang={lang} value={category} onChange={setCategory} />
      {error && <p className="wa-danger">{error}</p>}
      <button type="button" className="wa-btn wa-btn-primary" disabled={name.trim().length < 3 || busy} onClick={() => void submit()}>{busy ? "…" : t("Opprett", "Create")}</button>
    </div>
  );
}

function ActivityRow({ api, t, lang, a, onOpen }: { api: Api; t: T; lang: Lang; a: ActivityCard; onOpen: () => void }) {
  return (
    <button type="button" className="wa-card wa-actrow" onClick={onOpen}>
      <span className="wa-datebox"><span>{fmtDay(a.starts_at, lang)}</span></span>
      <span className="wa-act-main">
        <span className="wa-chip">{lang === "en" ? a.category_en : a.category_no}</span>
        <span className="wa-strong">{a.title}</span>
        <span className="wa-small">{fmtDate(a.starts_at, lang)} · {a.municipality}{a.venue ? ` · ${a.venue}` : ""}</span>
        <span className="wa-small">{t(`${a.participant_count} deltakere`, `${a.participant_count} participants`)} · {statusLabel(a, t, lang)}</span>
      </span>
      <ChevronRight size={18} className="wa-secondary" />
    </button>
  );
}

function CommunityRules({ t }: { t: T }) {
  const rules = [
    [t("Vennskap, ikke dating", "Friendship, not dating"), t("WASLA er et fellesskap for muslimer i Norge fra 16 år. Ingen flørting, dating eller seksuelle henvendelser.", "WASLA is a community for Muslims in Norway aged 16 and older. No flirting, dating or sexual approaches.")],
    [t("Respekt for alle", "Respect everyone"), t("Ingen mobbing, trusler, trakassering, hatefulle ytringer eller diskriminering. Respekter andres grenser og privatliv.", "No bullying, threats, harassment, hateful speech or discrimination. Respect other people's boundaries and privacy.")],
    [t("Trygge avdelinger", "Separate sections"), t("Brødre kontakter brødre og søstre kontakter søstre. Voksne i WASLA-teamet kan kontakte voksne i begge avdelinger ved behov for moderering eller hjelp. Medlemmer kan svare teamet. Blokkering og kontaktvalg må respekteres.", "Brothers contact brothers and sisters contact sisters. Adult WASLA staff can contact adults in both sections for moderation or support. Members can reply to staff. Blocks and contact preferences must be respected.")],
    [t("Beskytt unge medlemmer", "Protect younger members"), t("16–17-åringer er adskilt fra voksne og kan bare motta direktemeldinger fra personer i samme avdeling og aldersgruppe som de deler en aktivitet eller gruppe med.", "Members aged 16–17 are separated from adults and can only receive direct messages from people in their own section and age group with a shared activity or group.")],
    [t("Vær ærlig", "Be honest"), t("Bruk riktige opplysninger og egen identitet. Alle kontoer må godkjennes manuelt. Bekreftet identitetsjuks kan føre til permanent utestengelse.", "Use accurate details and your own identity. All accounts require manual approval. Confirmed identity fraud may lead to a permanent ban.")],
    [t("Trygge møter", "Meet safely"), t("Velg offentlige møteplasser. Ikke del hjemmeadresse, fødselsnummer, ID-bilder eller andres private opplysninger. Respekter andres nei til aktiviteter og meldinger.", "Choose public meeting places. Do not share home addresses, national ID numbers, identity documents or other people's private details. Respect a no to activities or messages.")],
    [t("Rapportering og konsekvenser", "Reporting and consequences"), t("Rapporter upassende meldinger eller innhold og blokker ved behov. Brudd kan føre til demping, suspensjon eller permanent utestengelse etter vurdering.", "Report inappropriate messages or content and block when needed. Violations may lead to muting, suspension or permanent bans after review.")]
  ];
  return <div className="wa-col"><p className="wa-p">{t("Sammen bygger vi et trygt, mobbefritt fellesskap.", "Together we build a welcoming, bullying-free community.")}</p>{rules.map(([title, body]) => <div key={title} className="wa-card wa-pad wa-stack"><h2 className="wa-h2">{title}</h2><p className="wa-p">{body}</p></div>)}</div>;
}

function ProfileTab({ api, t, lang, profile, regions, onRefresh, onSignOut, openModerator, openTeam, openStaffMembers, canStaffSearch, openFeedback, canFeedbackAdmin, openStats, openRules }: { api: Api; t: T; lang: Lang; profile: Profile; regions: Region[]; onRefresh: () => Promise<void>; onSignOut: () => void; openModerator: () => void; openTeam: () => void; openStaffMembers: () => void; canStaffSearch: boolean; openFeedback: () => void; canFeedbackAdmin: boolean; openStats: () => void; openRules: () => void }) {
  const [bio, setBio] = useState(profile.bio ?? ""); const [interests, setInterests] = useState(profile.interests.join(", "));
  const [municipality, setMunicipality] = useState<number | "">(profile.municipality_id ?? ""); const [error, setError] = useState<string | null>(null); const [saved, setSaved] = useState(false);
  const [blocked, setBlocked] = useState<BlockedCard[]>([]); const [notes, setNotes] = useState<NotificationRow[]>([]); const [showNotes, setShowNotes] = useState(false);
  const [showFeedback, setShowFeedback] = useState(false);
  const regionName = regions.find((r) => r.id === profile.municipality_id)?.name ?? "–";
  const loadExtras = useCallback(async () => {
    try { setBlocked(await api.get<BlockedCard[]>("/rest/v1/blocked_cards?select=*")); } catch { /* ignore */ }
    try { setNotes(await api.get<NotificationRow[]>("/rest/v1/notifications?select=*&order=created_at.desc&limit=50")); } catch { /* ignore */ }
  }, [api]);
  useEffect(() => { void loadExtras(); }, [loadExtras]);
  async function saveProfile() {
    try { await api.patch(`/rest/v1/profiles?id=eq.${profile.id}`, { bio: bio.trim() === "" ? null : bio, interests: interests.split(",").map((s) => s.trim()).filter(Boolean), municipality_id: municipality === "" ? null : municipality }); setSaved(true); await onRefresh(); } catch (e) { setError(friendly(e, t)); }
  }
  async function setContact(v: string) { try { await api.patch(`/rest/v1/profiles?id=eq.${profile.id}`, { allow_contact: v }); await onRefresh(); } catch (e) { setError(friendly(e, t)); } }
  async function onPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]; if (!f) return;
    try { const path = await api.uploadAvatar(profile.id, f); await api.patch(`/rest/v1/profiles?id=eq.${profile.id}`, { avatar_path: path }); await onRefresh(); } catch { setError(t("Profilbildet kunne ikke lastes opp.", "The profile photo couldn't be uploaded.")); }
  }
  async function exportData() {
    try { const data = await api.rpc<unknown>("export_my_data", {}); const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }); const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = "wasla-mine-data.json"; a.click(); URL.revokeObjectURL(url); } catch (e) { setError(friendly(e, t)); }
  }
  async function del() { if (!window.confirm(t("Slette kontoen? Kontoen og alle dine data slettes permanent.", "Delete account? Your account and all data are permanently deleted."))) return; try { await api.rpcVoid("delete_my_account", {}); api.clear(); onSignOut(); } catch (e) { setError(friendly(e, t)); } }
  return (
    <div className="wa-col">
      <div className="wa-profilehead">
        <Avatar api={api} path={profile.avatar_path} name={profile.first_name} size={72} />
        <div>
          <h1 className="wa-h1-sm">{profile.first_name}, {ageOf(profile.birth_date)}</h1>
          <p className="wa-small">{profile.section === "brothers" ? t("Brødre", "Brothers") : t("Søstre", "Sisters")} · {regionName}</p>
          <label className="wa-photobtn">{t("Endre bilde", "Change photo")}<input type="file" accept="image/*" hidden onChange={(e) => void onPhoto(e)} /></label>
        </div>
      </div>
      <label className="wa-label">{t("Kort om deg", "A short bio")}<textarea className="wa-input" rows={3} value={bio} onChange={(e) => setBio(e.target.value)} /></label>
      <label className="wa-label">{t("Interesser (kommaseparert)", "Interests (comma separated)")}<input className="wa-input" value={interests} onChange={(e) => setInterests(e.target.value)} /></label>
      <RegionSelect regions={regions} value={municipality} onChange={setMunicipality} label={t("Kommune", "Municipality")} />
      {saved && <p className="wa-gold-text">{t("Lagret.", "Saved.")}</p>}
      {error && <p className="wa-danger">{error}</p>}
      <button type="button" className="wa-btn wa-btn-primary" onClick={() => void saveProfile()}>{t("Lagre profil", "Save profile")}</button>
      <h2 className="wa-h2">{t("Personvern", "Privacy")}</h2>
      <label className="wa-label">{t("Hvem kan kontakte meg", "Who can contact me")}
        <select className="wa-input" value={profile.allow_contact} onChange={(e) => void setContact(e.target.value)}>
          <option value="members">{t("Alle i avdelingen (samme aldersgruppe)", "Everyone in my section (same age group)")}</option>
          <option value="shared_activities">{t("Bare fra felles aktiviteter/grupper", "Only from shared activities/groups")}</option>
          <option value="nobody">{t("Ingen", "No one")}</option>
        </select>
      </label>
      <p className="wa-small">{t("Mindreårige (16–17 år) kan bare få meldinger fra personer de allerede deler en aktivitet eller gruppe med, uansett innstilling.", "Minors (16–17) can only receive messages from people they already share an activity or group with, regardless of this setting.")}</p>
      <div className="wa-card wa-pad wa-stack">
        <p className="wa-strong">{t("Blokkerte brukere", "Blocked users")}</p>
        {blocked.length === 0 && <p className="wa-small">{t("Ingen blokkerte brukere.", "No blocked users.")}</p>}
        {blocked.map((b) => (
          <div key={b.id} className="wa-row-between"><span>{b.first_name}</span>
            <button type="button" className="wa-chipbtn" onClick={() => void (async () => { await api.rpcVoid("unblock_user", { uid: b.id }); await loadExtras(); })()}>{t("Opphev", "Unblock")}</button></div>
        ))}
      </div>
      <div className="wa-card wa-pad wa-stack">
        <button type="button" className="wa-row-between wa-plainbtn" onClick={() => setShowNotes((v) => !v)}><span className="wa-strong">{t("Varsler", "Notifications")}</span><ChevronRight size={18} /></button>
        {showNotes && (notes.length === 0 ? <p className="wa-small">{t("Ingen varsler.", "No notifications.")}</p> : notes.map((n) => <p key={n.id} className="wa-small"><strong>{n.title}</strong>{n.body ? ` – ${n.body}` : ""}</p>))}
      </div>
      {canFeedbackAdmin && <button type="button" className="wa-btn wa-btn-emerald" onClick={openModerator}><ShieldCheck size={18} /> {t("Verifiseringskø (admin)", "Verification queue (admin)")}</button>}
      {canStaffSearch && <button type="button" className="wa-btn wa-btn-emerald" onClick={openStaffMembers}><Users size={18} /> {t("Medlemssøk (staff)", "Member search (staff)")}</button>}
      <button type="button" className="wa-btn wa-btn-outline" onClick={() => void exportData()}>{t("Last ned mine data", "Download my data")}</button>
      <button type="button" className="wa-btn wa-btn-outline" onClick={openRules}><BookOpen size={18} /> {t("Regler", "Rules")}</button>
      <button type="button" className="wa-btn wa-btn-outline" onClick={openTeam}><Users size={18} /> {t("Om WASLA og teamet", "About WASLA and the team")}</button>
      <button type="button" className="wa-btn wa-btn-outline" onClick={() => setShowFeedback((v) => !v)}><MessageSquare size={18} /> {t("Gi tilbakemelding", "Give feedback")}</button>
      {showFeedback && <FeedbackForm api={api} t={t} />}
      {canFeedbackAdmin && <button type="button" className="wa-btn wa-btn-emerald" onClick={openFeedback}><MessageSquare size={18} /> {t("Tilbakemeldinger (admin)", "Feedback (admin)")}</button>}
      {canFeedbackAdmin && <button type="button" className="wa-btn wa-btn-emerald" onClick={openStats}><TrendingUp size={18} /> {t("Statistikk", "Statistics")}</button>}
      <div className="wa-card wa-pad">
        <p className="wa-strong">{t("Om WASLA", "About WASLA")}</p>
        <p className="wa-small">{t("Fellesskapsregler, vilkår og personvern er foreløpige tekster i betaen. Hjelp og støtte: support-adressen er ikke satt opp ennå.", "Community rules, terms and privacy are preliminary texts in the beta. Help and support: the support address is not set up yet.")}</p>
      </div>
      <button type="button" className="wa-btn wa-btn-outline" onClick={onSignOut}><LogOut size={17} /> {t("Logg ut", "Log out")}</button>
      <button type="button" className="wa-linklike wa-danger" onClick={() => void del()}>{t("Slett konto", "Delete account")}</button>
      <p className="wa-credit">{t("Laget av Islam G", "Created by Islam G")}</p>
    </div>
  );
}

export function WaslaApp() {
  const apiRef = useRef<Api | null>(null);
  if (!apiRef.current) apiRef.current = new Api();
  const api = apiRef.current;
  const [lang, setLangState] = useState<Lang>(() => (typeof localStorage !== "undefined" && localStorage.getItem("wasla-lang") === "en" ? "en" : "nb"));
  const t: T = useCallback((no, en) => (lang === "en" ? en : no), [lang]);
  const setLang = (l: Lang) => { setLangState(l); if (typeof localStorage !== "undefined") localStorage.setItem("wasla-lang", l); };
  const [profile, setProfile] = useState<Profile | null>(null);
  const [regions, setRegions] = useState<Region[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [activities, setActivities] = useState<ActivityCard[]>([]);
  const [groups, setGroups] = useState<GroupCard[]>([]);
  const [chats, setChats] = useState<ChatRow[]>([]);
  const [notifications, setNotifications] = useState<NotificationRow[]>([]);
  const [isStaff, setIsStaff] = useState(false);
  const [staffRole, setStaffRole] = useState("");
  const [booted, setBooted] = useState(false);
  const [tab, setTab] = useState(0);
  const [screen, setScreen] = useState<Screen>({ type: "tabs" });
  const navRestored = useRef(false);
  // Remember the current tab/screen in this browser tab so a reload returns
  // to where the user was (e.g. Profil) instead of always starting at Hjem.
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(NAV_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as { tab?: unknown; screen?: unknown };
        if (typeof saved.tab === "number" && Number.isInteger(saved.tab) && saved.tab >= 0 && saved.tab <= 4) setTab(saved.tab);
        const scr = validScreen(saved.screen);
        if (scr && scr.type !== "createActivity" && scr.type !== "createGroup") setScreen(scr);
      }
    } catch { /* ignore */ }
    navRestored.current = true;
  }, []);
  useEffect(() => {
    if (!navRestored.current) return;
    try { sessionStorage.setItem(NAV_KEY, JSON.stringify({ tab, screen })); } catch { /* ignore */ }
  }, [tab, screen]);
  const [authMode, setAuthMode] = useState<"in" | "up">("in");
  const [welcome, setWelcome] = useState(true);
  const [whyOpen, setWhyOpen] = useState(false);
  const [guestFeedbackOpen, setGuestFeedbackOpen] = useState(false);
  const [q, setQ] = useState(""); const [catFilter, setCatFilter] = useState<number | "">(""); const [catGroup, setCatGroup] = useState(""); const [regionFilter, setRegionFilter] = useState<number | "">("");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notesOpen, setNotesOpen] = useState(false);
  const [introOpen, setIntroOpen] = useState(false);

  const loadProfile = useCallback(async (): Promise<Profile | null> => {
    if (!api.userId) { setProfile(null); return null; }
    const rows = await api.get<Profile[]>(`/rest/v1/profiles?id=eq.${api.userId}&select=*`);
    const p = rows[0] ?? null; setProfile(p); return p;
  }, [api]);

  const refreshAll = useCallback(async () => {
    const since = new Date(Date.now() - 7 * 86400000).toISOString();
    const [a, g, ch, n] = await Promise.all([
      api.get<ActivityCard[]>(`/rest/v1/activity_cards?select=*&starts_at=gte.${since}&order=starts_at.asc&limit=300`),
      api.get<GroupCard[]>("/rest/v1/group_cards?select=*&order=member_count.desc&limit=200"),
      api.get<ChatRow[]>("/rest/v1/my_chats?select=*&order=sort_at.desc"),
      api.get<NotificationRow[]>("/rest/v1/notifications?select=*&order=created_at.desc&limit=100"),
    ]);
    setActivities(a); setGroups(g); setChats(ch); setNotifications(n);
  }, [api]);

  const bootstrap = useCallback(async () => {
    try {
      if (api.userId) {
        const p = await loadProfile();
        if (p?.verification_status === "approved" && p.section) {
          await Promise.allSettled([
            api.get<Category[]>("/rest/v1/categories?select=*&active=eq.true&order=id.asc").then((rows) => setCategories(sortedCategories(rows))),
            api.get<{ role: string }[]>("/rest/v1/staff_roles?select=role").then((r) => { setIsStaff(r.length > 0 && ["owner", "head_admin", "admin", "moderator"].includes(r[0].role)); setStaffRole(r.length > 0 ? r[0].role : ""); }),
            refreshAll(),
          ]);
        }
      }
      setLoadError(null);
    } catch (e) { setLoadError(friendly(e, t)); }
    setBooted(true);
  }, [api, loadProfile, refreshAll, t]);

  useEffect(() => {
    void bootstrap();
    const timer = setTimeout(() => setBooted(true), 2500);
    return () => clearTimeout(timer);
  }, [bootstrap]);
  useEffect(() => {
    let live = true;
    void (async () => { try { const r = await api.get<Region[]>("/rest/v1/regions?select=*&active=eq.true&order=name.asc&limit=1000"); if (live) setRegions(r); } catch { /* ignore */ } })();
    return () => { live = false; };
  }, [api]);
  useEffect(() => { if (profile?.verification_status === "approved") { const iv = setInterval(() => void refreshAll().catch(() => undefined), 30000); return () => clearInterval(iv); } }, [profile?.verification_status, refreshAll]);
  function closeIntro() {
    setIntroOpen(false);
    try { localStorage.setItem("wasla-guest-intro", "1"); } catch { /* ignore */ }
  }

  async function afterAuth() { setWelcome(false); await bootstrap(); }
  function signOut() { void api.signOut(); try { sessionStorage.removeItem(NAV_KEY); } catch { /* ignore */ } setProfile(null); setIsStaff(false); setStaffRole(""); setScreen({ type: "tabs" }); setTab(0); setWelcome(true); }
  const approved = !!profile && profile.verification_status === "approved" && !!profile.section;
  const unread = notifications.filter((n) => !n.read).length;
  const me = (api.userId ?? "").toLowerCase();
  const upcoming = activities.filter((a) => new Date(a.starts_at) >= new Date(Date.now() - 86400000) && a.status !== "cancelled" && a.status !== "rejected");
  const groupIds = catGroup ? new Set(categories.filter((c) => categoryGroup(c).key === catGroup).map((c) => c.id)) : null;
  const filteredActivities = upcoming.filter((a) => (!groupIds || groupIds.has(a.category_id)) && (catFilter === "" || a.category_id === catFilter) && (regionFilter === "" || a.municipality_id === regionFilter) && (q.trim() === "" || `${a.title} ${a.municipality} ${a.description ?? ""}`.toLowerCase().includes(q.trim().toLowerCase())));
  const filteredGroups = groups.filter((g) => (!groupIds || (g.category_id !== null && groupIds.has(g.category_id))) && (catFilter === "" || g.category_id === catFilter) && (regionFilter === "" || g.municipality_id === regionFilter) && (q.trim() === "" || `${g.name} ${g.description ?? ""}`.toLowerCase().includes(q.trim().toLowerCase())));

  function openActivity(id: string) { setScreen({ type: "activity", id }); }
  function openGroup(id: string) { setScreen({ type: "group", id }); }
  function openChat(kind: "activity" | "group" | "direct", id: string, title: string) { setScreen({ type: "chat", kind, id, title }); }

  if (!booted) return <div className="wa-shell"><div className="wa-center"><Logo size={64} /><p className="wa-p">WASLA …</p></div></div>;

  if (!api.userId || !profile) {
    return (
      <div className="wa-shell">
        <header className="wa-topbar"><Logo size={36} /><span className="wa-brand">WASLA</span><span style={{ flex: 1 }} /><LangToggle lang={lang} setLang={setLang} /></header>
        <main className={welcome && api.userId === null ? "wa-main wl-main" : "wa-main wl-auth"}>
          {welcome && api.userId === null ? (
            whyOpen ? (
              <WhyPage t={t} onBack={() => setWhyOpen(false)} onRegister={() => { setWhyOpen(false); setWelcome(false); setAuthMode("up"); }} />
            ) : (
              <PublicLanding t={t} onRegister={() => { setWelcome(false); setAuthMode("up"); }} onLogin={() => { setWelcome(false); setAuthMode("in"); }} onAbout={() => setIntroOpen(true)} onWhy={() => { setGuestFeedbackOpen(false); setWhyOpen(true); }} />
            )
          ) : (
            <>
              <button type="button" className="wa-linklike wl-return" onClick={() => setWelcome(true)}><ArrowLeft size={17} /> {t("Til forsiden", "Back to home")}</button>
              <div className="wa-seg wa-seg-wide">
                <button type="button" className={authMode === "in" ? "on" : ""} onClick={() => setAuthMode("in")}>{t("Logg inn", "Log in")}</button>
                <button type="button" className={authMode === "up" ? "on" : ""} onClick={() => setAuthMode("up")}>{t("Opprett konto", "Create account")}</button>
              </div>
              {loadError && <p className="wa-danger">{loadError}</p>}
              {authMode === "in" ? <SignIn api={api} t={t} onDone={() => void afterAuth()} /> : <SignUp api={api} t={t} lang={lang} regions={regions} onDone={() => void afterAuth()} />}
            </>
          )}
        </main>
        {welcome && api.userId === null && (
          <>
            <div className="wl-support">
              <DonateButton t={t} />
              <button type="button" className="wl-feedback-btn" onClick={() => { setWhyOpen(false); setGuestFeedbackOpen((v) => !v); }}><MessageSquare size={16} /> {t("Gi tilbakemelding", "Give feedback")}</button>
            </div>
            {guestFeedbackOpen && !whyOpen && (
              <div className="wl-feedback-wrap">
                <FeedbackForm api={api} t={t} onRequireLogin={() => { setWelcome(false); setAuthMode("in"); }} />
              </div>
            )}
          </>
        )}
        {introOpen && (
          <div className="wa-introoverlay" role="dialog" aria-modal="true" aria-label={t("Hva er WASLA?", "What is WASLA?")} onClick={closeIntro}>
            <div className="wa-intropanel" onClick={(e) => e.stopPropagation()}>
              <div className="wa-row-between"><h2 className="wa-h2">{t("Hva er WASLA?", "What is WASLA?")}</h2><button type="button" className="wa-iconbtn" onClick={closeIntro} aria-label={t("Lukk", "Close")}><X size={20} /></button></div>
              <p className="wa-p">{t("WASLA er en vennskaps- og aktivitetsapp for muslimer i Norge – ikke dating. Her finner du nye venner og felles aktiviteter, fra gåturer og kafé til trening, kurs, moskébesøk og Jummah (fredagsbønn).", "WASLA is a friendship and activities app for Muslims in Norway – not dating. Find new friends and shared activities here, from walks and cafés to training, courses, mosque visits and Jumu'ah (Friday prayer).")}</p>
              <div className="wa-introrow"><span className="wa-introicon"><Users size={20} /></span><p><strong>{t("Kjønnsdelte avdelinger", "Separate sections")}</strong><br />{t("Brødre og søstre har hver sin avdeling, og 16–17 år er adskilt fra voksne.", "Brothers and sisters have separate sections, and 16–17-year-olds are kept apart from adults.")}</p></div>
              <div className="wa-introrow"><span className="wa-introicon"><ShieldCheck size={20} /></span><p><strong>{t("Manuelt verifiserte medlemmer", "Manually verified members")}</strong><br />{t("En administrator kontrollerer opplysningene før du får tilgang. Vi lagrer aldri fødselsnummer eller ID-bilder.", "An administrator checks your details before you get access. We never store national ID numbers or ID photos.")}</p></div>
              <div className="wa-introrow"><span className="wa-introicon"><Calendar size={20} /></span><p><strong>{t("Aktiviteter i kommunen din", "Activities in your municipality")}</strong><br />{t("Bli med på aktiviteter, lag grupper og chat trygt med folk i din egen avdeling.", "Join activities, create groups and chat safely with people in your own section.")}</p></div>
              <button type="button" className="wa-btn wa-btn-primary" onClick={closeIntro}>{t("Skjønner – vis meg WASLA", "Got it – show me WASLA")}</button>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (!approved) {
    return (
      <div className="wa-shell">
        <header className="wa-topbar"><Logo size={36} /><span className="wa-brand">WASLA</span><span style={{ flex: 1 }} /><DonateButton t={t} /><LangToggle lang={lang} setLang={setLang} /></header>
        <main className="wa-main">
          {loadError && <p className="wa-danger">{loadError}</p>}
          <Verification api={api} t={t} profile={profile} onRefresh={async () => { await loadProfile(); }} onSignOut={signOut} />
        </main>
      </div>
    );
  }

  const selActivity = screen.type === "activity" ? activities.find((a) => a.id === screen.id) : undefined;
  const selGroup = screen.type === "group" ? groups.find((g) => g.id === screen.id) : undefined;

  return (
    <div className="wa-shell">
      <header className="wa-topbar">
        <Logo size={36} /><span className="wa-brand">WASLA</span><span style={{ flex: 1 }} />
        <DonateButton t={t} />
        <button type="button" className="wa-iconbtn" aria-label={t("Varsler", "Notifications")} onClick={() => { setNotesOpen(true); void api.rpcVoid("mark_notifications_read", {}).then(() => refreshAll()).catch(() => undefined); }}>
          <Bell size={20} />{unread > 0 && <span className="wa-badge">{unread}</span>}
        </button>
        <LangToggle lang={lang} setLang={setLang} />
      </header>
      <main className="wa-main">
        {loadError && <p className="wa-danger">{loadError}</p>}
        {screen.type === "activity" && selActivity ? (
          <ActivityDetail api={api} t={t} lang={lang} a={selActivity} me={me} onBack={() => setScreen({ type: "tabs" })} onRefresh={refreshAll} openChat={(id, title) => openChat("activity", id, title)} openDM={(id, name) => openChat("direct", id, name)} />
        ) : screen.type === "group" && selGroup ? (
          <GroupDetail api={api} t={t} g={selGroup} me={me} onBack={() => setScreen({ type: "tabs" })} onRefresh={refreshAll} openChat={(id, title) => openChat("group", id, title)} openDM={(id, name) => openChat("direct", id, name)} />
        ) : screen.type === "chat" ? (
          <ChatScreen api={api} t={t} me={me} kind={screen.kind} id={screen.id} title={screen.title} onBack={() => setScreen({ type: "tabs" })} onChanged={() => void refreshAll()} />
        ) : screen.type === "moderator" ? (
          <ModeratorQueue api={api} t={t} lang={lang} regions={regions} canDecide={["owner", "head_admin", "admin"].includes(staffRole)} onBack={() => setScreen({ type: "tabs" })} />
        ) : screen.type === "rules" ? (
          <div className="wa-col"><BackBar title={t("Regler", "Rules")} onBack={() => setScreen({ type: "tabs" })} /><CommunityRules t={t} /></div>
        ) : screen.type === "team" ? (
          <TeamScreen api={api} t={t} onBack={() => setScreen({ type: "tabs" })} />
        ) : screen.type === "feedback" ? (
          <FeedbackInbox api={api} t={t} lang={lang} onBack={() => setScreen({ type: "tabs" })} />
        ) : screen.type === "stats" ? (
          <StatsScreen api={api} t={t} onBack={() => setScreen({ type: "tabs" })} />
        ) : screen.type === "staffMembers" ? (
          ["owner", "head_admin", "admin", "moderator"].includes(staffRole) ? (<StaffMembersScreen key={`${api.userId}:${staffRole}`} api={api} t={t} canAdmin={["owner", "head_admin", "admin"].includes(staffRole)} onBack={() => setScreen({ type: "tabs" })} />) : (<div className="wa-col"><BackBar title={t("Medlemssøk", "Member search")} onBack={() => setScreen({ type: "tabs" })} /><p className="wa-danger" role="alert">{t("Kun for WASLA-teamet.", "WASLA staff only.")}</p></div>)
        ) : screen.type === "createActivity" ? (
          <CreateActivity api={api} t={t} lang={lang} regions={regions} categories={categories} onBack={() => setScreen({ type: "tabs" })} onDone={async () => { await refreshAll(); setScreen({ type: "tabs" }); setTab(2); }} />
        ) : screen.type === "createGroup" ? (
          <CreateGroup api={api} t={t} lang={lang} regions={regions} categories={categories} onBack={() => setScreen({ type: "tabs" })} onDone={async () => { await refreshAll(); setScreen({ type: "tabs" }); setTab(1); }} />
        ) : tab === 0 ? (
          <div className="wa-col">
            <h1 className="wa-h1">{t(`Hei, ${profile.first_name}`, `Hi, ${profile.first_name}`)}</h1>
            <p className="wa-p">{profile.section === "brothers" ? t("Brødreavdelingen", "Brothers section") : t("Søstreavdelingen", "Sisters section")}{ageOf(profile.birth_date) < 18 ? ` · ${t("16–17 år", "Ages 16–17")}` : ""}</p>
            <DailyReminder t={t} lang={lang} />
            <JummahCountdown t={t} lang={lang} />
                        <h2 className="wa-h2 wa-section">{t("Kommende aktiviteter", "Upcoming activities")}</h2>
            {upcoming.length === 0 && <p className="wa-empty">{t("Ingen aktiviteter ennå. Opprett den første!", "No activities yet. Create the first one!")}</p>}
            {upcoming.slice(0, 10).map((a) => <ActivityRow key={a.id} api={api} t={t} lang={lang} a={a} onOpen={() => openActivity(a.id)} />)}
            <div className="wa-row-between wa-section"><h2 className="wa-h2">{t("Grupper", "Groups")}</h2><button type="button" className="wa-chipbtn" onClick={() => setScreen({ type: "createGroup" })}><Plus size={14} /> {t("Ny gruppe", "New group")}</button></div>
            <p className="wa-small">{t("Grupper er faste fellesskap rundt en interesse eller et sted, med egen chat og egne regler – f.eks. «Fotball Oslo øst». Du kan opprette en selv eller bli med i andre.", "Groups are ongoing communities around an interest or place, with their own chat and rules. Create one or join others.")}</p>
            {groups.filter((g) => g.is_member).length === 0 && <p className="wa-small">{t("Du er ikke medlem av noen gruppe ennå.", "You're not in any group yet.")}</p>}
            {groups.filter((g) => g.is_member).slice(0, 5).map((g) => (
              <button key={g.id} type="button" className="wa-card wa-actrow" onClick={() => openGroup(g.id)}>
                <span className="wa-avatar" aria-hidden="true"><Users size={20} /></span>
                <span className="wa-act-main"><span className="wa-strong">{g.name}</span><span className="wa-small">{t(`${g.member_count} medlemmer`, `${g.member_count} members`)}</span></span>
                <ChevronRight size={18} className="wa-secondary" />
              </button>
            ))}
            <InviteFriend t={t} />
          </div>
        ) : tab === 1 ? (
          <div className="wa-col">
            <h1 className="wa-h1">{t("Utforsk", "Explore")}</h1>
            <label className="wa-search"><Search size={18} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Søk aktiviteter og grupper", "Search activities and groups")} /></label>
            <div className="wa-chiprow">
              <button type="button" className={catGroup === "" ? "wa-chip on" : "wa-chip"} onClick={() => { setCatGroup(""); setCatFilter(""); }}>{t("Alle", "All")}</button>
              {CATEGORY_GROUPS.filter((g) => categories.some((c) => categoryGroup(c).key === g.key)).map((g) => (
                <button key={g.key} type="button" className={catGroup === g.key ? "wa-chip on" : "wa-chip"} onClick={() => { setCatGroup(g.key); setCatFilter(""); }}>{g.icon} {lang === "en" ? g.en : g.no}</button>
              ))}
            </div>
            {catGroup !== "" && (
              <div className="wa-chiprow wa-subrow">
                <button type="button" className={catFilter === "" ? "wa-chip on" : "wa-chip"} onClick={() => setCatFilter("")}>{t("Hele området", "Whole area")}</button>
                {sortedCategories(categories.filter((c) => categoryGroup(c).key === catGroup)).map((c) => (
                  <button key={c.id} type="button" className={catFilter === c.id ? "wa-chip on" : "wa-chip"} onClick={() => setCatFilter(c.id)}>{lang === "en" ? c.name_en : c.name_no}</button>
                ))}
              </div>
            )}
            <RegionSelect regions={regions} value={regionFilter} onChange={setRegionFilter} label={t("Kommune", "Municipality")} />
            <MemberSearch api={api} t={t} lang={lang} heading={t("Søk medlemmer", "Find members")} onMessage={(id, name) => openChat("direct", id, name)} />
            <h2 className="wa-h2 wa-section">{t("Aktiviteter", "Activities")}</h2>
            {filteredActivities.length === 0 && <p className="wa-empty">{t("Ingen aktiviteter funnet.", "No activities found.")}</p>}
            {filteredActivities.map((a) => <ActivityRow key={a.id} api={api} t={t} lang={lang} a={a} onOpen={() => openActivity(a.id)} />)}
            <div className="wa-row-between wa-section"><h2 className="wa-h2">{t("Grupper", "Groups")}</h2><button type="button" className="wa-chipbtn" onClick={() => setScreen({ type: "createGroup" })}><Plus size={14} /> {t("Ny gruppe", "New group")}</button></div>
            <p className="wa-small">{t("Grupper er faste fellesskap med egen chat og egne regler. Opprett en, eller bli med i en eksisterende.", "Groups are ongoing communities with their own chat and rules. Create one or join an existing one.")}</p>
            {filteredGroups.length === 0 && <p className="wa-empty">{t("Ingen grupper funnet.", "No groups found.")}</p>}
            {filteredGroups.map((g) => (
              <button key={g.id} type="button" className="wa-card wa-actrow" onClick={() => openGroup(g.id)}>
                <span className="wa-avatar" aria-hidden="true"><Users size={20} /></span>
                <span className="wa-act-main"><span className="wa-strong">{g.name}</span><span className="wa-small">{t(`${g.member_count} medlemmer`, `${g.member_count} members`)}{g.municipality ? ` · ${g.municipality}` : ""}</span></span>
                <ChevronRight size={18} className="wa-secondary" />
              </button>
            ))}
                      </div>
        ) : tab === 2 ? (
          <div className="wa-col">
            <h1 className="wa-h1">{t("Aktiviteter", "Activities")}</h1>
            <h2 className="wa-h2 wa-section">{t("Mine aktiviteter", "My activities")}</h2>
            {activities.filter((a) => a.my_status === "confirmed" || a.my_status === "requested" || a.organizer_id.toLowerCase() === me).length === 0 && <p className="wa-empty">{t("Du har ingen aktiviteter ennå.", "You have no activities yet.")}</p>}
            {activities.filter((a) => a.my_status === "confirmed" || a.my_status === "requested" || a.organizer_id.toLowerCase() === me).map((a) => <ActivityRow key={a.id} api={api} t={t} lang={lang} a={a} onOpen={() => openActivity(a.id)} />)}
            <h2 className="wa-h2 wa-section">{t("Alle kommende", "All upcoming")}</h2>
            {upcoming.map((a) => <ActivityRow key={a.id} api={api} t={t} lang={lang} a={a} onOpen={() => openActivity(a.id)} />)}
            <button type="button" className="wa-btn wa-btn-primary" onClick={() => setScreen({ type: "createActivity" })}><Plus size={18} /> {t("Ny aktivitet", "New activity")}</button>
          </div>
        ) : tab === 3 ? (
          <div className="wa-col">
            <h1 className="wa-h1">{t("Meldinger", "Messages")}</h1>
            <MemberSearch api={api} t={t} lang={lang} heading={t("Søk medlemmer", "Find members")} onMessage={(id, name) => openChat("direct", id, name)} />
            <button type="button" className="wa-btn wa-btn-outline" onClick={() => { setNotesOpen(true); void api.rpcVoid("mark_notifications_read", {}).then(() => refreshAll()).catch(() => undefined); }}><Bell size={17} /> {t("Varsler", "Notifications")}{unread > 0 ? ` (${unread})` : ""}</button>
            {chats.length === 0 && <p className="wa-empty">{t("Ingen samtaler ennå. Når du blir med i en aktivitet eller gruppe, eller skriver til en person, dukker samtalen opp her.", "No conversations yet. When you join an activity or group, or message a person, the conversation shows up here.")}</p>}
            {chats.map((c) => (
              <button key={`${c.kind}-${c.id}`} type="button" className="wa-card wa-actrow" onClick={() => openChat(c.kind === "direct" ? "direct" : c.kind === "group" ? "group" : "activity", c.id, c.name)}>
                <span className="wa-avatar" aria-hidden="true">{c.kind === "group" ? <Users size={20} /> : c.kind === "direct" ? <User size={20} /> : <Calendar size={20} />}</span>
                <span className="wa-act-main"><span className="wa-strong">{c.name}</span><span className="wa-small wa-ellipsis">{c.last_body ?? (c.kind === "group" ? t("Gruppechat", "Group chat") : c.kind === "direct" ? t("Direktemelding", "Direct message") : t("Aktivitetschat", "Activity chat"))}</span></span>
                <ChevronRight size={18} className="wa-secondary" />
              </button>
            ))}
          </div>
        ) : (
          <ProfileTab api={api} t={t} lang={lang} profile={profile} regions={regions} onRefresh={async () => { await bootstrap(); }} onSignOut={signOut} openModerator={() => setScreen({ type: "moderator" })} openTeam={() => setScreen({ type: "team" })} openStaffMembers={() => setScreen({ type: "staffMembers" })} canStaffSearch={["owner", "head_admin", "admin", "moderator"].includes(staffRole)} openFeedback={() => setScreen({ type: "feedback" })} canFeedbackAdmin={["owner", "head_admin", "admin"].includes(staffRole)} openStats={() => setScreen({ type: "stats" })} openRules={() => setScreen({ type: "rules" })} />
        )}
      </main>
      <nav className="wa-tabbar" aria-label={t("Navigasjon", "Navigation")}>
        {[
          { icon: <Home size={21} />, label: t("Hjem", "Home") },
          { icon: <Search size={21} />, label: t("Utforsk", "Explore") },
          { icon: <Calendar size={21} />, label: t("Aktiviteter", "Activities") },
          { icon: <MessageCircle size={21} />, label: t("Meldinger", "Messages") },
          { icon: <User size={21} />, label: t("Profil", "Profile") },
        ].map((tb, i) => (
          <button key={tb.label} type="button" className={tab === i && screen.type === "tabs" ? "wa-tab on" : "wa-tab"} onClick={() => { setTab(i); setScreen({ type: "tabs" }); }}>
            {tb.icon}<span>{tb.label}</span>
          </button>
        ))}
      </nav>
      {notesOpen && (
        <div className="wa-noteoverlay" role="dialog" aria-label={t("Varsler", "Notifications")}>
          <div className="wa-notepanel">
            <div className="wa-row-between"><h2 className="wa-h2">{t("Varsler", "Notifications")}</h2><button type="button" className="wa-iconbtn" onClick={() => setNotesOpen(false)} aria-label={t("Lukk", "Close")}><X size={20} /></button></div>
            {notifications.length === 0 && <p className="wa-empty">{t("Ingen varsler.", "No notifications.")}</p>}
            {notifications.map((n) => (
              <div key={n.id} className="wa-card wa-pad">
                <p className="wa-strong">{n.title}</p>
                {n.body && <p className="wa-small">{n.body}</p>}
                <p className="wa-small">{fmtDate(n.created_at, lang)}</p>
                {n.activity_id && <button type="button" className="wa-chipbtn" onClick={() => { setNotesOpen(false); openActivity(n.activity_id as string); }}>{t("Åpne aktivitet", "Open activity")}</button>}
              </div>
            ))}
            <button type="button" className="wa-btn wa-btn-outline" onClick={() => setNotesOpen(false)}>{t("Lukk", "Close")}</button>
          </div>
        </div>
      )}
    </div>
  );
}

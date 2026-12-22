
export interface Session { access_token: string; refresh_token: string; user_id: string; expires_at: number }
export interface Profile { id: string; first_name: string; birth_date: string; municipality_id: number | null; declared_section: string; verification_status: string; section: string | null; bio: string | null; interests: string[]; avatar_path: string | null; language: string; notify_messages: boolean; notify_activities: boolean; allow_contact: string }
export interface Region { id: number; name: string; county: string | null; kind: string }
export interface Category { id: number; slug: string; name_no: string; name_en: string; icon: string }
export interface ActivityCard { id: string; organizer_id: string; section: string; age_group: string; category_id: number; category_no: string; category_en: string; category_icon: string; title: string; description: string | null; starts_at: string; municipality_id: number; municipality: string; venue: string | null; cost_text: string | null; practical_info: string | null; status: string; registration_open: boolean; safety_hold: boolean; participant_count: number; request_count: number; my_status: string | null; organizer_name: string | null; organizer_age: number | null; created_at: string | null }
export interface ParticipantCard { activity_id: string; user_id: string; status: string; first_name: string; age: number; avatar_path: string | null; allow_contact: string | null }
export interface GroupCard { id: string; owner_id: string; name: string; description: string | null; rules: string | null; municipality_id: number | null; municipality: string | null; category_id: number | null; member_count: number; is_member: boolean; is_admin: boolean }
export interface GroupMemberCard { group_id: string; user_id: string; first_name: string; age: number; avatar_path: string | null; role: string; allow_contact: string | null }
export interface MessageRow { id: string; activity_id: string | null; group_id: string | null; sender_id: string; body: string; created_at: string; sender_name: string; receiver_id: string | null; other_id: string | null }
export interface ChatRow { kind: string; id: string; name: string; sort_at: string; last_body: string | null }
export interface NotificationRow { id: string; kind: string; title: string; body: string | null; activity_id: string | null; read: boolean; created_at: string }
export interface BlockedCard { id: string; first_name: string }
export interface PendingVerification { user_id: string; first_name: string; birth_date: string; municipality_id: number | null; declared_section: string; language: string; created_at: string; verification_status?: string; email: string | null }
export interface MemberSearchResult { id: string; first_name: string; age: number; municipality: string | null; section: string; can_message: boolean }
export interface StaffMemberSearchResult { user_id: string; first_name: string; section: string; verification_status: string; muted: boolean; staff_role: string | null }
export interface AdminStats { brothers_registered: number; sisters_registered: number; total_registered: number; brothers_approved: number; sisters_approved: number; approved: number; waiting: number; activities_total: number; approved_activities: number }

const BASE = (import.meta.env.VITE_SUPABASE_URL as string) ?? "";
const KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY as string) ?? "";
const LS = "wasla-session";

export class ApiError extends Error { constructor(public message: string) { super(message); } }

function loadSession(): Session | null { if (typeof localStorage === "undefined") return null; try { const r = localStorage.getItem(LS); return r ? (JSON.parse(r) as Session) : null; } catch { return null; } }
function saveSession(s: Session | null) { if (typeof localStorage === "undefined") return; if (s) localStorage.setItem(LS, JSON.stringify(s)); else localStorage.removeItem(LS); }

export class Api {
  session: Session | null = loadSession();
  get userId(): string | null { return this.session?.user_id ?? null; }
  get configured(): boolean { return BASE.length > 5 && KEY.length > 5; }

  async raw(method: string, path: string, body?: unknown, useSession = true): Promise<unknown> {
    if (!this.configured) throw new ApiError("NOT_CONFIGURED");
    if (useSession && this.session && Date.now() / 1000 > this.session.expires_at - 60) { try { await this.refresh(); } catch { /* keep trying */ } }
    const headers: Record<string, string> = { apikey: KEY, "Content-Type": "application/json" };
    if (useSession && this.session) headers.Authorization = `Bearer ${this.session.access_token}`;
    else if (!useSession) headers.Authorization = `Bearer ${KEY}`;
    const res = await fetch(`${BASE}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await res.text();
    if (!res.ok) {
      let msg = text.slice(0, 200);
      try { const j = JSON.parse(text) as Record<string, unknown>; msg = String(j.message ?? j.error_description ?? j.error ?? j.details ?? msg); if (Array.isArray(j.details)) msg = String(j.details[0] ?? msg); } catch { /* keep */ }
      throw new ApiError(msg);
    }
    return text ? JSON.parse(text) : null;
  }
  async get<T>(path: string): Promise<T> { return (await this.raw("GET", path)) as T; }
  async rpc<T>(name: string, params: Record<string, unknown> = {}): Promise<T> { return (await this.raw("POST", `/rest/v1/rpc/${name}`, params)) as T; }
  async rpcVoid(name: string, params: Record<string, unknown> = {}): Promise<void> { await this.raw("POST", `/rest/v1/rpc/${name}`, params); }
  async patch(path: string, values: Record<string, unknown>): Promise<void> { await this.raw("PATCH", path, values, true); }

  private applyAuth(data: Record<string, unknown>): Session {
    const user = data.user as Record<string, unknown> | undefined;
    const s: Session = { access_token: String(data.access_token), refresh_token: String(data.refresh_token), user_id: String(user?.id ?? ""), expires_at: Number(data.expires_at ?? Date.now() / 1000 + 3600) };
    this.session = s; saveSession(s); return s;
  }
  async refresh(): Promise<void> {
    if (!this.session) return;
    const data = await this.raw("POST", "/auth/v1/token?grant_type=refresh_token", { refresh_token: this.session.refresh_token }, false) as Record<string, unknown>;
    this.applyAuth(data);
  }
  async signIn(email: string, password: string): Promise<void> {
    const data = await this.raw("POST", "/auth/v1/token?grant_type=password", { email, password }, false) as Record<string, unknown>;
    this.applyAuth(data);
  }
  async signUp(email: string, password: string, meta: Record<string, unknown>): Promise<boolean> {
    const data = await this.raw("POST", "/auth/v1/signup", { email, password, data: meta }, false) as Record<string, unknown>;
    if (data.access_token) { this.applyAuth(data); return true; }
    return false;
  }
  async signOut(): Promise<void> { const s = this.session; this.session = null; saveSession(null); if (s) { try { await this.raw("POST", "/auth/v1/logout", { access_token: s.access_token }); } catch { /* ignore */ } } }
  clear(): void { this.session = null; saveSession(null); }

  async avatarUrl(path: string | null): Promise<string | null> {
    if (!path || !this.session) return null;
    try {
      const res = await fetch(`${BASE}/storage/v1/object/authenticated/avatars/${path}`, { headers: { apikey: KEY, Authorization: `Bearer ${this.session.access_token}` } });
      if (!res.ok) return null;
      return URL.createObjectURL(await res.blob());
    } catch { return null; }
  }
  async uploadAvatar(userId: string, file: File): Promise<string> {
    const path = `${userId}/avatar-${Date.now()}.jpg`;
    const res = await fetch(`${BASE}/storage/v1/object/avatars/${path}`, { method: "POST", headers: { apikey: KEY, Authorization: `Bearer ${this.session?.access_token ?? KEY}`, "Content-Type": file.type || "image/jpeg", "x-upsert": "true" }, body: file });
    if (!res.ok) throw new ApiError("UPLOAD_FAILED");
    return path;
  }
}

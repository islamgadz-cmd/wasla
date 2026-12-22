import SwiftUI

@MainActor @Observable final class AppState {
    enum Phase { case loading, signedOut, signedIn }
    let api = API()
    var phase: Phase = .loading
    var bootError: String?
    var profile: Profile?
    var regions: [Region] = []
    var categories: [Category] = []
    var activities: [ActivityCard] = []
    var groups: [GroupCard] = []
    var chats: [ChatRow] = []
    var notifications: [NotificationRow] = []
    var lang: String = UserDefaults.standard.string(forKey: "wasla.lang") ?? "nb" {
        didSet { Lang.current = lang; UserDefaults.standard.set(lang, forKey: "wasla.lang") }
    }

    init() {
        Lang.current = lang
        api.onSignedOut = { [weak self] in self?.resetLocal() }
    }

    var tab = 0
    var unread: Int { notifications.filter { !$0.read }.count }
    func regionName(_ id: Int?) -> String { regions.first { $0.id == id }?.name ?? "" }

    func bootstrap() async {
        bootError = nil
        if regions.isEmpty { regions = (try? await api.get("/rest/v1/regions?select=*&active=eq.true&order=name.asc&limit=1000", as: [Region].self)) ?? [] }
        guard api.session != nil else { phase = .signedOut; return }
        do {
            try await loadProfile()
            phase = .signedIn
            await refreshAll()
        } catch {
            if api.session == nil { phase = .signedOut } else { bootError = friendly(error) }
        }
    }

    func loadProfile() async throws {
        guard let uid = api.userId else { throw APIError(message: "NOT_ALLOWED") }
        let rows: [Profile] = try await api.get("/rest/v1/profiles?id=eq.\(uid)&select=*")
        guard let p = rows.first else { throw APIError(message: "Profile missing") }
        profile = p
    }

    func refreshAll() async {
        guard let p = profile, p.isApproved else { return }
        let since = iso(Date().addingTimeInterval(-86400))
        async let c: [Category]? = try? api.get("/rest/v1/categories?select=*&active=eq.true&order=id.asc")
        async let a: [ActivityCard]? = try? api.get("/rest/v1/activity_cards?select=*&starts_at=gte.\(since)&order=starts_at.asc&limit=300")
        async let g: [GroupCard]? = try? api.get("/rest/v1/group_cards?select=*&order=member_count.desc&limit=200")
        async let ch: [ChatRow]? = try? api.get("/rest/v1/my_chats?select=*&order=sort_at.desc")
        async let n: [NotificationRow]? = try? api.get("/rest/v1/notifications?select=*&order=created_at.desc&limit=100")
        let (c1, a1, g1, ch1, n1) = await (c, a, g, ch, n)
        if let c1 { categories = c1.sortedByGroup() }
        if let a1 { activities = a1 }
        if let g1 { groups = g1 }
        if let ch1 { chats = ch1 }
        if let n1 { notifications = n1 }
    }

    func signIn(email: String, password: String) async throws {
        try await api.signIn(email: email, password: password)
        try await loadProfile()
        if let l = profile?.language, UserDefaults.standard.string(forKey: "wasla.lang") == nil { lang = l }
        phase = .signedIn
        await refreshAll()
    }

    func signOut() { api.signOut(); resetLocal() }
    func resetLocal() {
        profile = nil; activities = []; groups = []; chats = []; notifications = []
        phase = .signedOut
    }
}

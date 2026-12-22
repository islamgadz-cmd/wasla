import Foundation
import Security
import UIKit

nonisolated struct APIError: LocalizedError, Sendable {
    let message: String
    var errorDescription: String? { message }
}

nonisolated enum Keychain {
    static func set(_ value: Data, for key: String) {
        let q: [String: Any] = [kSecClass as String: kSecClassGenericPassword, kSecAttrAccount as String: key]
        SecItemDelete(q as CFDictionary)
        var a = q
        a[kSecValueData as String] = value
        a[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlock
        SecItemAdd(a as CFDictionary, nil)
    }
    static func get(_ key: String) -> Data? {
        let q: [String: Any] = [kSecClass as String: kSecClassGenericPassword, kSecAttrAccount as String: key,
                                kSecReturnData as String: true, kSecMatchLimit as String: kSecMatchLimitOne]
        var out: CFTypeRef?
        return SecItemCopyMatching(q as CFDictionary, &out) == errSecSuccess ? out as? Data : nil
    }
    static func delete(_ key: String) {
        SecItemDelete([kSecClass as String: kSecClassGenericPassword, kSecAttrAccount as String: key] as CFDictionary)
    }
}

nonisolated struct Session: Codable, Sendable {
    var accessToken: String
    var refreshToken: String
    var expiresAt: Date
    var userId: String
}

nonisolated enum JSONCoding {
    static func parse(_ s: String) -> Date? {
        let f1 = ISO8601DateFormatter(); f1.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        if let d = f1.date(from: s) { return d }
        let f2 = ISO8601DateFormatter(); f2.formatOptions = [.withInternetDateTime]
        if let d = f2.date(from: s) { return d }
        let f3 = DateFormatter(); f3.dateFormat = "yyyy-MM-dd"
        f3.locale = Locale(identifier: "en_US_POSIX"); f3.timeZone = TimeZone(identifier: "UTC")
        return f3.date(from: s)
    }
    static func makeDecoder() -> JSONDecoder {
        let d = JSONDecoder()
        d.keyDecodingStrategy = .convertFromSnakeCase
        d.dateDecodingStrategy = .custom { dec in
            let s = try dec.singleValueContainer().decode(String.self)
            if let date = parse(s) { return date }
            throw DecodingError.dataCorrupted(.init(codingPath: dec.codingPath, debugDescription: s))
        }
        return d
    }
}

func iso(_ d: Date) -> String {
    let f = ISO8601DateFormatter(); f.formatOptions = [.withInternetDateTime]
    return f.string(from: d)
}

@MainActor final class API {
    private(set) var session: Session?
    private let base = Config.EXPO_PUBLIC_SUPABASE_URL
    private let anon = Config.EXPO_PUBLIC_SUPABASE_ANON_KEY
    var onSignedOut: (() -> Void)?

    init() {
        if let d = Keychain.get("wasla.session") {
            let dec = JSONDecoder(); dec.dateDecodingStrategy = .secondsSince1970
            session = try? dec.decode(Session.self, from: d)
        }
    }
    var userId: String? { session?.userId }

    private func store(_ s: Session?) {
        session = s
        if let s {
            let enc = JSONEncoder(); enc.dateEncodingStrategy = .secondsSince1970
            if let d = try? enc.encode(s) { Keychain.set(d, for: "wasla.session") }
        } else { Keychain.delete("wasla.session") }
    }

    static func message(from data: Data) -> String {
        if let o = try? JSONSerialization.jsonObject(with: data) as? [String: Any] {
            for k in ["message", "msg", "error_description", "error"] { if let s = o[k] as? String, !s.isEmpty { return s } }
        }
        return String(data: data, encoding: .utf8) ?? "Error"
    }

    func raw(_ method: String, _ path: String, body: Data? = nil, headers: [String: String] = [:], useSession: Bool = true) async throws -> Data {
        if useSession { try await refreshIfNeeded() }
        let encoded = path.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? path
        guard let url = URL(string: base + encoded) else { throw APIError(message: "Bad URL") }
        var req = URLRequest(url: url)
        req.httpMethod = method; req.httpBody = body; req.timeoutInterval = 30
        req.setValue(anon, forHTTPHeaderField: "apikey")
        req.setValue("Bearer " + (useSession ? (session?.accessToken ?? anon) : anon), forHTTPHeaderField: "Authorization")
        if body != nil && headers["Content-Type"] == nil { req.setValue("application/json", forHTTPHeaderField: "Content-Type") }
        for (k, v) in headers { req.setValue(v, forHTTPHeaderField: k) }
        let (data, resp) = try await URLSession.shared.data(for: req)
        let code = (resp as? HTTPURLResponse)?.statusCode ?? 0
        if code >= 400 { throw APIError(message: Self.message(from: data)) }
        return data
    }

    private func refreshIfNeeded() async throws {
        guard let s = session, s.expiresAt < Date().addingTimeInterval(60) else { return }
        let body = try JSONSerialization.data(withJSONObject: ["refresh_token": s.refreshToken])
        do {
            let data = try await raw("POST", "/auth/v1/token?grant_type=refresh_token", body: body, useSession: false)
            try applyAuth(data)
        } catch {
            store(nil); onSignedOut?()
            throw error
        }
    }

    @discardableResult
    private func applyAuth(_ data: Data) throws -> Bool {
        guard let o = try JSONSerialization.jsonObject(with: data) as? [String: Any],
              let at = o["access_token"] as? String, let rt = o["refresh_token"] as? String,
              let user = o["user"] as? [String: Any], let uid = user["id"] as? String else { return false }
        let exp = (o["expires_in"] as? Double) ?? 3600
        store(Session(accessToken: at, refreshToken: rt, expiresAt: Date().addingTimeInterval(exp), userId: uid.lowercased()))
        return true
    }

    func signIn(email: String, password: String) async throws {
        let body = try JSONSerialization.data(withJSONObject: ["email": email, "password": password])
        let data = try await raw("POST", "/auth/v1/token?grant_type=password", body: body, useSession: false)
        try applyAuth(data)
    }
    /// Returns true when a session was created (false: email confirmation required).
    func signUp(email: String, password: String, data meta: [String: Any]) async throws -> Bool {
        let body = try JSONSerialization.data(withJSONObject: ["email": email, "password": password, "data": meta])
        let data = try await raw("POST", "/auth/v1/signup", body: body, useSession: false)
        return try applyAuth(data)
    }
    func signOut() {
        if session != nil { Task { _ = try? await raw("POST", "/auth/v1/logout") } }
        store(nil)
    }
    func clearSession() { store(nil) }

    func get<T: Decodable>(_ path: String, as: T.Type = T.self) async throws -> T {
        let data = try await raw("GET", path)
        return try JSONCoding.makeDecoder().decode(T.self, from: data)
    }
    func rpc<T: Decodable>(_ name: String, _ params: [String: Any?] = [:], as: T.Type = T.self) async throws -> T {
        let data = try await raw("POST", "/rest/v1/rpc/\(name)", body: Self.json(params))
        return try JSONCoding.makeDecoder().decode(T.self, from: data)
    }
    func rpc(_ name: String, _ params: [String: Any?] = [:]) async throws {
        _ = try await raw("POST", "/rest/v1/rpc/\(name)", body: Self.json(params))
    }
    func rpcRaw(_ name: String) async throws -> Data { try await raw("POST", "/rest/v1/rpc/\(name)", body: Data("{}".utf8)) }
    func patch(_ path: String, _ values: [String: Any?]) async throws {
        _ = try await raw("PATCH", path, body: Self.json(values), headers: ["Prefer": "return=minimal"])
    }
    static func json(_ p: [String: Any?]) throws -> Data {
        var o: [String: Any] = [:]
        for (k, v) in p { o[k] = v ?? NSNull() }
        return try JSONSerialization.data(withJSONObject: o)
    }

    func avatarData(_ path: String) async throws -> Data {
        try await raw("GET", "/storage/v1/object/authenticated/avatars/\(path)")
    }
    func uploadAvatar(_ jpeg: Data) async throws -> String {
        guard let uid = userId else { throw APIError(message: "NOT_ALLOWED") }
        let path = "\(uid)/avatar-\(Int(Date().timeIntervalSince1970)).jpg"
        _ = try await raw("POST", "/storage/v1/object/avatars/\(path)", body: jpeg, headers: ["Content-Type": "image/jpeg", "x-upsert": "true"])
        return path
    }
    func deleteAvatar(_ path: String) async {
        _ = try? await raw("DELETE", "/storage/v1/object/avatars/\(path)")
    }
}

func friendly(_ error: Error) -> String {
    let m = (error as? APIError)?.message ?? error.localizedDescription
    let map: [(String, String, String)] = [
        ("NOT_VERIFIED", "Du må være verifisert for å gjøre dette.", "You must be verified to do this."),
        ("DATE_IN_PAST", "Tidspunktet må være frem i tid.", "The time must be in the future."),
        ("REGISTRATION_CLOSED", "Påmeldingen er stengt.", "Registration is closed."),
        ("NOT_ALLOWED", "Du har ikke tilgang til dette.", "You don't have access to this."),
        ("NOT_ORGANIZER", "Bare arrangøren kan gjøre dette.", "Only the organizer can do this."),
        ("ORGANIZER_CANNOT_LEAVE", "Arrangøren kan ikke melde seg av. Avlys aktiviteten i stedet.", "The organizer can't leave. Cancel the activity instead."),
        ("REVIEW_NOT_APPLICABLE", "Manuell godkjenning kan søkes med 2–5 bekreftede deltakere.", "Manual approval can be requested with 2–5 confirmed participants."),
        ("Invalid login credentials", "Feil e-post eller passord.", "Wrong email or password."),
        ("already registered", "Denne e-posten er allerede registrert.", "This email is already registered."),
        ("Database error saving new user", "Registreringen ble avvist. Sjekk alder (minst 16 år) og at alle samtykker er gitt.", "Registration was rejected. Check your age (16+) and that all consents are given."),
        ("pwned", "Dette passordet har lekket på nett. Velg et annet.", "This password appeared in a data leak. Choose another."),
        ("Password should be", "Passordet er for svakt (minst 8 tegn).", "Password is too weak (min 8 characters)."),
    ]
    for (k, no, en) in map where m.localizedCaseInsensitiveContains(k) { return L(no, en) }
    if (error as? URLError) != nil { return L("Ingen nettforbindelse. Prøv igjen.", "No connection. Try again.") }
    return m
}

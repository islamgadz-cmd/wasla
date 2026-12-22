import SwiftUI

nonisolated struct PendingVerification: Codable, Identifiable, Hashable, Sendable {
    var userId: UUID
    var firstName: String
    var birthDate: String
    var municipalityId: Int?
    var declaredSection: String
    var verificationStatus: String?
    var createdAt: String?
    var id: UUID { userId }
    var age: Int {
        let f = DateFormatter(); f.dateFormat = "yyyy-MM-dd"; f.locale = Locale(identifier: "en_US_POSIX")
        guard let d = f.date(from: birthDate) else { return 0 }
        return Calendar.current.dateComponents([.year], from: d, to: Date()).year ?? 0
    }
    enum CodingKeys: String, CodingKey {
        case userId = "user_id", firstName = "first_name", birthDate = "birth_date"
        case municipalityId = "municipality_id", declaredSection = "declared_section", verificationStatus = "verification_status", createdAt = "created_at"
    }
}

nonisolated struct StaffRoleRow: Codable, Sendable { var role: String }

struct ModeratorQueueView: View {
    @Environment(AppState.self) private var app
    @State private var items: [PendingVerification] = []
    @State private var loading = true
    @State private var error: String?
    @State private var decision: (PendingVerification, String)?
    @State private var note = ""

    var body: some View {
        List {
            if loading { ProgressView() }
            else if items.isEmpty { Text(L("Ingen ventende verifiseringer.", "No pending verifications.")).foregroundStyle(Brand.secondary) }
            ForEach(items) { it in
                VStack(alignment: .leading, spacing: 10) {
                    Text("\(it.firstName), \(it.age)").font(inter(17, .semibold)).foregroundStyle(Brand.text)
                    Text("\(sectionName(it.declaredSection)) · \(app.regionName(it.municipalityId))\(it.verificationStatus == "not_verified" ? " · " + L("Ikke sendt inn ennå", "Not submitted yet") : "")").font(inter(13)).foregroundStyle(Brand.secondary)
                    HStack(spacing: 10) {
                        Button(L("Godkjenn", "Approve")) { note = ""; decision = (it, "approved") }.buttonStyle(PillButtonStyle(kind: .emerald))
                        Button(L("Avslå", "Reject")) { note = ""; decision = (it, "rejected") }.buttonStyle(PillButtonStyle(kind: .outline))
                    }
                }.padding(.vertical, 6)
            }
            if let error { Text(error).foregroundStyle(Brand.danger) }
        }
        .scrollContentBackground(.hidden).background(Brand.canvas)
        .navigationTitle(L("Verifiseringskø", "Verification queue"))
        .task { await load() }
        .refreshable { await load() }
        .alert(decision?.1 == "approved" ? L("Godkjenne medlemmet?", "Approve member?") : L("Avslå medlemmet?", "Reject member?"),
               isPresented: Binding(get: { decision != nil }, set: { if !$0 { decision = nil } })) {
            TextField(L("Notat (valgfritt)", "Note (optional)"), text: $note)
            Button(L("Bekreft", "Confirm")) {
                if let d = decision { Task { await apply(d.0, d.1) } }
            }
            Button(L("Avbryt", "Cancel"), role: .cancel) {}
        } message: {
            Text(L("Bekreft at du har kontrollert opplysningene manuelt. Avgjørelsen loggføres.", "Confirm you have checked the details manually. The decision is logged."))
        }
    }
    func load() async {
        do { items = try await app.api.rpc("pending_verifications", [:], as: [PendingVerification].self); error = nil }
        catch { self.error = friendly(error) }
        loading = false
    }
    func apply(_ it: PendingVerification, _ status: String) async {
        do {
            try await app.api.rpc("admin_set_verification", ["uid": it.userId.uuidString.lowercased(), "new_status": status, "note": note.isEmpty ? nil : note])
            await load()
        } catch { self.error = friendly(error) }
    }
}

import SwiftUI
import PhotosUI

struct ProfileView: View {
    @Environment(AppState.self) private var app
    @State private var photo: PhotosPickerItem?
    @State private var editing = false; @State private var legal: LegalDoc?
    @State private var exportURL: URL?; @State private var blocked: [BlockedCard] = []
    @State private var confirmDelete = false; @State private var error: String?
    @State private var isStaff = false
    var p: Profile? { app.profile }

    func patch(_ v: [String: Any?]) {
        guard let uid = app.api.userId else { return }
        Task { do { try await app.api.patch("/rest/v1/profiles?id=eq.\(uid)", v); try await app.loadProfile() } catch { self.error = friendly(error) } }
    }
    var body: some View {
        List {
            if let p {
                Section {
                    VStack(spacing: 10) {
                        PhotosPicker(selection: $photo, matching: .images) {
                            ZStack(alignment: .bottomTrailing) {
                                AvatarView(path: p.avatarPath, name: p.firstName, size: 96)
                                Image(systemName: "camera.circle.fill").font(.title2).foregroundStyle(Brand.gold, Brand.emerald)
                            }
                        }.accessibilityLabel(L("Endre profilbilde", "Change profile photo"))
                        HStack { Text("\(p.firstName), \(p.age)").font(inter(22, .bold)).foregroundStyle(Brand.text); VerifiedBadge() }
                        Text("\(app.regionName(p.municipalityId)) · \(sectionName(p.section))").font(inter(14)).foregroundStyle(Brand.secondary)
                        if let b = p.bio, !b.isEmpty { Text(b).font(inter(14)).foregroundStyle(Brand.text).multilineTextAlignment(.center) }
                        Button(L("Rediger profil", "Edit profile")) { editing = true }.buttonStyle(PillButtonStyle(kind: .outline))
                    }.frame(maxWidth: .infinity).listRowBackground(Color.clear)
                }
                if let error { Text(error).foregroundStyle(Brand.danger) }
                Section(L("Varsler", "Notifications")) {
                    Toggle(L("Meldinger", "Messages"), isOn: Binding(get: { p.notifyMessages }, set: { patch(["notify_messages": $0]) }))
                    Toggle(L("Aktiviteter", "Activities"), isOn: Binding(get: { p.notifyActivities }, set: { patch(["notify_activities": $0]) }))
                }.tint(Brand.emerald)
                Section(L("Språk", "Language")) {
                    Picker(L("Språk", "Language"), selection: Binding(get: { app.lang }, set: { app.lang = $0; patch(["language": $0]) })) { Text("Norsk").tag("nb"); Text("English").tag("en") }.pickerStyle(.segmented)
                }
                Section(L("Personvern", "Privacy")) {
                    Picker(L("Hvem kan kontakte meg", "Who can contact me"), selection: Binding(get: { p.allowContact }, set: { patch(["allow_contact": $0]) })) {
                        Text(L("Alle i avdelingen", "Everyone in my section")).tag("members")
                        Text(L("Bare fra felles aktiviteter/grupper", "Only from shared activities/groups")).tag("shared_activities")
                        Text(L("Ingen", "No one")).tag("nobody")
                    }
                    Text(L("Mindreårige (16–17 år) kan bare få meldinger fra personer de allerede deler en aktivitet eller gruppe med, uansett innstilling.", "Minors (16–17) can only receive messages from people they already share an activity or group with, regardless of this setting.")).font(inter(12)).foregroundStyle(Brand.secondary)
                    NavigationLink(L("Blokkerte brukere", "Blocked users")) { BlockedView() }
                    Button(L("Last ned mine data", "Download my data")) { Task { await export() } }
                    if let exportURL { ShareLink(item: exportURL) { Label(L("Del eksportfil", "Share export file"), systemImage: "square.and.arrow.up") } }
                    Button(L("Slett konto", "Delete account"), role: .destructive) { confirmDelete = true }
                }
                Section(L("Om WASLA", "About WASLA")) {
                    Button(L("Fellesskapsregler", "Community rules")) { legal = .rules }
                    Button(L("Vilkår", "Terms")) { legal = .terms }
                    Button(L("Personvern", "Privacy policy")) { legal = .privacy }
                    Text(L("Hjelp og støtte: support-adressen er ikke satt opp ennå.", "Help and support: the support address is not set up yet.")).font(inter(13)).foregroundStyle(Brand.secondary)
                }
                if isStaff {
                    Section(L("Moderator", "Moderator")) {
                        NavigationLink(L("Verifiseringskø", "Verification queue")) { ModeratorQueueView() }
                    }
                }
                Section { Button(L("Logg ut", "Sign out")) { app.signOut() } }
                Section { Text(L("Laget av Islam G", "Created by Islam G")).font(inter(13)).foregroundStyle(Brand.secondary).frame(maxWidth: .infinity).listRowBackground(Color.clear) }
            }
        }
        .scrollContentBackground(.hidden).background(Brand.canvas)
        .task {
            if let r: [StaffRoleRow] = try? await app.api.get("/rest/v1/staff_roles?select=role"), let role = r.first?.role {
                isStaff = ["owner", "head_admin", "admin", "moderator"].contains(role)
            }
        }
        .navigationTitle(L("Profil", "Profile"))
        .sheet(isPresented: $editing) { EditProfileView() }
        .sheet(item: $legal) { LegalView(doc: $0) }
        .alert(L("Slette kontoen?", "Delete account?"), isPresented: $confirmDelete) {
            Button(L("Avbryt", "Cancel"), role: .cancel) {}
            Button(L("Ja, slett kontoen min", "Yes, delete my account"), role: .destructive) { Task { await deleteAccount(app) } }
        } message: { Text(L("Dette sletter profilen din, aktivitetene, gruppene og alle meldingene dine permanent. Det kan ikke angres.", "This permanently deletes your profile, activities, groups and all your messages. It cannot be undone.")) }
        .sensoryFeedback(.warning, trigger: confirmDelete) { _, new in new }
        .onChange(of: photo) { _, item in
            guard let item else { return }
            Task {
                guard let d = try? await item.loadTransferable(type: Data.self), let img = UIImage(data: d) else { return }
                let s = min(1, 800 / max(img.size.width, img.size.height))
                let size = CGSize(width: img.size.width * s, height: img.size.height * s)
                let small = UIGraphicsImageRenderer(size: size).image { _ in img.draw(in: CGRect(origin: .zero, size: size)) }
                guard let jpeg = small.jpegData(compressionQuality: 0.8) else { return }
                do {
                    let old = app.profile?.avatarPath
                    let path = try await app.api.uploadAvatar(jpeg)
                    try await app.api.patch("/rest/v1/profiles?id=eq.\(app.api.userId ?? "")", ["avatar_path": path])
                    if let old { await app.api.deleteAvatar(old) }
                    try await app.loadProfile()
                } catch { self.error = friendly(error) }
            }
        }
    }
    func export() async {
        do {
            let d = try await app.api.rpcRaw("export_my_data")
            let u = FileManager.default.temporaryDirectory.appendingPathComponent("wasla-data.json")
            try d.write(to: u); exportURL = u
        } catch { self.error = friendly(error) }
    }
}

struct EditProfileView: View {
    @Environment(AppState.self) private var app
    @Environment(\.dismiss) private var dismiss
    @State private var bio = ""; @State private var interests = ""; @State private var region: Int?; @State private var picker = false; @State private var error: String?
    var body: some View {
        NavigationStack {
            Form {
                Section(L("Om meg", "About me")) { TextField(L("Kort om deg", "A short bio"), text: $bio, axis: .vertical).lineLimit(3...6) }
                Section(L("Interesser (kommaseparert)", "Interests (comma separated)")) { TextField("", text: $interests) }
                Section { Button { picker = true } label: { HStack { Text(L("Kommune", "Municipality")).foregroundStyle(Brand.text); Spacer(); Text(app.regionName(region)).foregroundStyle(Brand.secondary) } } }
                if let error { Text(error).foregroundStyle(Brand.danger) }
            }
            .scrollContentBackground(.hidden).background(Brand.canvas)
            .navigationTitle(L("Rediger profil", "Edit profile")).navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button(L("Avbryt", "Cancel")) { dismiss() } }
                ToolbarItem(placement: .confirmationAction) { Button(L("Lagre", "Save")) {
                    Task {
                        do {
                            let list = interests.split(separator: ",").map { $0.trimmingCharacters(in: .whitespaces) }.filter { !$0.isEmpty }
                            try await app.api.patch("/rest/v1/profiles?id=eq.\(app.api.userId ?? "")", ["bio": bio, "interests": list, "municipality_id": region])
                            try await app.loadProfile(); await app.refreshAll(); dismiss()
                        } catch { self.error = friendly(error) }
                    }
                } }
            }
            .sheet(isPresented: $picker) { RegionSheet(selection: $region) }
            .onAppear { bio = app.profile?.bio ?? ""; interests = (app.profile?.interests ?? []).joined(separator: ", "); region = app.profile?.municipalityId }
        }
    }
}

struct BlockedView: View {
    @Environment(AppState.self) private var app
    @State private var rows: [BlockedCard] = []
    var body: some View {
        List {
            if rows.isEmpty { Text(L("Du har ikke blokkert noen.", "You haven't blocked anyone.")).foregroundStyle(Brand.secondary) }
            ForEach(rows) { r in
                HStack { Text(r.firstName); Spacer(); Button(L("Opphev", "Unblock")) { Task { try? await app.api.rpc("unblock_user", ["uid": r.id.uuidString]); await load(); await app.refreshAll() } } }
            }
        }
        .navigationTitle(L("Blokkerte brukere", "Blocked users"))
        .task { await load() }
    }
    func load() async { if let r: [BlockedCard] = try? await app.api.get("/rest/v1/blocked_cards?select=*") { rows = r } }
}

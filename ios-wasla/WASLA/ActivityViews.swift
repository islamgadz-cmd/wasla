import SwiftUI

struct ActivityDetailView: View {
    @Environment(AppState.self) private var app
    @Environment(\.dismiss) private var dismiss
    let card: ActivityCard
    @State private var people: [ParticipantCard] = []
    @State private var busy = false; @State private var error: String?
    @State private var reporting = false; @State private var confirmCancel = false; @State private var confirmLeave = false; @State private var leaveDone = 0

    var a: ActivityCard { app.activities.first { $0.id == card.id } ?? card }
    var isOrganizer: Bool { a.organizerId.uuidString.lowercased() == app.api.userId?.lowercased() }
    var confirmed: [ParticipantCard] { people.filter { $0.status == "confirmed" } }
    var requests: [ParticipantCard] { people.filter { $0.status == "requested" } }
    var chatOpen: Bool { a.myStatus == "confirmed" || isOrganizer }

    func run(_ f: @escaping () async throws -> Void) {
        busy = true; error = nil
        Task {
            do { try await f(); await app.refreshAll(); await load() } catch { self.error = friendly(error) }
            busy = false
        }
    }
    func load() async {
        if let p: [ParticipantCard] = try? await app.api.get("/rest/v1/participant_cards?activity_id=eq.\(card.id.uuidString.lowercased())&select=*") { people = p }
    }
    func participantTile(_ p: ParticipantCard) -> some View {
        VStack { AvatarView(path: p.avatarPath, name: p.firstName, size: 52); Text(p.firstName).font(inter(12)).foregroundStyle(Brand.text) }
            .accessibilityLabel(L("Send direktemelding til \(p.firstName)", "Send a direct message to \(p.firstName)"))
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                ZStack(alignment: .bottomLeading) {
                    LinearGradient(colors: [Brand.forest, Brand.emerald], startPoint: .topLeading, endPoint: .bottomTrailing); GeoPattern()
                    VStack(alignment: .leading, spacing: 8) {
                        Chip(text: a.category, tint: Brand.gold)
                        Text(a.title).font(inter(26, .bold)).foregroundStyle(Brand.cream)
                    }.padding(20)
                }.frame(height: 190).clipShape(RoundedRectangle(cornerRadius: 24, style: .continuous))

                VStack(alignment: .leading, spacing: 10) {
                    Label(fmtDate(a.startsAt), systemImage: "calendar")
                    Label("\(a.municipality)\(a.venue.map { " · \($0)" } ?? "")", systemImage: "mappin.and.ellipse")
                    if let c = a.costText, !c.isEmpty { Label(c, systemImage: "banknote") }
                    Label(a.organizerName.map { L("Arrangør: \($0)", "Host: \($0)") + (a.organizerAge.map { ", \($0)" } ?? "") } ?? "", systemImage: "person")
                    Label(a.statusLabel, systemImage: "checkmark.seal")
                }.font(inter(15)).foregroundStyle(Brand.text).padding(16).frame(maxWidth: .infinity, alignment: .leading).card()

                if a.safetyHold { Text(L("Denne aktiviteten er satt på hold for sikkerhetsgjennomgang.", "This activity is on hold for a safety review.")).font(inter(14)).foregroundStyle(Brand.danger) }
                if let d = a.description, !d.isEmpty { Text(d).font(inter(16)).foregroundStyle(Brand.text) }
                if let p = a.practicalInfo, !p.isEmpty {
                    VStack(alignment: .leading, spacing: 4) { Text(L("Praktisk informasjon", "Practical information")).font(inter(14, .semibold)).foregroundStyle(Brand.goldText); Text(p).font(inter(14)).foregroundStyle(Brand.text) }
                }

                SectionTitle(text: a.participantsText)
                if confirmed.isEmpty { Text(L("Ingen bekreftede deltakere ennå.", "No confirmed participants yet.")).font(inter(14)).foregroundStyle(Brand.secondary) }
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 14) {
                        ForEach(confirmed) { p in
                            Group {
                                if p.allowContact != "nobody" && p.userId.uuidString.lowercased() != (app.api.userId?.lowercased() ?? "") {
                                    NavigationLink { ChatView(activityId: nil, groupId: nil, title: p.firstName, directId: p.userId) } label: { participantTile(p) }.buttonStyle(.plain)
                                } else { participantTile(p) }
                            }
                        }
                    }
                }
                if a.participantCount < 6 && a.status == "pending_participants" {
                    Text(L("Aktiviteten godkjennes automatisk når minst 6 deltakere er bekreftet.", "The activity is approved automatically once at least 6 participants are confirmed.")).font(inter(13)).foregroundStyle(Brand.secondary)
                }

                if isOrganizer {
                    if !requests.isEmpty {
                        SectionTitle(text: L("Forespørsler", "Requests"))
                        ForEach(requests) { p in
                            HStack {
                                AvatarView(path: p.avatarPath, name: p.firstName, size: 40)
                                Text("\(p.firstName), \(p.age)").font(inter(15)).foregroundStyle(Brand.text)
                                Spacer()
                                Button(L("Avslå", "Decline")) { run { try await app.api.rpc("respond_join", ["aid": a.id.uuidString, "uid": p.userId.uuidString, "accept": false]) } }.buttonStyle(.bordered)
                                Button(L("Godta", "Accept")) { run { try await app.api.rpc("respond_join", ["aid": a.id.uuidString, "uid": p.userId.uuidString, "accept": true]) } }.buttonStyle(.borderedProminent).tint(Brand.emerald)
                            }.padding(12).card()
                        }
                    }
                    VStack(spacing: 10) {
                        Toggle(L("Påmelding åpen", "Registration open"), isOn: Binding(get: { a.registrationOpen }, set: { v in run { try await app.api.rpc("set_registration_open", ["aid": a.id.uuidString, "open": v]) } }))
                            .tint(Brand.emerald).font(inter(15))
                        if a.status == "pending_participants" && a.participantCount >= 2 && a.participantCount < 6 {
                            Button(L("Be om manuell godkjenning", "Request manual approval")) { run { try await app.api.rpc("request_admin_review", ["aid": a.id.uuidString]) } }.buttonStyle(PillButtonStyle(kind: .outline))
                        }
                        if a.isActive { Button(L("Avlys aktivitet", "Cancel activity"), role: .destructive) { confirmCancel = true }.buttonStyle(PillButtonStyle(kind: .danger)) }
                    }.padding(16).card()
                }

                if let error { Text(error).font(inter(14)).foregroundStyle(Brand.danger) }

                if !isOrganizer && a.isActive && !a.isPast {
                    switch a.myStatus {
                    case "confirmed": Button(L("Meld deg av", "Leave")) { confirmLeave = true }.buttonStyle(PillButtonStyle(kind: .outline))
                    case "requested": Button(L("Trekk forespørsel", "Withdraw request")) { confirmLeave = true }.buttonStyle(PillButtonStyle(kind: .outline))
                    default:
                        Button(L("Be om å bli med", "Request to join")) { run { try await app.api.rpc("request_join", ["aid": a.id.uuidString]) } }
                            .buttonStyle(PillButtonStyle(kind: .gold)).disabled(!a.registrationOpen || a.safetyHold || busy)
                        if !a.registrationOpen { Text(L("Påmeldingen er stengt.", "Registration is closed.")).font(inter(13)).foregroundStyle(Brand.secondary) }
                    }
                }
                Color.clear.frame(height: 16)
            }.padding(20)
        }
        .background(Brand.canvas)
        .safeAreaInset(edge: .bottom, spacing: 0) {
            if chatOpen {
                NavigationLink { ChatView(activityId: a.id, groupId: nil, title: a.title) } label: { Label(L("Åpne aktivitetschat", "Open activity chat"), systemImage: "bubble.left.and.bubble.right") }
                    .buttonStyle(PillButtonStyle(kind: .emerald))
                    .padding(.horizontal, 20).padding(.top, 10).padding(.bottom, 12)
                    .frame(maxWidth: .infinity)
                    .background(Brand.canvas)
            }
        }
        .navigationTitle(L("Aktivitet", "Activity")).navigationBarTitleDisplayMode(.inline)
        .toolbar { if !isOrganizer { ToolbarItem(placement: .primaryAction) { Button { reporting = true } label: { Image(systemName: "flag") }.accessibilityLabel(L("Rapporter", "Report")) } } }
        .sheet(isPresented: $reporting) { ReportSheet(type: "activity", targetId: a.id, userId: a.organizerId) }
        .alert(a.myStatus == "requested" ? L("Trekke forespørselen?", "Withdraw your request?") : L("Melder deg av?", "Leave this activity?"), isPresented: $confirmLeave) {
            Button(L("Avbryt", "Cancel"), role: .cancel) {}
            Button(a.myStatus == "requested" ? L("Trekk forespørsel", "Withdraw request") : L("Ja, meld meg av", "Yes, leave"), role: .destructive) { run { try await app.api.rpc("leave_activity", ["aid": a.id.uuidString]); leaveDone += 1 } }
        } message: {
            Text(a.myStatus == "requested" ? L("Forespørselen din om å bli med trekkes. Arrangøren får beskjed. Du kan sende en ny forespørsel senere.", "Your join request will be withdrawn. The host will be notified. You can request to join again later.") : L("Du melder deg av \u{00ab}\(a.title)\u{00bb} og mister plassen i aktivitetschatten. Du kan melde deg på igjen senere hvis påmeldingen fortsatt er åpen.", "You\u{2019}ll leave \u{201C}\(a.title)\u{201D} and lose access to the activity chat. You can join again later if registration is still open."))
        }
        .sensoryFeedback(.warning, trigger: confirmLeave) { _, new in new }
        .sensoryFeedback(.success, trigger: leaveDone) { _, new in new > 0 }
        .alert(L("Avlyse aktiviteten?", "Cancel the activity?"), isPresented: $confirmCancel) {
            Button(L("Avlys", "Cancel activity"), role: .destructive) { run { try await app.api.rpc("cancel_activity", ["aid": a.id.uuidString]) } }
            Button(L("Behold", "Keep"), role: .cancel) {}
        }
        .task { await load() }
    }
}

struct CreateActivityView: View {
    @Environment(AppState.self) private var app
    @Environment(\.dismiss) private var dismiss
    @State private var title = ""; @State private var category: Int?; @State private var catGroup: String?; @State private var desc = ""
    @State private var date = Date().addingTimeInterval(86400 * 3); @State private var region: Int?
    @State private var venue = ""; @State private var cost = ""; @State private var practical = ""
    @State private var picker = false; @State private var busy = false; @State private var error: String?
    var valid: Bool { title.trimmingCharacters(in: .whitespaces).count >= 3 && category != nil && region != nil }
    var body: some View {
        NavigationStack {
            Form {
                Section(L("Hva skjer?", "What's happening?")) {
                    TextField(L("Tittel", "Title"), text: $title)
                    Picker(L("Område", "Area"), selection: $catGroup) {
                        Text(L("Velg område", "Choose area")).tag(String?.none)
                        ForEach(CategoryGroup.all.filter { g in app.categories.contains { $0.group.id == g.id } }) { g in
                            Text(g.name).tag(String?.some(g.id))
                        }
                    }
                    Picker(L("Kategori", "Category"), selection: $category) {
                        Text(catGroup == nil ? L("Velg område først", "Choose an area first") : L("Velg kategori", "Choose category")).tag(Int?.none)
                        ForEach(app.categories.filter { $0.group.id == catGroup }) { Text($0.name).tag(Int?.some($0.id)) }
                    }.disabled(catGroup == nil)
                    .onChange(of: catGroup) { _, _ in category = nil }
                    TextField(L("Beskrivelse", "Description"), text: $desc, axis: .vertical).lineLimit(3...8)
                }
                Section(L("Tid og sted", "When and where")) {
                    DatePicker(L("Tidspunkt", "Date and time"), selection: $date, in: Date()...)
                    Button { picker = true } label: { HStack { Text(L("Kommune", "Municipality")).foregroundStyle(Brand.text); Spacer(); Text(region == nil ? L("Velg", "Choose") : app.regionName(region)).foregroundStyle(Brand.secondary) } }
                    TextField(L("Møtested (offentlig sted anbefales)", "Meeting place (a public place is recommended)"), text: $venue)
                }
                Section(L("Praktisk", "Practical")) {
                    TextField(L("Kostnad (f.eks. Gratis)", "Cost (e.g. Free)"), text: $cost)
                    TextField(L("Praktisk informasjon", "Practical information"), text: $practical, axis: .vertical).lineLimit(2...5)
                }
                Section { Text(L("Aktiviteten er kun synlig for din avdeling og aldersgruppe. Den godkjennes automatisk ved 6 eller flere bekreftede deltakere.", "The activity is only visible to your section and age group. It is approved automatically at 6 or more confirmed participants.")).font(inter(13)).foregroundStyle(Brand.secondary) }
                if let error { Text(error).foregroundStyle(Brand.danger) }
            }
            .scrollContentBackground(.hidden).background(Brand.canvas)
            .navigationTitle(L("Ny aktivitet", "New activity")).navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button(L("Avbryt", "Cancel")) { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button(L("Opprett", "Create")) {
                        busy = true
                        Task {
                            do {
                                try await app.api.rpc("create_activity", ["p_title": title, "p_category": category, "p_description": desc.isEmpty ? nil : desc, "p_starts": iso(date),
                                    "p_municipality": region, "p_venue": venue.isEmpty ? nil : venue, "p_cost": cost.isEmpty ? nil : cost, "p_practical": practical.isEmpty ? nil : practical])
                                await app.refreshAll(); dismiss()
                            } catch { self.error = friendly(error) }
                            busy = false
                        }
                    }.disabled(!valid || busy)
                }
            }
            .sheet(isPresented: $picker) { RegionSheet(selection: $region) }
        }
    }
}

struct GroupDetailView: View {
    @Environment(AppState.self) private var app
    let group: GroupCard
    @State private var members: [GroupMemberCard] = []
    @State private var error: String?; @State private var reporting = false; @State private var confirmLeave = false; @State private var leaveDone = 0
    var g: GroupCard { app.groups.first { $0.id == group.id } ?? group }
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Text(g.name).font(inter(26, .bold)).foregroundStyle(Brand.text)
                Text(L("\(g.memberCount) medlemmer", "\(g.memberCount) members") + (g.municipality.map { " · \($0)" } ?? "")).font(inter(14)).foregroundStyle(Brand.secondary)
                if let d = g.description, !d.isEmpty { Text(d).font(inter(16)).foregroundStyle(Brand.text) }
                if let r = g.rules, !r.isEmpty { VStack(alignment: .leading, spacing: 4) { Text(L("Gruppens regler", "Group rules")).font(inter(14, .semibold)).foregroundStyle(Brand.goldText); Text(r).font(inter(14)).foregroundStyle(Brand.text) }.padding(14).frame(maxWidth: .infinity, alignment: .leading).card() }
                if let error { Text(error).foregroundStyle(Brand.danger).font(inter(14)) }
                if g.isMember {
                    NavigationLink { ChatView(activityId: nil, groupId: g.id, title: g.name) } label: { Label(L("Åpne gruppechat", "Open group chat"), systemImage: "bubble.left.and.bubble.right") }.buttonStyle(PillButtonStyle(kind: .emerald))
                    if !g.isAdmin { Button(L("Forlat gruppen", "Leave group")) { confirmLeave = true }.buttonStyle(PillButtonStyle(kind: .outline)) }
                } else {
                    Button(L("Bli med i gruppen", "Join group")) { act("join_group") }.buttonStyle(PillButtonStyle(kind: .gold))
                }
                SectionTitle(text: L("Medlemmer", "Members"))
                if members.contains(where: { $0.userId.uuidString.lowercased() != (app.api.userId?.lowercased() ?? "") && ($0.allowContact ?? "") != "nobody" }) {
                    Text(L("Trykk på en person for å sende direktemelding.", "Tap a person to send a direct message.")).font(inter(12)).foregroundStyle(Brand.secondary)
                }
                ForEach(members) { m in
                    Group {
                        if m.allowContact != "nobody" && m.userId.uuidString.lowercased() != (app.api.userId?.lowercased() ?? "") {
                            NavigationLink { ChatView(activityId: nil, groupId: nil, title: m.firstName, directId: m.userId) } label: { memberRow(m) }.buttonStyle(.plain).contentShape(Rectangle())
                        } else { memberRow(m) }
                    }
                }
            }.padding(20)
        }
        .background(Brand.canvas)
        .navigationTitle(L("Gruppe", "Group")).navigationBarTitleDisplayMode(.inline)
        .toolbar { ToolbarItem(placement: .primaryAction) { Button { reporting = true } label: { Image(systemName: "flag") }.accessibilityLabel(L("Rapporter", "Report")) } }
        .sheet(isPresented: $reporting) { ReportSheet(type: "group", targetId: g.id) }
        .alert(L("Forlate gruppen?", "Leave this group?"), isPresented: $confirmLeave) {
            Button(L("Avbryt", "Cancel"), role: .cancel) {}
            Button(L("Ja, forlat gruppen", "Yes, leave group"), role: .destructive) { Task { do { try await app.api.rpc("leave_group", ["gid": g.id.uuidString]); await app.refreshAll(); leaveDone += 1 } catch { self.error = friendly(error) } } }
        } message: {
            Text(L("Du forlater \u{00ab}\(g.name)\u{00bb} og mister tilgangen til gruppechatten. Du kan melde deg inn igjen senere.", "You'll leave \u{201C}\(g.name)\u{201D} and lose access to the group chat. You can rejoin later."))
        }
        .sensoryFeedback(.warning, trigger: confirmLeave) { _, new in new }
        .sensoryFeedback(.success, trigger: leaveDone) { _, new in new > 0 }
        .task { await load() }
    }
    func act(_ fn: String) {
        Task {
            do { try await app.api.rpc(fn, ["gid": g.id.uuidString]); await app.refreshAll(); await load() } catch { self.error = friendly(error) }
        }
    }
    func load() async {
        if let m: [GroupMemberCard] = try? await app.api.get("/rest/v1/group_member_cards?group_id=eq.\(group.id.uuidString.lowercased())&select=*") { members = m }
    }
    func memberRow(_ m: GroupMemberCard) -> some View {
        HStack { AvatarView(path: m.avatarPath, name: m.firstName, size: 40); Text("\(m.firstName), \(m.age)").font(inter(15)).foregroundStyle(Brand.text); Spacer(); if m.role == "admin" { Chip(text: L("Admin", "Admin"), tint: Brand.gold) } }
            .padding(.vertical, 4).frame(maxWidth: .infinity, alignment: .leading).contentShape(Rectangle())
            .accessibilityLabel(L("Send direktemelding til \(m.firstName)", "Send a direct message to \(m.firstName)"))
    }
}

struct CreateGroupView: View {
    @Environment(AppState.self) private var app
    @Environment(\.dismiss) private var dismiss
    @State private var name = ""; @State private var desc = ""; @State private var rules = ""
    @State private var region: Int?; @State private var category: Int?; @State private var catGroup: String?
    @State private var picker = false; @State private var error: String?
    var body: some View {
        NavigationStack {
            Form {
                TextField(L("Gruppenavn", "Group name"), text: $name)
                TextField(L("Beskrivelse", "Description"), text: $desc, axis: .vertical).lineLimit(2...6)
                TextField(L("Gruppens regler", "Group rules"), text: $rules, axis: .vertical).lineLimit(2...6)
                Button { picker = true } label: { HStack { Text(L("Kommune (valgfritt)", "Municipality (optional)")).foregroundStyle(Brand.text); Spacer(); Text(region == nil ? "–" : app.regionName(region)).foregroundStyle(Brand.secondary) } }
                Picker(L("Område", "Area"), selection: $catGroup) {
                    Text(L("Velg område", "Choose area")).tag(String?.none)
                    ForEach(CategoryGroup.all.filter { g in app.categories.contains { $0.group.id == g.id } }) { g in Text(g.name).tag(String?.some(g.id)) }
                }
                Picker(L("Kategori", "Category"), selection: $category) {
                    Text(catGroup == nil ? L("Velg område først", "Choose an area first") : L("Velg kategori", "Choose category")).tag(Int?.none)
                    ForEach(app.categories.filter { $0.group.id == catGroup }) { Text($0.name).tag(Int?.some($0.id)) }
                }.disabled(catGroup == nil)
                .onChange(of: catGroup) { _, _ in category = nil }
                if let error { Text(error).foregroundStyle(Brand.danger) }
            }
            .scrollContentBackground(.hidden).background(Brand.canvas)
            .navigationTitle(L("Ny gruppe", "New group")).navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button(L("Avbryt", "Cancel")) { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button(L("Opprett", "Create")) {
                        Task {
                            do { try await app.api.rpc("create_group", ["p_name": name, "p_description": desc.isEmpty ? nil : desc, "p_rules": rules.isEmpty ? nil : rules, "p_municipality": region, "p_category": category]); await app.refreshAll(); dismiss() }
                            catch { self.error = friendly(error) }
                        }
                    }.disabled(name.trimmingCharacters(in: .whitespaces).count < 3)
                }
            }
            .sheet(isPresented: $picker) { RegionSheet(selection: $region) }
        }
    }
}

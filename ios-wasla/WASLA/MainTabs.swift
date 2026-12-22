import SwiftUI

struct MainTabs: View {
    @Environment(AppState.self) private var app
    var body: some View {
        @Bindable var app = app
        TabView(selection: $app.tab) {
            Tab(L("Hjem", "Home"), systemImage: "house", value: 0) { NavigationStack { HomeView() } }
            Tab(L("Utforsk", "Explore"), systemImage: "safari", value: 1) { NavigationStack { ExploreView() } }
            Tab(L("Aktiviteter", "Activities"), systemImage: "calendar", value: 2) { NavigationStack { MyActivitiesView() } }
            Tab(L("Meldinger", "Messages"), systemImage: "bubble.left.and.bubble.right", value: 3) { NavigationStack { MessagesView() } }
                .badge(app.unread)
            Tab(L("Profil", "Profile"), systemImage: "person.crop.circle", value: 4) { NavigationStack { ProfileView() } }
        }
        .tint(Brand.goldText)
        .task { await app.refreshAll() }
    }
}

struct HomeView: View {
    @Environment(AppState.self) private var app
    @State private var creating = false; @State private var showNotes = false
    var upcoming: [ActivityCard] { app.activities.filter { $0.isActive && !$0.isPast } }
    var nearby: [ActivityCard] { upcoming.filter { $0.municipalityId == app.profile?.municipalityId } }
    var popular: [ActivityCard] { upcoming.sorted { $0.participantCount > $1.participantCount }.prefix(10).map { $0 } }
    var newest: [ActivityCard] { upcoming.sorted { ($0.createdAt ?? .distantPast) > ($1.createdAt ?? .distantPast) }.prefix(10).map { $0 } }
    var mine: [ActivityCard] { upcoming.filter { $0.myStatus == "confirmed" } }
    var myGroups: [GroupCard] { app.groups.filter { $0.isMember } }
    var topInset: CGFloat { (UIApplication.shared.connectedScenes.compactMap { ($0 as? UIWindowScene)?.keyWindow?.safeAreaInsets.top }.first ?? 50) }

    func carousel(_ title: String, _ items: [ActivityCard], empty: String) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            SectionTitle(text: title).padding(.horizontal, 20)
            if items.isEmpty { Text(empty).font(inter(14)).foregroundStyle(Brand.secondary).padding(.horizontal, 20) }
            else {
                ScrollView(.horizontal, showsIndicators: false) {
                    LazyHStack(spacing: 14) {
                        ForEach(items) { a in NavigationLink { ActivityDetailView(card: a) } label: { ActivityRow(a: a) }.buttonStyle(.plain) }
                    }.padding(.horizontal, 20)
                }
            }
        }
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 28) {
                ZStack(alignment: .topLeading) {
                    Brand.emerald; GeoPattern()
                    VStack(alignment: .leading, spacing: 14) {
                        HStack(alignment: .top) {
                            VStack(alignment: .leading, spacing: 4) {
                                Text(L("Assalamu alaikum, \(app.profile?.firstName ?? "")!", "Assalamu alaikum, \(app.profile?.firstName ?? "")!")).font(inter(26, .bold)).foregroundStyle(Brand.cream)
                                Label("\(app.regionName(app.profile?.municipalityId)) · \(sectionName(app.profile?.section))", systemImage: "mappin.and.ellipse")
                                    .font(inter(14)).foregroundStyle(Brand.gold)
                            }
                            Spacer()
                            Button { showNotes = true } label: {
                                Image(systemName: app.unread > 0 ? "bell.badge.fill" : "bell").font(.title3).foregroundStyle(Brand.gold).frame(width: 44, height: 44)
                            }.accessibilityLabel(L("Varsler", "Notifications"))
                        }
                        Button { creating = true } label: { Label(L("Opprett aktivitet", "Create activity"), systemImage: "plus") }
                            .buttonStyle(PillButtonStyle(kind: .gold))
                    }.padding(20).padding(.top, topInset)
                }
                .clipShape(UnevenRoundedRectangle(bottomLeadingRadius: 28, bottomTrailingRadius: 28))
                carousel(L("Aktiviteter i nærheten", "Activities nearby"), nearby, empty: L("Ingen aktiviteter i kommunen din ennå. Opprett den første!", "No activities in your municipality yet. Create the first!"))
                carousel(L("Populære aktiviteter", "Popular activities"), popular, empty: L("Ingenting ennå.", "Nothing yet."))
                carousel(L("Nye aktiviteter", "New activities"), newest, empty: L("Ingenting ennå.", "Nothing yet."))
                carousel(L("Kommende møter", "Upcoming meetups"), mine, empty: L("Du har ingen kommende møter.", "You have no upcoming meetups."))
                VStack(alignment: .leading, spacing: 12) {
                    SectionTitle(text: L("Mine grupper", "My groups")).padding(.horizontal, 20)
                    if myGroups.isEmpty { Text(L("Du er ikke med i noen grupper ennå. Finn en under Utforsk.", "You haven't joined any groups yet. Find one under Explore.")).font(inter(14)).foregroundStyle(Brand.secondary).padding(.horizontal, 20) }
                    ForEach(myGroups) { g in
                        NavigationLink { GroupDetailView(group: g) } label: { GroupRow(g: g) }.buttonStyle(.plain).padding(.horizontal, 20)
                    }
                }
            }.padding(.bottom, 30)
        }
        .ignoresSafeArea(edges: .top)
        .background(Brand.canvas)
        .toolbar(.hidden, for: .navigationBar)
        .refreshable { await app.refreshAll() }
        .sheet(isPresented: $creating) { CreateActivityView() }
        .sheet(isPresented: $showNotes) { NavigationStack { NotificationsView() } }
    }
}

struct GroupRow: View {
    let g: GroupCard
    var body: some View {
        HStack(spacing: 14) {
            ZStack { Circle().fill(Brand.forest); Image(systemName: "person.3.fill").foregroundStyle(Brand.gold) }.frame(width: 48, height: 48)
            VStack(alignment: .leading, spacing: 3) {
                Text(g.name).font(inter(16, .semibold)).foregroundStyle(Brand.text).multilineTextAlignment(.leading)
                Text(L("\(g.memberCount) medlemmer", "\(g.memberCount) members") + (g.municipality.map { " · \($0)" } ?? "")).font(inter(13)).foregroundStyle(Brand.secondary)
            }
            Spacer(); Image(systemName: "chevron.right").font(.footnote).foregroundStyle(Brand.secondary)
        }.padding(14).card()
    }
}

struct ExploreView: View {
    @Environment(AppState.self) private var app
    @State private var q = ""; @State private var mode = 0
    @State private var category: Int?; @State private var catGroup: String?; @State private var region: Int?; @State private var regionPicker = false
    @State private var creatingGroup = false
    var groupCategoryIds: Set<Int>? { catGroup.map { g in Set(app.categories.filter { $0.group.id == g }.map { $0.id }) } }
    var activities: [ActivityCard] {
        app.activities.filter { $0.isActive && !$0.isPast
            && (groupCategoryIds == nil || groupCategoryIds!.contains($0.categoryId))
            && (category == nil || $0.categoryId == category) && (region == nil || $0.municipalityId == region)
            && (q.isEmpty || $0.title.localizedCaseInsensitiveContains(q) || $0.category.localizedCaseInsensitiveContains(q) || $0.municipality.localizedCaseInsensitiveContains(q)) }
    }
    var groups: [GroupCard] {
        app.groups.filter { (groupCategoryIds == nil || ( $0.categoryId.map { groupCategoryIds!.contains($0) } ?? false )) && (region == nil || $0.municipalityId == region) && (category == nil || $0.categoryId == category)
            && (q.isEmpty || $0.name.localizedCaseInsensitiveContains(q) || ($0.description ?? "").localizedCaseInsensitiveContains(q)) }
    }
    var body: some View {
        ScrollView {
            VStack(spacing: 18) {
                HStack(spacing: 8) {
                    Image(systemName: "magnifyingglass").foregroundStyle(Brand.secondary)
                    TextField(L("Søk aktiviteter og grupper", "Search activities and groups"), text: $q).submitLabel(.search)
                    if !q.isEmpty { Button { q = "" } label: { Image(systemName: "xmark.circle.fill").foregroundStyle(Brand.secondary) }.accessibilityLabel(L("Tøm søk", "Clear search")) }
                }.padding(12).background(Brand.surface, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                Picker("", selection: $mode) { Text(L("Aktiviteter", "Activities")).tag(0); Text(L("Grupper", "Groups")).tag(1) }.pickerStyle(.segmented)
                HStack {
                    Button { regionPicker = true } label: {
                        Label(region == nil ? L("Hele Norge", "All of Norway") : app.regionName(region), systemImage: "mappin.and.ellipse").font(inter(14, .semibold))
                            .padding(.horizontal, 14).padding(.vertical, 9).background(Brand.surface, in: Capsule()).foregroundStyle(Brand.text)
                    }
                    if region != nil { Button { region = nil } label: { Image(systemName: "xmark.circle.fill") }.foregroundStyle(Brand.secondary).accessibilityLabel(L("Fjern filter", "Clear filter")) }
                    Spacer()
                    if mode == 1 { Button { creatingGroup = true } label: { Label(L("Ny gruppe", "New group"), systemImage: "plus").font(inter(14, .semibold)) }.foregroundStyle(Brand.goldText) }
                }
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack {
                        Button { catGroup = nil; category = nil } label: {
                            Text(L("Alle", "All")).font(inter(13, .semibold)).padding(.horizontal, 12).padding(.vertical, 8)
                                .background(catGroup == nil ? Brand.gold : Brand.surface, in: Capsule())
                                .foregroundStyle(catGroup == nil ? Brand.emerald : Brand.text)
                        }
                        ForEach(CategoryGroup.all.filter { g in app.categories.contains { $0.group.id == g.id } }) { g in
                            Button { catGroup = g.id; category = nil } label: {
                                Label(g.name, systemImage: g.icon).font(inter(13, .semibold)).padding(.horizontal, 12).padding(.vertical, 8)
                                    .background(catGroup == g.id ? Brand.gold : Brand.surface, in: Capsule())
                                    .foregroundStyle(catGroup == g.id ? Brand.emerald : Brand.text)
                            }
                        }
                    }
                }
                if let catGroup {
                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack {
                            Button { category = nil } label: {
                                Text(L("Hele området", "Whole area")).font(inter(13, .semibold)).padding(.horizontal, 12).padding(.vertical, 8)
                                    .background(category == nil ? Brand.emerald : Brand.surface, in: Capsule())
                                    .foregroundStyle(category == nil ? Brand.surface : Brand.text)
                            }
                            ForEach(app.categories.filter { $0.group.id == catGroup }) { c in
                                Button { category = category == c.id ? nil : c.id } label: {
                                    Label(c.name, systemImage: c.icon).font(inter(13, .semibold)).padding(.horizontal, 12).padding(.vertical, 8)
                                        .background(category == c.id ? Brand.gold : Brand.surface, in: Capsule())
                                        .foregroundStyle(category == c.id ? Brand.emerald : Brand.text)
                                }
                            }
                        }
                    }
                }
                if mode == 0 {
                    if activities.isEmpty { EmptyState(icon: "calendar.badge.exclamationmark", title: L("Ingen aktiviteter funnet", "No activities found"), message: L("Prøv et annet filter, eller opprett en selv.", "Try another filter, or create one yourself.")) }
                    ForEach(activities) { a in NavigationLink { ActivityDetailView(card: a) } label: { ActivityRow(a: a, wide: true) }.buttonStyle(.plain) }
                } else {
                    Text(L("Grupper er faste fellesskap med egen chat og egne regler. Opprett en, eller bli med i en eksisterende.", "Groups are ongoing communities with their own chat and rules. Create one or join an existing one.")).font(inter(13)).foregroundStyle(Brand.secondary).frame(maxWidth: .infinity, alignment: .leading)
                    Button { creatingGroup = true } label: { Label(L("Ny gruppe", "New group"), systemImage: "plus").font(inter(15, .bold)).frame(maxWidth: .infinity).padding(.vertical, 12).background(Brand.emerald, in: Capsule()).foregroundStyle(Brand.cream) }
                    if groups.isEmpty { EmptyState(icon: "person.3", title: L("Ingen grupper funnet", "No groups found")) }
                    ForEach(groups) { g in NavigationLink { GroupDetailView(group: g) } label: { GroupRow(g: g) }.buttonStyle(.plain) }
                }
            }.padding(20)
        }
        .background(Brand.canvas)
        .navigationTitle(L("Utforsk", "Explore"))
        .refreshable { await app.refreshAll() }
        .sheet(isPresented: $regionPicker) { RegionSheet(selection: $region) }
        .sheet(isPresented: $creatingGroup, onDismiss: { region = nil; category = nil; catGroup = nil; q = "" }) { CreateGroupView() }
    }
}

struct MyActivitiesView: View {
    @Environment(AppState.self) private var app
    @State private var filter = 0; @State private var creating = false
    var mine: [ActivityCard] { app.activities.filter { $0.myStatus != nil && $0.myStatus != "withdrawn" && $0.myStatus != "declined" } }
    var items: [ActivityCard] {
        switch filter {
        case 1: mine.filter { $0.organizerId.uuidString.lowercased() == app.api.userId }
        case 2: mine.filter { $0.myStatus == "requested" }
        default: mine.filter { $0.myStatus == "confirmed" }
        }
    }
    var pendingForMe: [ActivityCard] { mine.filter { $0.organizerId.uuidString.lowercased() == app.api.userId && $0.requestCount > 0 } }
    var body: some View {
        ScrollView {
            VStack(spacing: 14) {
                Picker("", selection: $filter) {
                    Text(L("Påmeldt", "Joined")).tag(0); Text(L("Arrangerer", "Hosting")).tag(1); Text(L("Forespørsler", "Requests")).tag(2)
                }.pickerStyle(.segmented)
                if !pendingForMe.isEmpty {
                    VStack(alignment: .leading, spacing: 6) {
                        Label(L("Deltakerforespørsler venter", "Participant requests waiting"), systemImage: "person.badge.clock").font(inter(14, .semibold)).foregroundStyle(Brand.goldText)
                        ForEach(pendingForMe) { a in Text("\(a.title) · \(a.requestCount)").font(inter(13)).foregroundStyle(Brand.secondary) }
                    }.padding(14).frame(maxWidth: .infinity, alignment: .leading).card()
                }
                if items.isEmpty { EmptyState(icon: "calendar", title: L("Ingenting her ennå", "Nothing here yet"), message: L("Finn en aktivitet under Utforsk, eller opprett din egen.", "Find an activity under Explore, or create your own.")) }
                ForEach(items) { a in NavigationLink { ActivityDetailView(card: a) } label: { ActivityRow(a: a, wide: true) }.buttonStyle(.plain) }
            }.padding(20)
        }
        .background(Brand.canvas)
        .navigationTitle(L("Aktiviteter", "Activities"))
        .toolbar { ToolbarItem(placement: .primaryAction) { Button { creating = true } label: { Image(systemName: "plus") }.accessibilityLabel(L("Opprett aktivitet", "Create activity")) } }
        .refreshable { await app.refreshAll() }
        .sheet(isPresented: $creating) { CreateActivityView() }
    }
}

struct NotificationsView: View {
    @Environment(AppState.self) private var app
    @Environment(\.dismiss) private var dismiss
    var body: some View {
        List {
            if app.notifications.isEmpty { EmptyState(icon: "bell", title: L("Ingen varsler", "No notifications")).listRowBackground(Color.clear) }
            ForEach(app.notifications) { n in
                VStack(alignment: .leading, spacing: 3) {
                    HStack { if !n.read { Circle().fill(Brand.gold).frame(width: 8, height: 8) }; Text(n.title).font(inter(15, .semibold)).foregroundStyle(Brand.text) }
                    if let b = n.body { Text(b).font(inter(13)).foregroundStyle(Brand.secondary) }
                    Text(fmtDate(n.createdAt)).font(inter(11)).foregroundStyle(Brand.secondary)
                }
            }
        }
        .scrollContentBackground(.hidden).background(Brand.canvas)
        .navigationTitle(L("Varsler", "Notifications")).navigationBarTitleDisplayMode(.inline)
        .toolbar { ToolbarItem(placement: .confirmationAction) { Button(L("Ferdig", "Done")) { dismiss() } } }
        .task {
            try? await app.api.rpc("mark_notifications_read")
            try? await Task.sleep(for: .seconds(1.5))
            for i in app.notifications.indices { app.notifications[i].read = true }
        }
    }
}

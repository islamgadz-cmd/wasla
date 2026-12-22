import SwiftUI

struct ChatView: View {
    @Environment(AppState.self) private var app
    let activityId: UUID?; let groupId: UUID?; let title: String; var directId: UUID? = nil
    @State private var rows: [MessageRow] = []
    @State private var text = ""; @State private var error: String?
    @State private var reportTarget: MessageRow?
    var filter: String {
        if let directId { return "other_id=eq.\(directId.uuidString.lowercased())" }
        return activityId != nil ? "activity_id=eq.\(activityId!.uuidString.lowercased())" : "group_id=eq.\(groupId!.uuidString.lowercased())"
    }
    var me: String { app.api.userId?.lowercased() ?? "" }

    var body: some View {
        VStack(spacing: 0) {
            ScrollViewReader { proxy in
                ScrollView {
                    LazyVStack(spacing: 8) {
                        if rows.isEmpty { EmptyState(icon: "bubble.left", title: L("Ingen meldinger ennå", "No messages yet"), message: L("Vær høflig og respektfull. Ingen privat kontaktinfo før dere kjenner hverandre.", "Be polite and respectful. Don't share private contact info too early.")) }
                        ForEach(rows) { m in
                            let mine = m.senderId.uuidString.lowercased() == me
                            VStack(alignment: mine ? .trailing : .leading, spacing: 2) {
                                if !mine { Text(m.senderName).font(inter(11, .semibold)).foregroundStyle(Brand.secondary) }
                                Text(m.body).font(inter(15)).foregroundStyle(mine ? Brand.emerald : Brand.text).padding(.horizontal, 14).padding(.vertical, 9)
                                    .background(mine ? Brand.gold : Brand.surface, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
                                    .contextMenu { if !mine { Button(L("Rapporter melding", "Report message"), systemImage: "flag") { reportTarget = m } } }
                            }.frame(maxWidth: .infinity, alignment: mine ? .trailing : .leading).id(m.id)
                        }
                    }.padding(16)
                }
                .onChange(of: rows.count) { if let l = rows.last { withAnimation { proxy.scrollTo(l.id, anchor: .bottom) } } }
            }
            if let error { Text(error).font(inter(12)).foregroundStyle(Brand.danger).padding(.horizontal) }
            HStack(spacing: 10) {
                TextField(L("Skriv en melding", "Write a message"), text: $text, axis: .vertical).lineLimit(1...4).field()
                Button { send() } label: { Image(systemName: "arrow.up.circle.fill").font(.system(size: 34)).foregroundStyle(Brand.goldText) }
                    .disabled(text.trimmingCharacters(in: .whitespaces).isEmpty).accessibilityLabel(L("Send", "Send"))
            }.padding(12).background(Brand.canvas)
        }
        .background(Brand.canvas)
        .navigationTitle(title).navigationBarTitleDisplayMode(.inline)
        .sheet(item: $reportTarget) { m in ReportSheet(type: "message", targetId: m.id, userId: m.senderId) }
        .task {
            while !Task.isCancelled { await load(); try? await Task.sleep(for: .seconds(4)) }
        }
    }
    func load() async {
        if let r: [MessageRow] = try? await app.api.get("/rest/v1/message_rows?\(filter)&select=*&order=created_at.asc&limit=300") { if r != rows { rows = r } }
    }
    func send() {
        let t = text.trimmingCharacters(in: .whitespacesAndNewlines); guard !t.isEmpty else { return }
        Task {
            do {
                if let directId { try await app.api.rpc("send_direct_message", ["other": directId.uuidString, "p_body": t]) }
                else { try await app.api.rpc("send_message", ["aid": activityId?.uuidString, "gid": groupId?.uuidString, "p_body": t]) }
                text = ""; error = nil; await load()
            } catch { self.error = directId != nil ? L("Denne personen godtar ikke meldinger fra deg (privatinnstillinger eller blokkering), eller dere er ikke i samme avdeling/aldersgruppe.", "This person doesn't accept messages from you (privacy settings or a block), or you're not in the same section/age group.") : friendly(error) }
        }
    }
}

struct MessagesView: View {
    @Environment(AppState.self) private var app
    @State private var showNotes = false
    var body: some View {
        List {
            if app.chats.isEmpty { EmptyState(icon: "bubble.left.and.bubble.right", title: L("Ingen samtaler ennå", "No conversations yet"), message: L("Når du blir med i en aktivitet eller gruppe, eller skriver til en person, dukker samtalen opp her.", "When you join an activity or group, or message a person, the conversation shows up here.")).listRowBackground(Color.clear) }
            ForEach(app.chats) { c in
                NavigationLink {
                    ChatView(activityId: c.kind == "activity" ? c.id : nil, groupId: c.kind == "group" ? c.id : nil, title: c.name, directId: c.kind == "direct" ? c.id : nil)
                } label: {
                    HStack(spacing: 12) {
                        ZStack { Circle().fill(Brand.forest); Image(systemName: c.kind == "group" ? "person.3.fill" : c.kind == "direct" ? "person.crop.circle" : "calendar").foregroundStyle(Brand.gold) }.frame(width: 42, height: 42)
                        VStack(alignment: .leading) { Text(c.name).font(inter(16, .semibold)).foregroundStyle(Brand.text); Text(c.lastBody ?? (c.kind == "group" ? L("Gruppechat", "Group chat") : c.kind == "direct" ? L("Direktemelding", "Direct message") : L("Aktivitetschat", "Activity chat"))).font(inter(12)).foregroundStyle(Brand.secondary).lineLimit(1) }
                    }
                }
            }
        }
        .scrollContentBackground(.hidden).background(Brand.canvas)
        .navigationTitle(L("Meldinger", "Messages"))
        .toolbar { ToolbarItem(placement: .primaryAction) { Button { showNotes = true } label: { Image(systemName: app.unread > 0 ? "bell.badge.fill" : "bell") }.accessibilityLabel(L("Varsler", "Notifications")) } }
        .sheet(isPresented: $showNotes) { NavigationStack { NotificationsView() } }
        .refreshable { await app.refreshAll() }
    }
}

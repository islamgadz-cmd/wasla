import SwiftUI
import UIKit

struct AvatarView: View {
    @Environment(AppState.self) private var app
    let path: String?; let name: String; var size: CGFloat = 44
    @State private var image: UIImage?
    static let cache = NSCache<NSString, UIImage>()
    var body: some View {
        ZStack {
            Circle().fill(Brand.forest)
            if let image { Image(uiImage: image).resizable().scaledToFill() }
            else { Text(String(name.prefix(1)).uppercased()).font(inter(size * 0.4, .semibold)).foregroundStyle(Brand.gold) }
        }
        .frame(width: size, height: size).clipShape(Circle())
        .overlay(Circle().strokeBorder(Brand.gold.opacity(0.6), lineWidth: 1))
        .accessibilityHidden(true)
        .task(id: path) {
            guard let path else { image = nil; return }
            if let c = Self.cache.object(forKey: path as NSString) { image = c; return }
            if let d = try? await app.api.avatarData(path), let img = UIImage(data: d) { Self.cache.setObject(img, forKey: path as NSString); image = img }
        }
    }
}

struct VerifiedBadge: View {
    var body: some View { Image(systemName: "checkmark.seal.fill").foregroundStyle(Brand.gold).accessibilityLabel(L("Verifisert", "Verified")) }
}

struct ActivityRow: View {
    let a: ActivityCard
    var wide = false
    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            ZStack(alignment: .bottomLeading) {
                LinearGradient(colors: [Brand.forest, Brand.emerald], startPoint: .topLeading, endPoint: .bottomTrailing)
                GeoPattern()
                Image(systemName: a.categoryIcon).font(.system(size: 34)).foregroundStyle(Brand.gold).padding(14)
                HStack { Spacer(); Chip(text: a.category, tint: Brand.gold).padding(10) }.frame(maxHeight: .infinity, alignment: .top)
            }.frame(height: 92)
            VStack(alignment: .leading, spacing: 6) {
                Text(a.title).font(inter(16, .semibold)).foregroundStyle(Brand.text).lineLimit(2).multilineTextAlignment(.leading)
                Label(fmtDate(a.startsAt), systemImage: "calendar").font(inter(13)).foregroundStyle(Brand.secondary)
                Label(a.municipality, systemImage: "mappin.and.ellipse").font(inter(13)).foregroundStyle(Brand.secondary)
                HStack {
                    Text(a.participantsText).font(inter(14, .bold)).foregroundStyle(Brand.goldText)
                    Spacer()
                    Text(a.statusLabel).font(inter(11, .semibold)).foregroundStyle(Brand.secondary).lineLimit(1)
                }
            }.padding(14)
        }
        .frame(width: wide ? nil : 264).frame(maxWidth: wide ? .infinity : nil, alignment: .leading)
        .card().clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
        .accessibilityElement(children: .combine)
    }
}

struct ReportSheet: View {
    @Environment(AppState.self) private var app
    @Environment(\.dismiss) private var dismiss
    let type: String; let targetId: UUID?; var userId: UUID? = nil
    @State private var reason = ""; @State private var details = ""; @State private var sent = false; @State private var error: String?
    var reasons: [String] { [L("Mobbing eller trakassering", "Bullying or harassment"), L("Trusler", "Threats"), L("Rasisme eller diskriminering", "Racism or discrimination"),
        L("Uønsket romantisk eller seksuell kontakt", "Unwanted romantic or sexual contact"), L("Falsk profil eller svindel", "Fake profile or fraud"),
        L("Deling av private opplysninger eller bilder", "Sharing private information or photos"), L("Upassende innhold", "Inappropriate content"), L("Annet", "Other")] }
    var body: some View {
        NavigationStack {
            Form {
                if sent {
                    Section { Text(L("Takk. Rapporten er sendt konfidensielt til våre administratorer. Den rapporterte får ikke vite hvem som rapporterte.",
                                    "Thank you. Your report was sent confidentially to our administrators. The reported person won't learn who reported.")) }
                } else {
                    Section(L("Hva gjelder det?", "What is it about?")) {
                        ForEach(reasons, id: \.self) { r in
                            Button { reason = r } label: { HStack { Text(r).foregroundStyle(Brand.text); Spacer(); if reason == r { Image(systemName: "checkmark") } } }
                        }
                    }
                    Section(L("Detaljer (valgfritt)", "Details (optional)")) { TextField("", text: $details, axis: .vertical).lineLimit(3...6) }
                    if let error { Text(error).foregroundStyle(Brand.danger) }
                    Section {
                        Button(L("Send rapport", "Send report")) {
                            Task {
                                do { try await app.api.rpc("report_content", ["p_type": type, "p_target": targetId?.uuidString, "p_reason": reason, "p_details": details.isEmpty ? nil : details]); sent = true }
                                catch { self.error = friendly(error) }
                            }
                        }.disabled(reason.isEmpty)
                    }
                    if let userId {
                        Section { Button(L("Blokker denne brukeren", "Block this user"), role: .destructive) {
                            Task { try? await app.api.rpc("block_user", ["uid": userId.uuidString]); await app.refreshAll(); dismiss() }
                        } }
                    }
                }
            }
            .scrollContentBackground(.hidden).background(Brand.canvas)
            .navigationTitle(L("Rapporter", "Report")).navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button(L("Lukk", "Close")) { dismiss() } } }
        }
    }
}

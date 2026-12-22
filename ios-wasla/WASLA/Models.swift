import Foundation

nonisolated struct Region: Codable, Identifiable, Hashable, Sendable {
    let id: Int; let name: String; let county: String?; let kind: String
}
nonisolated struct Category: Codable, Identifiable, Hashable, Sendable {
    let id: Int; let slug: String; let nameNo: String; let nameEn: String; let icon: String
}
extension Category { var name: String { L(nameNo, nameEn) } }

struct CategoryGroup: Sendable, Identifiable {
    let id: String; let nameNo: String; let nameEn: String; let icon: String; let slugs: [String]
    var name: String { L(nameNo, nameEn) }
    static let all: [CategoryGroup] = [
        CategoryGroup(id: "idrett", nameNo: "Idrett", nameEn: "Sports", icon: "trophy", slugs: ["fotball", "basketball", "volleyball", "padel", "trening", "svomming", "kampsport"]),
        CategoryGroup(id: "fritid", nameNo: "Fritid og spill", nameEn: "Leisure & games", icon: "gamecontroller", slugs: ["bowling", "biljard", "gaming", "brettspill", "kino", "sosialt"]),
        CategoryGroup(id: "mat", nameNo: "Mat og kafé", nameEn: "Food & café", icon: "cup.and.saucer", slugs: ["kafe", "restaurant"]),
        CategoryGroup(id: "ut", nameNo: "Ut i naturen og på reise", nameEn: "Outdoors & travel", icon: "mountain.2", slugs: ["gaturer", "fjellturer", "friluftsliv", "reise"]),
        CategoryGroup(id: "moske", nameNo: "Moské og islamsk liv", nameEn: "Mosque & Islamic life", icon: "building.columns", slugs: ["moske", "jummah", "islamske-samlinger", "koran"]),
        CategoryGroup(id: "laering", nameNo: "Læring og frivillighet", nameEn: "Learning & volunteering", icon: "book.closed", slugs: ["studier", "sprak", "frivillig"]),
        CategoryGroup(id: "annet", nameNo: "Annet", nameEn: "Other", icon: "sparkles", slugs: ["annet"]),
    ]
    static var other: CategoryGroup { all[all.count - 1] }
}
extension Category {
    var group: CategoryGroup { CategoryGroup.all.first { $0.slugs.contains(slug) } ?? CategoryGroup.other }
}
extension Array where Element == Category {
    func sortedByGroup() -> [Category] {
        sorted { a, b in
            let ga = CategoryGroup.all.firstIndex { $0.id == a.group.id } ?? 999
            let gb = CategoryGroup.all.firstIndex { $0.id == b.group.id } ?? 999
            if ga != gb { return ga < gb }
            let sa = a.group.slugs.firstIndex(of: a.slug) ?? 500
            let sb = b.group.slugs.firstIndex(of: b.slug) ?? 500
            if sa != sb { return sa < sb }
            return a.id < b.id
        }
    }
}

nonisolated struct Profile: Codable, Identifiable, Hashable, Sendable {
    let id: UUID
    var firstName: String
    var birthDate: Date
    var municipalityId: Int?
    var declaredSection: String
    var verificationStatus: String
    var section: String?
    var bio: String?
    var interests: [String]
    var avatarPath: String?
    var language: String
    var notifyMessages: Bool
    var notifyActivities: Bool
    var allowContact: String
}
extension Profile {
    var isApproved: Bool { verificationStatus == "approved" && section != nil }
    var age: Int { Calendar.current.dateComponents([.year], from: birthDate, to: Date()).year ?? 0 }
    var isMinor: Bool { age < 18 }
}

nonisolated struct ActivityCard: Codable, Identifiable, Hashable, Sendable {
    let id: UUID
    let organizerId: UUID
    let section: String
    let ageGroup: String
    let categoryId: Int
    let categoryNo: String
    let categoryEn: String
    let categoryIcon: String
    let title: String
    let description: String?
    let startsAt: Date
    let municipalityId: Int
    let municipality: String
    let venue: String?
    let costText: String?
    let practicalInfo: String?
    let status: String
    let registrationOpen: Bool
    let safetyHold: Bool
    let participantCount: Int
    let requestCount: Int
    let myStatus: String?
    let organizerName: String?
    let organizerAge: Int?
    let createdAt: Date?
}
extension ActivityCard {
    var category: String { L(categoryNo, categoryEn) }
    var isPast: Bool { startsAt < Date() }
    var isActive: Bool { status != "cancelled" && status != "rejected" }
    var statusLabel: String {
        if status == "cancelled" { return L("Avlyst", "Cancelled") }
        if status == "rejected" { return L("Avslått", "Rejected") }
        if status == "completed" || (isPast && (status == "auto_approved" || status == "manually_approved")) { return L("Gjennomført", "Completed") }
        switch status {
        case "auto_approved": return L("Automatisk godkjent", "Automatically approved")
        case "manually_approved": return L("Manuelt godkjent", "Manually approved")
        case "awaiting_admin_approval": return L("Avventer administrativ godkjenning", "Awaiting admin approval")
        default: return L("Avventer deltakere", "Awaiting participants")
        }
    }
    var participantsText: String { L("\(participantCount) deltakere", "\(participantCount) participants") }
}

nonisolated struct ParticipantCard: Codable, Identifiable, Hashable, Sendable {
    let activityId: UUID; let userId: UUID; let status: String; let firstName: String; let age: Int; let avatarPath: String?; let allowContact: String?
    var id: String { "\(activityId)-\(userId)" }
}
nonisolated struct GroupCard: Codable, Identifiable, Hashable, Sendable {
    let id: UUID; let ownerId: UUID; let name: String; let description: String?; let rules: String?
    let municipalityId: Int?; let municipality: String?; let categoryId: Int?
    let memberCount: Int; let isMember: Bool; let isAdmin: Bool
}
nonisolated struct GroupMemberCard: Codable, Identifiable, Hashable, Sendable {
    let groupId: UUID; let userId: UUID; let firstName: String; let age: Int; let avatarPath: String?; let role: String; let allowContact: String?
    var id: UUID { userId }
}
nonisolated struct MessageRow: Codable, Identifiable, Hashable, Sendable {
    let id: UUID; let activityId: UUID?; let groupId: UUID?; let senderId: UUID; let body: String; let createdAt: Date; let senderName: String; let receiverId: UUID?; let otherId: UUID?
}
nonisolated struct ChatRow: Codable, Identifiable, Hashable, Sendable {
    let kind: String; let id: UUID; let name: String; let sortAt: Date; let lastBody: String?
}
nonisolated struct NotificationRow: Codable, Identifiable, Hashable, Sendable {
    let id: UUID; let kind: String; let title: String; let body: String?; let activityId: UUID?; var read: Bool; let createdAt: Date
}
nonisolated struct BlockedCard: Codable, Identifiable, Hashable, Sendable { let id: UUID; let firstName: String }

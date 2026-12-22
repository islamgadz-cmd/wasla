import SwiftUI
import CoreText

extension Color {
    init(hex: UInt32) {
        self.init(.sRGB, red: Double((hex >> 16) & 255) / 255, green: Double((hex >> 8) & 255) / 255, blue: Double(hex & 255) / 255, opacity: 1)
    }
    static func adaptive(light: UInt32, dark: UInt32) -> Color {
        Color(uiColor: UIColor { $0.userInterfaceStyle == .dark ? UIColor(Color(hex: dark)) : UIColor(Color(hex: light)) })
    }
    static func named(_ n: String) -> Color { Color(n) }
}

enum Brand {
    static let emerald = Color(hex: 0x0B3028)
    static let forest = Color(hex: 0x174D3D)
    static let gold = Color(hex: 0xD5B875)
    static let cream = Color(hex: 0xF5F1E7)
    static let canvas = Color.named("Canvas")
    static let surface = Color.named("Surface")
    static let text = Color.named("BrandText")
    static let secondary = Color.named("BrandSecondary")
    static let goldText = Color.named("GoldText")
    static let danger = Color.named("DangerText")
}

func registerFonts() {
    if let url = Bundle.main.url(forResource: "Inter", withExtension: "ttf") {
        CTFontManagerRegisterFontsForURL(url as CFURL, .process, nil)
    }
}
func inter(_ size: CGFloat, _ weight: Font.Weight = .regular) -> Font {
    .custom("Inter", size: size, relativeTo: .body).weight(weight)
}

enum Lang { static var current = "nb" }
func L(_ no: String, _ en: String) -> String { Lang.current == "en" ? en : no }
func sectionName(_ s: String?) -> String { s == "sisters" ? L("Søstre", "Sisters") : L("Brødre", "Brothers") }

func fmtDate(_ d: Date, time: Bool = true) -> String {
    let f = DateFormatter()
    f.locale = Locale(identifier: Lang.current == "en" ? "en_GB" : "nb_NO")
    f.dateFormat = time ? "EEE d. MMM · HH:mm" : "d. MMMM yyyy"
    return f.string(from: d)
}

struct PillButtonStyle: ButtonStyle {
    enum Kind { case gold, emerald, outline, outlineLight, danger }
    var kind: Kind = .gold
    func makeBody(configuration: Configuration) -> some View {
        let fg: Color = switch kind {
        case .gold: Brand.emerald
        case .emerald: Brand.cream
        case .outline: Brand.text
        case .outlineLight: Brand.cream
        case .danger: .white
        }
        let bg: Color = switch kind {
        case .gold: Brand.gold
        case .emerald: Brand.emerald
        case .danger: Color(hex: 0x9C3A2E)
        default: .clear
        }
        let stroke: Color = kind == .outline ? Brand.text.opacity(0.35) : kind == .outlineLight ? Brand.gold.opacity(0.7) : .clear
        configuration.label
            .font(inter(16, .semibold))
            .frame(maxWidth: .infinity)
            .padding(.vertical, 16)
            .foregroundStyle(fg)
            .background(bg, in: Capsule())
            .overlay(Capsule().strokeBorder(stroke, lineWidth: 1.5))
            .opacity(configuration.isPressed ? 0.85 : 1)
            .scaleEffect(configuration.isPressed ? 0.97 : 1)
            .animation(.spring(duration: 0.25), value: configuration.isPressed)
    }
}

struct LogoMark: View {
    var size: CGFloat = 80
    var color: Color = Brand.gold
    var body: some View {
        ZStack {
            Circle().stroke(color, lineWidth: size * 0.09).frame(width: size * 0.62, height: size * 0.62)
                .offset(x: -size * 0.15, y: -size * 0.08)
            Circle().stroke(color, lineWidth: size * 0.09).frame(width: size * 0.62, height: size * 0.62)
                .offset(x: size * 0.15, y: size * 0.08)
        }
        .frame(width: size, height: size)
        .accessibilityHidden(true)
    }
}

struct GeoPattern: View {
    var color: Color = Brand.gold
    var body: some View {
        Canvas { ctx, size in
            let step: CGFloat = 72
            var y: CGFloat = 0
            while y < size.height + step {
                var x: CGFloat = 0
                while x < size.width + step {
                    var p = Path()
                    p.addEllipse(in: CGRect(x: x - step / 2, y: y - step / 2, width: step, height: step))
                    ctx.stroke(p, with: .color(color.opacity(0.10)), lineWidth: 0.8)
                    x += step
                }
                y += step
            }
        }
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }
}

struct CardStyle: ViewModifier {
    func body(content: Content) -> some View {
        content.background(Brand.surface, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
            .shadow(color: .black.opacity(0.06), radius: 10, y: 4)
    }
}
extension View { func card() -> some View { modifier(CardStyle()) } }

struct Chip: View {
    let text: String
    var tint: Color = Brand.gold
    var body: some View {
        Text(text).font(inter(12, .semibold)).padding(.horizontal, 10).padding(.vertical, 5)
            .background(tint, in: Capsule()).foregroundStyle(Brand.emerald)
    }
}

struct FieldStyle: ViewModifier {
    func body(content: Content) -> some View {
        content.font(inter(16)).padding(14)
            .background(Brand.surface, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: 14, style: .continuous).strokeBorder(Brand.text.opacity(0.12)))
    }
}
extension View { func field() -> some View { modifier(FieldStyle()) } }

struct SectionTitle: View {
    let text: String
    var body: some View { Text(text).font(inter(20, .semibold)).foregroundStyle(Brand.text).accessibilityAddTraits(.isHeader) }
}

struct EmptyState: View {
    let icon: String; let title: String; var message: String = ""
    var body: some View {
        VStack(spacing: 10) {
            Image(systemName: icon).font(.system(size: 30)).foregroundStyle(Brand.goldText)
            Text(title).font(inter(16, .semibold)).foregroundStyle(Brand.text)
            if !message.isEmpty { Text(message).font(inter(14)).foregroundStyle(Brand.secondary).multilineTextAlignment(.center) }
        }
        .frame(maxWidth: .infinity).padding(28)
    }
}

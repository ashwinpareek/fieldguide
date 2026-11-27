import SwiftUI

/// Same paper-and-ink palette as the website.
enum Theme {
    static let paper = Color(hex: 0xF3EEE3)
    static let paperDeep = Color(hex: 0xE9E1D0)
    static let ink = Color(hex: 0x16202B)
    static let green = Color(hex: 0x1E6B55)
    static let blue = Color(hex: 0x3D63DD)
    static let red = Color(hex: 0xC2412D)
    static let yellow = Color(hex: 0xFFD84D)
    static let rule = Color(hex: 0x16202B).opacity(0.14)

    static func serif(_ size: CGFloat, _ weight: Font.Weight = .semibold) -> Font { .system(size: size, weight: weight, design: .serif) }
    static func sans(_ size: CGFloat, _ weight: Font.Weight = .regular) -> Font { .system(size: size, weight: weight) }
    static func mono(_ size: CGFloat, _ weight: Font.Weight = .medium) -> Font { .system(size: size, weight: weight, design: .monospaced) }
}

extension Color {
    init(hex: UInt32) {
        self.init(red: Double((hex >> 16) & 0xFF) / 255, green: Double((hex >> 8) & 0xFF) / 255, blue: Double(hex & 0xFF) / 255)
    }
}

/// A sheet of paper: warm fill, hairline border, soft lift.
struct PaperCard: ViewModifier {
    var padding: CGFloat = 18
    func body(content: Content) -> some View {
        content
            .padding(padding)
            .background(Theme.paper, in: RoundedRectangle(cornerRadius: 6))
            .overlay(RoundedRectangle(cornerRadius: 6).stroke(Theme.ink.opacity(0.18), lineWidth: 1))
            .shadow(color: Theme.ink.opacity(0.10), radius: 10, y: 6)
    }
}

extension View {
    func paperCard(_ padding: CGFloat = 18) -> some View { modifier(PaperCard(padding: padding)) }
}

/// Small rounded label used for routes and states ("On this device", "Cloud · masked").
struct Chip: View {
    let text: String
    var color: Color = Theme.ink
    var filled = false
    var body: some View {
        Text(text)
            .font(Theme.mono(11, .semibold))
            .padding(.horizontal, 8).padding(.vertical, 3)
            .foregroundStyle(filled ? Theme.paper : color)
            .background(filled ? color : color.opacity(0.10), in: Capsule())
            .overlay(Capsule().stroke(color.opacity(filled ? 0 : 0.35), lineWidth: 1))
    }
}

struct InkButton: ButtonStyle {
    var color: Color = Theme.ink
    var filled = true
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(Theme.sans(15, .semibold))
            .padding(.horizontal, 18).padding(.vertical, 11)
            .foregroundStyle(filled ? Theme.paper : color)
            .background(filled ? color : .clear, in: RoundedRectangle(cornerRadius: 8))
            .overlay(RoundedRectangle(cornerRadius: 8).stroke(color, lineWidth: filled ? 0 : 1.5))
            .scaleEffect(configuration.isPressed ? 0.97 : 1)
            .animation(.spring(response: 0.25, dampingFraction: 0.7), value: configuration.isPressed)
    }
}

import SwiftUI

private let symbols = [
    "sun": "sun.max", "chart": "chart.bar", "plus": "plus", "drop": "drop", "walk": "figure.walk", "heart": "heart",
    "book": "book", "moon": "moon", "check": "checkmark", "flame": "flame.fill", "error": "xmark.circle",
    "warning": "exclamationmark.triangle", "success": "checkmark.circle", "info": "info.circle",
]

struct Icon: View {
    let name: String
    var size: CGFloat = 18
    var body: some View { Image(systemName: symbols[name] ?? "questionmark").font(.system(size: size, weight: .semibold)).accessibilityHidden(true) }
}

/// Extra feedback for the buttons that carry their surface on the label.
struct PressStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label.scaleEffect(configuration.isPressed ? 0.96 : 1).opacity(configuration.isPressed ? 0.85 : 1)
    }
}

/// Slides whatever gradient the current surface has. Reads the colours from BASS.
struct MovingGradient: View {
    @Environment(\.self) private var env
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var moved = false
    var body: some View {
        GeometryReader { geo in
            Rectangle()
                .fill(Bass.values(env.bassSurface, env).background.style(size: CGSize(width: geo.size.width * 2, height: geo.size.height)))
                .frame(width: geo.size.width * 2)
                .offset(x: moved ? -geo.size.width : 0)
        }
        .onAppear {
            guard !reduceMotion else { return }
            withAnimation(.easeInOut(duration: 3).repeatForever(autoreverses: true)) { moved = true }
        }
    }
}

struct SurfaceButton: View {
    let title: String
    let surface: BassSurface
    var small = false
    var action: () -> Void = {}
    var body: some View {
        Button(action: action) {
            Text(title).font(small ? .caption.weight(.semibold) : .subheadline.weight(.semibold))
                .padding(.horizontal, small ? 12 : 16).padding(.vertical, small ? 7 : 9)
        }
        .buttonStyle(.bassSurface(surface, in: Capsule()))
    }
}

struct OutlineButton: View {
    let title: String
    var action: () -> Void = {}
    var body: some View {
        Button(action: action) {
            Text(title).font(.subheadline.weight(.semibold)).padding(.horizontal, 16).padding(.vertical, 9)
                .overlay(Capsule().strokeBorder(.borderStrong))
        }
        .buttonStyle(.bassSurface(nil, in: Capsule()))
    }
}

struct CelebrateButton: View {
    let title: String
    let action: () -> Void
    var body: some View {
        Button(action: action) {
            Text(title).fontWeight(.semibold).frame(maxWidth: .infinity).padding(.vertical, 14)
                .background { MovingGradient().allowsHitTesting(false).accessibilityHidden(true) }
                .clipShape(Capsule())
                .surface(.actionCelebrate, in: Capsule())
                .contentShape([.interaction, .accessibility], Capsule())
        }
        .buttonStyle(PressStyle())
    }
}

struct Pill: View {
    let text: String
    let surface: String
    var body: some View {
        Text(text).font(.caption.weight(.semibold)).lineLimit(1).fixedSize()
            .padding(.horizontal, 9).padding(.vertical, 3)
            .surface(BassSurface(name: surface), in: Capsule())
    }
}

struct IconTile: View {
    let icon, surface: String
    var body: some View {
        Icon(name: icon).frame(width: 40, height: 40).surface(BassSurface(name: surface), in: RoundedRectangle(cornerRadius: 12))
    }
}

struct Segments: View {
    let options: [AppContent.Option]
    @Binding var value: String
    var body: some View {
        HStack(spacing: 0) {
            ForEach(options) { option in
                Button { value = option.id } label: {
                    let label = Text(option.label).font(.subheadline.weight(.semibold)).lineLimit(1)
                        .frame(maxWidth: .infinity).padding(.vertical, 8).contentShape(Capsule())
                    if value == option.id { label.surface(.inverse, in: Capsule()) } else { label.foregroundStyle(.fgMuted) }
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(value == option.id ? .isSelected : [])
            }
        }
        .padding(4)
        .surface(.inset, in: Capsule())
    }
}

extension View {
    /// A surface with a hairline in its own border colour.
    func panel(_ surface: BassSurface, radius: CGFloat = 24, shadow: BassShadow? = nil) -> some View {
        clipShape(RoundedRectangle(cornerRadius: radius))
            .overlay(RoundedRectangle(cornerRadius: radius).strokeBorder(.borderSubtle))
            .surface(surface, in: RoundedRectangle(cornerRadius: radius), shadow: shadow)
    }
}

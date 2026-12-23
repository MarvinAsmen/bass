import SwiftUI

@main
struct SprigApp: App {
    var body: some Scene { WindowGroup { RootView() } }
}

struct RootView: View {
    @Environment(\.colorScheme) private var systemScheme
    @AppStorage("theme") private var stored = ""
    @State private var tab = UserDefaults.standard.string(forKey: "tab") ?? "today"
    @State private var done = Set(content.habits.filter(\.done).map(\.id))

    private var theme: String { Bass.modes.contains(stored) ? stored : systemScheme == .dark ? "dark" : "light" }

    var body: some View {
        VStack(spacing: 0) {
            header.padding(.horizontal, 16).padding(.top, 8)
            ScrollView {
                Group {
                    switch tab {
                    case "progress": ProgressScreen()
                    case "new": NewHabitScreen()
                    default: TodayScreen(done: $done)
                    }
                }
                .padding(16)
            }
            .scrollDismissesKeyboard(.interactively)
        }
        .surface(.page, ignoresSafeArea: .all)
        .tint(BassStyle.fgBrand)
        .fontDesign(.rounded)
        .environment(\.bassMode, theme)
        .preferredColorScheme(stored.isEmpty ? nil : Bass.isDark(theme) ? .dark : .light)
    }

    private var header: some View {
        VStack(spacing: 14) {
            HStack(spacing: 12) {
                Text(content.initials).font(.subheadline.bold()).frame(width: 44, height: 44).surface(.brand, in: Circle())
                    .overlay(alignment: .bottomTrailing) {
                        Icon(name: "check", size: 8).frame(width: 16, height: 16)
                            .surface(.inverse, in: Circle())
                            .padding(2).background(.surfaceBackground, in: Circle())
                            .offset(x: 4, y: 4)
                    }
                VStack(alignment: .leading, spacing: 0) {
                    Text(content.app).font(.title3.bold())
                    Text(content.date).font(.subheadline).foregroundStyle(.fgMuted)
                }
                Spacer()
            }
            Segments(options: content.themes, value: Binding(get: { theme }, set: { stored = $0 }))
            HStack(spacing: 0) {
                ForEach(content.tabs) { item in
                    Button { tab = item.id } label: {
                        HStack(spacing: 6) {
                            Icon(name: item.icon ?? "", size: 15)
                            Text(item.label).font(.subheadline.weight(.semibold)).lineLimit(1)
                        }
                        .frame(maxWidth: .infinity).padding(.vertical, 10)
                        .overlay(alignment: .bottom) { if tab == item.id { Rectangle().frame(height: 2) } }
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .foregroundStyle(tab == item.id ? .fgBrand : .fgMuted)
                    .accessibilityAddTraits(tab == item.id ? .isSelected : [])
                }
            }
            .background(alignment: .bottom) { Rectangle().fill(.borderSubtle).frame(height: 1) }
        }
    }
}

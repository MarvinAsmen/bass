import Foundation

/// Mirrors shared/content.json, which all three apps read.
struct AppContent: Decodable, Sendable {
    struct Option: Decodable, Identifiable, Sendable { let id, label: String; var icon: String? }
    struct Hero: Decodable, Sendable { let eyebrow, text, streak, celebrate, undo, nextLabel, nextDone, done, skip: String }
    struct Badge: Decodable, Sendable { let text, surface: String }
    struct Habit: Decodable, Identifiable, Sendable { let id, title, meta, icon, surface: String; let badge: Badge; let done: Bool }
    struct Message: Decodable, Identifiable, Sendable { let kind, title, text, action: String; var id: String { kind } }
    struct Stat: Decodable, Identifiable, Sendable { let value, label, surface: String; var id: String { label } }
    struct Day: Decodable, Identifiable, Sendable { let day: String; let value: Double; var id: String { day } }
    struct Lab: Decodable, Sendable { let title, text, primary, secondary: String; let surfaces: [String] }
    struct Form: Decodable, Sendable {
        let title, name, namePlaceholder, nameError, note, noteValue, when, days, reminder, reminderText, save, disabled, saved: String
        let dangerTitle, dangerText, danger, dialogTitle, dialogText, dialogConfirm, dialogCancel: String
        let whenOptions, dayOptions: [String]
    }

    let app, date, initials, habitsTitle, weekTitle, weekFull, weekPartial: String
    let themes, tabs: [Option]
    let hero: Hero
    let habits: [Habit]
    let messages: [Message]
    let stats: [Stat]
    let week: [Day]
    let lab: Lab
    let form: Form

    static let shared: AppContent = {
        let url = Bundle.main.url(forResource: "content", withExtension: "json")!
        return try! JSONDecoder().decode(AppContent.self, from: Data(contentsOf: url))
    }()
}

let content = AppContent.shared

import SwiftUI

struct TodayScreen: View {
    @Binding var done: Set<String>
    private let hero = content.hero

    private func toggle(_ id: String) { if !done.insert(id).inserted { done.remove(id) } }

    var body: some View {
        VStack(spacing: 20) {
            heroCard
            habitList
            VStack(spacing: 12) { ForEach(content.messages) { MessageRow(message: $0) } }
        }
    }

    private var heroCard: some View {
        let next = content.habits.first { !done.contains($0.id) }
        return VStack(alignment: .leading, spacing: 16) {
            HStack(alignment: .top) {
                VStack(alignment: .leading, spacing: 0) {
                    Text(hero.eyebrow).font(.subheadline.weight(.semibold)).foregroundStyle(.fgBrand)
                    Text("\(done.count) of \(content.habits.count) done").font(.title.bold())
                }
                Spacer()
                HStack(spacing: 4) {
                    Icon(name: "flame", size: 12).foregroundStyle(.fixedFlame)
                    Text(hero.streak).font(.caption.weight(.semibold))
                }
                .padding(.horizontal, 10).padding(.vertical, 5).surface(.card, in: Capsule())
            }
            GeometryReader { geo in
                Color.clear.frame(width: geo.size.width * Double(done.count) / Double(content.habits.count))
                    .surface(.glow, in: Capsule())
            }
            .frame(height: 10).surface(.inverseInset, in: Capsule())
            .accessibilityHidden(true)
            Text(hero.text).font(.subheadline).foregroundStyle(.fgMuted)
            VStack(alignment: .leading, spacing: 12) {
                if let next {
                    HStack(spacing: 12) {
                        IconTile(icon: next.icon, surface: next.surface)
                        VStack(alignment: .leading, spacing: 0) {
                            Text(hero.nextLabel).font(.caption).foregroundStyle(.fgMuted)
                            Text(next.title).fontWeight(.semibold)
                        }
                    }
                    HStack(spacing: 8) {
                        SurfaceButton(title: hero.done, surface: .actionPrimary) { toggle(next.id) }
                        OutlineButton(title: hero.skip)
                    }
                } else {
                    HStack { Icon(name: "success"); Text(hero.nextDone).fontWeight(.semibold) }.foregroundStyle(.fgSuccess)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading).padding(16)
            .surface(.card, in: RoundedRectangle(cornerRadius: 16))
            CelebrateButton(title: next == nil ? hero.undo : hero.celebrate) {
                done = Set(content.habits.filter { next == nil ? $0.done : true }.map(\.id))
            }
        }
        .padding(20)
        .surface(.inverse, in: RoundedRectangle(cornerRadius: 24))
    }

    private var habitList: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(content.habitsTitle).font(.headline).padding(.horizontal, 16).padding(.top, 16).padding(.bottom, 6)
            ForEach(content.habits) { habit in
                Button { toggle(habit.id) } label: {
                    HStack(spacing: 12) {
                        IconTile(icon: habit.icon, surface: habit.surface)
                        VStack(alignment: .leading, spacing: 0) {
                            Text(habit.title).font(.callout.weight(.semibold)).lineLimit(1)
                            Text(habit.meta).font(.subheadline).foregroundStyle(.fgMuted)
                        }
                        Spacer(minLength: 4)
                        Pill(text: habit.badge.text, surface: habit.badge.surface)
                        if done.contains(habit.id) {
                            Icon(name: "check", size: 12).frame(width: 28, height: 28).surface(.brand, in: Circle())
                        } else {
                            Circle().strokeBorder(.borderStrong, lineWidth: 2).frame(width: 28, height: 28)
                        }
                    }
                    .padding(.horizontal, 16).padding(.vertical, 11).contentShape(Rectangle())
                    .hoverable()
                }
                .buttonStyle(.bassSurface(nil))
                .accessibilityAddTraits(done.contains(habit.id) ? .isSelected : [])
                if habit.id != content.habits.last?.id { Rectangle().fill(.borderSubtle).frame(height: 1) }
            }
        }
        .panel(.card, shadow: .raised)
    }
}

struct MessageRow: View {
    let message: AppContent.Message
    private var tone: BassStyle {
        switch message.kind { case "error": .fgError; case "warning": .fgWarning; case "success": .fgSuccess; default: .fgInfo }
    }
    var body: some View {
        HStack(spacing: 12) {
            Icon(name: message.kind, size: 20).foregroundStyle(tone)
            VStack(alignment: .leading, spacing: 1) {
                Text(message.title).font(.subheadline.weight(.semibold))
                Text(message.text).font(.footnote).foregroundStyle(.fgMuted)
            }
            Spacer(minLength: 4)
            SurfaceButton(title: message.action, surface: .actionPrimary, small: true).fixedSize()
        }
        .padding(14)
        .panel(BassSurface(name: "\(message.kind)-soft"), radius: 16)
    }
}

struct ProgressScreen: View {
    var body: some View {
        VStack(alignment: .leading, spacing: 20) {
            HStack(spacing: 10) {
                ForEach(content.stats) { stat in
                    VStack(alignment: .leading, spacing: 0) {
                        Text(stat.value).font(.title.bold())
                        Text(stat.label).font(.footnote).foregroundStyle(.fgMuted)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading).padding(14)
                    .surface(BassSurface(name: stat.surface), in: RoundedRectangle(cornerRadius: 16))
                }
            }
            week
            VStack(alignment: .leading, spacing: 2) {
                Text(content.lab.title).font(.headline)
                Text(content.lab.text).font(.subheadline).foregroundStyle(.fgMuted)
            }
            LazyVGrid(columns: [GridItem(spacing: 12), GridItem()], spacing: 12) {
                ForEach(content.lab.surfaces, id: \.self) { name in
                    VStack(alignment: .leading, spacing: 10) {
                        VStack(alignment: .leading, spacing: 0) {
                            Text(name).font(.subheadline.weight(.semibold))
                            HStack(spacing: 4) { Text("muted").foregroundStyle(.fgMuted); Text("brand").foregroundStyle(.fgBrand) }.font(.caption)
                        }
                        HStack(spacing: 6) {
                            SurfaceButton(title: content.lab.primary, surface: .actionPrimary, small: true)
                            SurfaceButton(title: content.lab.secondary, surface: .actionSecondary, small: true)
                        }
                        .fixedSize()
                    }
                    .frame(maxWidth: .infinity, alignment: .leading).padding(12)
                    .panel(BassSurface(name: name), radius: 16)
                }
            }
        }
    }

    private var week: some View {
        VStack(alignment: .leading, spacing: 14) {
            Text(content.weekTitle).font(.headline)
            HStack(spacing: 8) {
                ForEach(content.week) { day in
                    VStack(spacing: 6) {
                        GeometryReader { geo in
                            VStack {
                                Spacer(minLength: 0)
                                bar(full: day.value == 1, radius: 10).frame(height: geo.size.height * day.value)
                            }
                        }
                        .frame(height: 110).surface(.inset, in: RoundedRectangle(cornerRadius: 10))
                        Text(day.day).font(.caption).foregroundStyle(.fgMuted)
                    }
                    .accessibilityElement(children: .ignore)
                    .accessibilityLabel("\(day.day), \(Int(day.value * 100)) percent")
                }
            }
            HStack(spacing: 16) {
                HStack(spacing: 6) { bar(full: true, radius: 4).frame(width: 12, height: 12); Text(content.weekFull) }
                HStack(spacing: 6) { bar(full: false, radius: 4).frame(width: 12, height: 12); Text(content.weekPartial) }
            }
            .font(.caption).foregroundStyle(.fgMuted)
        }
        .padding(18)
        .panel(.card, shadow: .raised)
    }

    private func bar(full: Bool, radius: CGFloat) -> some View {
        RoundedRectangle(cornerRadius: radius).strokeBorder(full ? AnyShapeStyle(.clear) : AnyShapeStyle(.borderStrong))
            .surface(full ? .brand : .brandSoft, in: RoundedRectangle(cornerRadius: radius))
    }
}

struct NewHabitScreen: View {
    private let form = content.form
    @State private var name = ""
    @State private var note = content.form.noteValue
    @State private var tried = UserDefaults.standard.bool(forKey: "error")
    @State private var when = content.form.whenOptions[0]
    @State private var days = Set(content.form.dayOptions.prefix(5))
    @State private var reminder = true
    @State private var toast = false
    @State private var dialog = false

    private var bad: Bool { tried && name.trimmingCharacters(in: .whitespaces).isEmpty }

    var body: some View {
        VStack(spacing: 20) {
            VStack(alignment: .leading, spacing: 18) {
                Text(form.title).font(.headline)
                labelled(form.name) {
                    TextField("", text: $name, prompt: Text(form.namePlaceholder).foregroundStyle(.fgMuted))
                        .accessibilityLabel(form.name)
                        .modifier(Field(bad: bad))
                    if bad {
                        HStack(spacing: 5) { Icon(name: "error", size: 13); Text(form.nameError).font(.subheadline) }.foregroundStyle(.fgError)
                    }
                }
                labelled(form.note) { TextField("", text: $note, axis: .vertical).lineLimit(2...4).accessibilityLabel(form.note).modifier(Field()) }
                labelled(form.when) { Segments(options: form.whenOptions.map { .init(id: $0, label: $0) }, value: $when) }
                labelled(form.days) {
                    HStack(spacing: 0) {
                        ForEach(form.dayOptions, id: \.self) { day in
                            let on = days.contains(day)
                            Button { if on { days.remove(day) } else { days.insert(day) } } label: {
                                let label = Text(day).font(.subheadline.weight(.semibold)).frame(width: 40, height: 40)
                                if on { label.surface(.brand, in: Circle()) } else { label.overlay(Circle().strokeBorder(.borderStrong)).contentShape(Circle()) }
                            }
                            .buttonStyle(PressStyle())
                            .accessibilityAddTraits(on ? .isSelected : [])
                            if day != form.dayOptions.last { Spacer(minLength: 0) }
                        }
                    }
                }
                HStack {
                    VStack(alignment: .leading, spacing: 0) {
                        Text(form.reminder).font(.subheadline.weight(.semibold))
                        Text(form.reminderText).font(.footnote).foregroundStyle(.fgMuted)
                    }
                    Spacer()
                    Button { withAnimation(.snappy) { reminder.toggle() } } label: {
                        Color.clear.frame(width: 24, height: 24).surface(reminder ? .actionPrimary : .inverse, in: Circle())
                            .padding(4).frame(width: 52, alignment: reminder ? .trailing : .leading)
                            .overlay { if !reminder { Capsule().strokeBorder(.borderStrong) } }
                            .surface(reminder ? .brand : .inset, in: Capsule())
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel(form.reminder).accessibilityValue(reminder ? "On" : "Off").accessibilityAddTraits(.isToggle)
                }
                HStack(spacing: 8) {
                    CelebrateButton(title: form.save) { save() }
                    Text(form.disabled).fontWeight(.semibold).foregroundStyle(.fgDisabled)
                        .padding(.horizontal, 16).padding(.vertical, 14).surface(.inset, in: Capsule())
                }
            }
            .padding(18).panel(.card, shadow: .raised)

            VStack(alignment: .leading, spacing: 12) {
                VStack(alignment: .leading, spacing: 1) {
                    Text(form.dangerTitle).font(.headline)
                    Text(form.dangerText).font(.subheadline).foregroundStyle(.fgMuted)
                }
                SurfaceButton(title: form.danger, surface: .actionDanger) { dialog = true }
            }
            .frame(maxWidth: .infinity, alignment: .leading).padding(18).panel(.errorSoft)
        }
        .overlay(alignment: .bottom) {
            if toast {
                HStack { Icon(name: "success").foregroundStyle(.fgSuccess); Text(form.saved).fontWeight(.semibold) }
                    .padding(.horizontal, 20).padding(.vertical, 12).surface(.inverse, in: Capsule(), shadow: .floating)
                    .transition(.move(edge: .bottom).combined(with: .opacity))
            }
        }
        .sheet(isPresented: $dialog) {
            VStack(alignment: .leading, spacing: 6) {
                Text(form.dialogTitle).font(.title3.bold())
                Text(form.dialogText).foregroundStyle(.fgMuted)
                HStack(spacing: 8) {
                    Spacer()
                    OutlineButton(title: form.dialogCancel) { dialog = false }
                    SurfaceButton(title: form.dialogConfirm, surface: .actionDanger) { dialog = false }
                }
                .padding(.top, 16)
            }
            .padding(24)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            .surface(.card)
            .presentationBackground { Color.clear.surface(.card) }
            .presentationDetents([.height(190)])
        }
    }

    private func save() {
        tried = true
        guard !bad else { return }
        name = ""; tried = false
        withAnimation { toast = true }
        Task { try? await Task.sleep(for: .seconds(2.5)); withAnimation { toast = false } }
    }

    private func labelled<V: View>(_ title: String, @ViewBuilder _ field: () -> V) -> some View {
        VStack(alignment: .leading, spacing: 6) { Text(title).font(.subheadline.weight(.semibold)); field() }
    }
}

private struct Field: ViewModifier {
    var bad = false
    func body(content: Content) -> some View {
        content.padding(.horizontal, 14).padding(.vertical, 11)
            .overlay(RoundedRectangle(cornerRadius: 12).strokeBorder(bad ? .borderError : .borderStrong))
            .surface(.card, in: RoundedRectangle(cornerRadius: 12))
    }
}

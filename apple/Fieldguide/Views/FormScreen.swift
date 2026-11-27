import SwiftUI

struct FormScreen: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        @Bindable var model = model
        VStack(spacing: 0) {
            header
            Picker("", selection: $model.pane) {
                ForEach(AppModel.Pane.allCases, id: \.self) { p in
                    Text(p == .check && !model.liveIssues.isEmpty ? "\(p.rawValue) (\(model.liveIssues.count))" : p.rawValue).tag(p)
                }
            }
            .pickerStyle(.segmented)
            .labelsHidden()
            .padding(.horizontal, 20).padding(.bottom, 12)

            Group {
                switch model.pane {
                case .understand: UnderstandPane()
                case .check: CheckPane()
                case .privacy: PrivacyPane()
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
    }

    private var header: some View {
        @Bindable var model = model
        @Bindable var router = model.router
        return HStack(alignment: .center, spacing: 12) {
            Button { model.reset() } label: { Image(systemName: "chevron.left").font(.system(size: 17, weight: .semibold)) }
                .buttonStyle(.plain)
            VStack(alignment: .leading, spacing: 2) {
                Text("Fieldguide").font(Theme.serif(22, .bold))
                Text(model.form?.title ?? "").font(Theme.sans(12)).foregroundStyle(Theme.ink.opacity(0.65)).lineLimit(1)
            }
            Spacer()
            Menu {
                Picker("Language", selection: $model.lang) {
                    ForEach(AIRouter.languages, id: \.self) { Text($0).tag($0) }
                }
                Toggle("Strict privacy (never use cloud)", isOn: $router.strictPrivacy)
                Toggle("Demo: no on-device model", isOn: $router.simulateNoOnDevice)
            } label: {
                HStack(spacing: 6) {
                    Image(systemName: "globe")
                    Text(model.lang).font(Theme.sans(14, .semibold))
                }
                .padding(.horizontal, 12).padding(.vertical, 7)
                .background(Theme.paper, in: Capsule())
                .overlay(Capsule().stroke(Theme.rule))
            }
            .menuStyle(.button)
            .buttonStyle(.plain)
            .fixedSize()
        }
        .padding(.horizontal, 20).padding(.top, 14).padding(.bottom, 12)
    }
}

// MARK: Understand: the paper form, with Plain mode

struct UnderstandPane: View {
    @Environment(AppModel.self) private var model
    @State private var selected: FormField?

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                PlainToggle()
                VStack(alignment: .leading, spacing: 0) {
                    ForEach(Array(model.fields.enumerated()), id: \.element.key) { index, field in
                        if index == 0 || model.fields[index - 1].section != field.section, !field.section.isEmpty {
                            Text(field.section.uppercased()).font(Theme.sans(11, .bold)).tracking(1.2)
                                .foregroundStyle(Theme.ink.opacity(0.55))
                                .padding(.top, index == 0 ? 0 : 18).padding(.bottom, 6)
                        }
                        FieldRow(field: field, number: index + 1) { selected = field }
                    }
                }
                .paperCard(22)
                Text("Tap any question for a full explanation. Values in blue are what is written on your paper; edit them if the scan misread something.")
                    .font(Theme.sans(12)).foregroundStyle(Theme.ink.opacity(0.6))
            }
            .padding(.horizontal, 20).padding(.bottom, 30)
            .frame(maxWidth: 760)
            .frame(maxWidth: .infinity)
        }
        .sheet(item: $selected) { f in ExplainSheet(field: f) }
    }
}

struct PlainToggle: View {
    @Environment(AppModel.self) private var model
    var body: some View {
        Button { model.togglePlain() } label: {
            HStack(spacing: 12) {
                ZStack {
                    Capsule().fill(model.plainMode ? Theme.green : Theme.ink.opacity(0.18)).frame(width: 46, height: 26)
                    Circle().fill(Theme.paper).frame(width: 20, height: 20).offset(x: model.plainMode ? 10 : -10)
                }
                VStack(alignment: .leading, spacing: 2) {
                    Text("Plain words").font(Theme.serif(18))
                    Text(model.plainMode ? "Every question rewritten in \(model.lang). Personal answers never leave this device."
                                         : "Rewrite every question so anyone can understand it, in \(model.lang).")
                        .font(Theme.sans(12)).foregroundStyle(Theme.ink.opacity(0.65)).multilineTextAlignment(.leading)
                }
                Spacer()
                if !model.plainBusy.isEmpty { ProgressView().controlSize(.small) }
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .paperCard(14)
    }
}

struct FieldRow: View {
    @Environment(AppModel.self) private var model
    let field: FormField
    let number: Int
    let open: () -> Void
    @State private var struck = false

    var body: some View {
        let plain = model.plain[field.key]
        let issues = model.issues(for: field.key)
        let protected = model.isProtected(field)
        VStack(alignment: .leading, spacing: 6) {
            HStack(alignment: .firstTextBaseline, spacing: 8) {
                Text("\(number).").font(Theme.mono(12)).foregroundStyle(Theme.ink.opacity(0.45))
                VStack(alignment: .leading, spacing: 4) {
                    // The printed question. In Plain mode an ink line strikes it through...
                    Text(field.label)
                        .font(Theme.sans(15, .medium))
                        .foregroundStyle(Theme.ink.opacity(model.plainMode && plain != nil ? 0.45 : 1))
                        .overlay(alignment: .leading) {
                            GeometryReader { g in
                                Rectangle().fill(Theme.red.opacity(0.75)).frame(width: g.size.width * (struck ? 1 : 0), height: 1.5)
                                    .frame(maxHeight: .infinity, alignment: .center)
                            }
                        }
                    // ...and the plain version is written underneath.
                    if model.plainMode, let plain {
                        HStack(alignment: .top, spacing: 6) {
                            Text(plain.text).font(Theme.serif(16, .medium)).foregroundStyle(Theme.green)
                                .fixedSize(horizontal: false, vertical: true)
                            RouteDot(route: plain.route)
                        }
                        .transition(.asymmetric(insertion: .opacity.combined(with: .offset(y: -6)), removal: .opacity))
                    } else if model.plainMode, model.plainBusy.contains(field.key) {
                        Text("rewriting…").font(Theme.mono(11)).foregroundStyle(Theme.green.opacity(0.7))
                    }
                }
                Spacer(minLength: 8)
                Button(action: open) { Image(systemName: "questionmark.circle").font(.system(size: 17)) }
                    .buttonStyle(.plain).foregroundStyle(Theme.green)
                    .accessibilityLabel("Explain \(field.label)")
            }
            HStack(spacing: 8) {
                TextField(field.required ? "Empty (required)" : "Empty", text: model.binding(for: field.key))
                    .textFieldStyle(.plain)
                    .font(Theme.mono(15))
                    .foregroundStyle(Theme.blue)
                    .padding(.vertical, 6).padding(.horizontal, 8)
                    .background(issues.isEmpty ? Color.clear : Theme.yellow.opacity(0.35), in: RoundedRectangle(cornerRadius: 4))
                if protected {
                    Label("stays here", systemImage: "lock.fill").font(Theme.mono(10)).foregroundStyle(Theme.green)
                        .help("This answer is personal. It is never sent to any AI, on device or cloud.")
                }
            }
            .padding(.leading, 26)
            .overlay(alignment: .bottom) { Rectangle().fill(Theme.rule).frame(height: 1).padding(.leading, 26) }

            ForEach(issues) { issue in
                HStack(alignment: .top, spacing: 6) {
                    Image(systemName: issue.severity == "block" ? "exclamationmark.octagon.fill" : "exclamationmark.triangle.fill")
                        .foregroundStyle(issue.severity == "block" ? Theme.red : Color.orange)
                    Text(issue.title).font(Theme.sans(12, .semibold)).foregroundStyle(issue.severity == "block" ? Theme.red : Color.orange)
                }
                .padding(.leading, 26)
            }
        }
        .padding(.vertical, 9)
        .contentShape(Rectangle())
        .onTapGesture(perform: open)
        .onChange(of: model.plainMode && plain != nil, initial: true) { _, on in
            withAnimation(.easeInOut(duration: 0.45)) { struck = on }
        }
    }
}

struct RouteDot: View {
    let route: AIRouter.Route
    #if os(macOS)
    static let deviceIcon = "laptopcomputer"
    #else
    static let deviceIcon = "iphone"
    #endif
    var body: some View {
        Image(systemName: route == .onDevice ? Self.deviceIcon : route == .cloud ? "cloud" : "book.closed")
            .font(.system(size: 10, weight: .semibold))
            .foregroundStyle(route == .onDevice ? Theme.green : route == .cloud ? Theme.blue : Theme.ink.opacity(0.5))
            .help(route.rawValue)
            .accessibilityLabel(route.rawValue)
    }
}

// MARK: Explain one question

struct ExplainSheet: View {
    @Environment(AppModel.self) private var model
    @Environment(\.dismiss) private var dismiss
    let field: FormField

    var body: some View {
        let e = model.explained[field.key]
        VStack(alignment: .leading, spacing: 16) {
            HStack {
                Text(field.label).font(Theme.serif(22, .bold)).fixedSize(horizontal: false, vertical: true)
                Spacer()
                Button("Done") { model.speech.stop(); dismiss() }.buttonStyle(.plain).font(Theme.sans(15, .semibold))
            }
            if let e {
                HStack(spacing: 8) {
                    Chip(text: e.route.rawValue, color: e.route == .onDevice ? Theme.green : e.route == .cloud ? Theme.blue : Theme.ink, filled: true)
                    Chip(text: model.lang)
                    Spacer()
                    Button { model.speech.say([e.value.plain, e.value.why, e.value.mistake].joined(separator: " "), lang: model.lang) } label: {
                        Label("Read aloud", systemImage: "speaker.wave.2.fill")
                    }.buttonStyle(InkButton(color: Theme.green, filled: false))
                }
                block("What it means", e.value.plain, Theme.ink)
                block("Why it matters", e.value.why, Theme.ink)
                block("Common mistake", e.value.mistake, Theme.red)
                block("Check this first", e.value.check, Theme.green)
                if model.isProtected(field) {
                    Label("Your answer here is personal. Only the question itself was used; your answer never left this device.", systemImage: "lock.fill")
                        .font(Theme.sans(12)).foregroundStyle(Theme.green)
                }
            } else {
                HStack(spacing: 10) { ProgressView(); Text("Thinking on this device…").font(Theme.mono(12)) }
            }
            Spacer(minLength: 0)
        }
        .padding(24)
        .frame(minWidth: 420, minHeight: 420)
        .background(Theme.paper)
        .foregroundStyle(Theme.ink)
        .task { await model.explain(field) }
    }

    private func block(_ title: String, _ text: String, _ color: Color) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(title.uppercased()).font(Theme.sans(11, .bold)).tracking(1).foregroundStyle(color.opacity(0.8))
            Text(text).font(Theme.sans(16)).fixedSize(horizontal: false, vertical: true)
        }
    }
}

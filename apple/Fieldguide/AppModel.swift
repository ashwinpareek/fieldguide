import SwiftUI
import CoreGraphics

@MainActor
@Observable
final class AppModel {
    enum Stage { case home, reading, form }
    enum Pane: String, CaseIterable { case understand = "Understand", check = "Check", privacy = "Privacy" }

    struct PlainLine: Hashable { let text: String; let route: AIRouter.Route }
    struct Explained: Hashable { let value: Explanation; let route: AIRouter.Route }

    let router = AIRouter()
    let speech = Speaker()

    var stage: Stage = .home
    var pane: Pane = .understand
    var image: CGImage?
    var form: ParsedForm?
    var lang = "English" { didSet { if lang != oldValue { plain = [:]; explained = [:]; if plainMode { Task { await fillPlain() } } } } }
    var plainMode = false
    var plain: [String: PlainLine] = [:]
    var plainBusy: Set<String> = []
    var explained: [String: Explained] = [:]
    var audit: AuditResult?
    var error: String?

    // MARK: Loading

    func loadSample() {
        guard let img = OCR.sample else { error = "Sample form missing from the app bundle."; return }
        Task { await read(img) }
    }

    func read(_ img: CGImage) async {
        image = img; stage = .reading; plain = [:]; explained = [:]; audit = nil; plainMode = false; pane = .understand
        let started = Date()
        do {
            let lines = try await OCR.lines(in: img)
            let parsed = FormParser.parse(lines)
            // Keep the scan animation on screen long enough to read what is happening.
            let wait = 1.6 - Date().timeIntervalSince(started)
            if wait > 0 { try? await Task.sleep(for: .seconds(wait)) }
            guard !parsed.fields.isEmpty else {
                error = "Couldn't find any questions on that page. Try a straighter, brighter photo."
                stage = .home; return
            }
            form = parsed
            withAnimation(.spring(response: 0.5, dampingFraction: 0.85)) { stage = .form }
        } catch {
            self.error = error.localizedDescription
            stage = .home
        }
    }

    func reset() { withAnimation { stage = .home; form = nil; image = nil } }

    // MARK: Answers

    var fields: [FormField] { form?.fields ?? [] }

    func binding(for key: String) -> Binding<String> {
        Binding(get: { self.form?.fields.first { $0.key == key }?.value ?? "" },
                set: { v in
                    guard let i = self.form?.fields.firstIndex(where: { $0.key == key }) else { return }
                    self.form?.fields[i].value = v
                    self.audit = nil
                })
    }

    var answers: [String: String] {
        var a = Dictionary(uniqueKeysWithValues: fields.map { ($0.key, $0.normalized) })
        a["declaration"] = form?.declarationTicked == true ? "yes" : ""
        return a
    }

    /// Raw values the firewall must never let out (it also blocks patterns like passport numbers).
    var rawValues: [String] { fields.map(\.value).filter { $0.trimmingCharacters(in: .whitespaces).count >= 4 } }

    var liveIssues: [Issue] { form == nil ? [] : Engine.shared.contradictions(answers) }
    func issues(for key: String) -> [Issue] { liveIssues.filter { $0.fields.contains(key) } }

    func isProtected(_ f: FormField) -> Bool { Engine.shared.isSensitiveLabel(f.label) }

    // MARK: Plain mode: rewrite every printed question in plain words, in place

    func togglePlain() {
        withAnimation(.easeInOut(duration: 0.35)) { plainMode.toggle() }
        if plainMode { Task { await fillPlain() } }
    }

    func fillPlain() async {
        for f in fields where plain[f.key] == nil && !plainBusy.contains(f.key) {
            guard plainMode else { return }
            plainBusy.insert(f.key)
            let fallback = Engine.shared.guideNote(for: f.key)?.note ?? (f.help.isEmpty ? f.label : f.help)
            var text = fallback
            var route = AIRouter.Route.rules
            if let prompt = Engine.shared.plainPrompt(f, lang: lang) {
                let r = await router.run(task: "Plain words: “\(f.label.prefix(36))”", prompt: prompt, rawValues: rawValues, lang: lang)
                if let t = r.text.map(Self.firstSentence), !t.isEmpty { text = t }
                route = r.text == nil ? .rules : r.route
            }
            plainBusy.remove(f.key)
            withAnimation(.spring(response: 0.55, dampingFraction: 0.8)) { plain[f.key] = PlainLine(text: text, route: route) }
        }
    }

    // MARK: Explain one question

    func explain(_ f: FormField) async {
        if explained[f.key] != nil { return }
        let note = Engine.shared.guideNote(for: f.key)
        var value = Explanation(
            plain: note?.note ?? (f.help.isEmpty ? "This asks for: \(f.label)." : f.help),
            why: f.required ? "This answer is required. Missing or wrong answers can delay or sink an application." : "This answer is optional.",
            mistake: note?.mistake ?? "Answering from memory instead of checking your documents.",
            check: f.label.lowercased().contains("passport") ? "Your passport photo page." : "The document this question refers to.")
        var route = AIRouter.Route.rules
        if let prompt = Engine.shared.explainPrompt(f, lang: lang) {
            let r = await router.run(task: "Explain “\(f.label.prefix(36))”", prompt: prompt, rawValues: rawValues, lang: lang)
            if let t = r.text, let parsed = Self.json(t, as: Explanation.self) { value = parsed; route = r.route }
        }
        withAnimation(.easeOut) { explained[f.key] = Explained(value: value, route: route) }
    }

    // MARK: Check before sending (rules only, no AI)

    func runAudit() {
        guard let form else { return }
        let result = Engine.shared.audit(fields: form.fields, answers: answers, fees: form.fees, totals: router.totals)
        audit = nil
        withAnimation(.spring(response: 0.45, dampingFraction: 0.6).delay(0.05)) { audit = result }
    }

    func toggleFee(_ fee: Fee) {
        guard let i = form?.fees.firstIndex(of: fee) else { return }
        form?.fees[i].checked.toggle(); audit = nil
    }

    func toggleDeclaration() { form?.declarationTicked = !(form?.declarationTicked ?? false); audit = nil }

    /// Plain mode shows one line per question: keep the first non-empty line, first sentence.
    static func firstSentence(_ raw: String) -> String {
        let junk = CharacterSet.whitespacesAndNewlines.union(CharacterSet(charactersIn: "\"“”*`"))
        let line = raw.split(whereSeparator: \.isNewline).map { $0.trimmingCharacters(in: junk) }.first { !$0.isEmpty } ?? ""
        let enders: Set<Character> = [".", "!", "?", "。", "।", "؟"]
        if let i = line.firstIndex(where: { enders.contains($0) }) { return String(line[...i]) }
        return line
    }

    /// Models sometimes wrap JSON in prose or code fences: take the first {...} block.
    static func json<T: Decodable>(_ text: String, as type: T.Type) -> T? {
        guard let a = text.firstIndex(of: "{"), let b = text.lastIndex(of: "}"), a < b else { return nil }
        return try? JSONDecoder().decode(T.self, from: Data(text[a...b].utf8))
    }
}

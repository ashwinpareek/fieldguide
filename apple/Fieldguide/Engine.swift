import Foundation
import JavaScriptCore

/// Runs the SAME rules engine and PII firewall as the web app and the Chrome extension
/// (src/engine/pii.js, checks.js, explain.js), bundled as Resources/engine.js.
/// Build it with `npm run build:apple-engine`. Nothing here calls a model.
@MainActor
final class Engine {
    static let shared = Engine()

    private let context: JSContext
    private let fg: JSValue

    private init() {
        context = JSContext()!
        context.exceptionHandler = { _, error in
            print("[Fieldguide engine] JS error:", error?.toString() ?? "unknown")
        }
        guard let url = Bundle.main.url(forResource: "engine", withExtension: "js"),
              let source = try? String(contentsOf: url, encoding: .utf8) else {
            fatalError("engine.js missing from the app bundle. Run `npm run build:apple-engine`.")
        }
        context.evaluateScript(source)
        fg = context.objectForKeyedSubscript("FG")
    }

    private func call(_ name: String, _ args: [Any] = []) -> String {
        fg.invokeMethod(name, withArguments: args)?.toString() ?? ""
    }

    private func decode<T: Decodable>(_ json: String, as type: T.Type) -> T? {
        try? JSONDecoder().decode(T.self, from: Data(json.utf8))
    }

    private func encode<T: Encodable>(_ value: T) -> String {
        guard let data = try? JSONEncoder().encode(value) else { return "{}" }
        return String(decoding: data, as: UTF8.self)
    }

    // MARK: Firewall

    func isSensitiveLabel(_ label: String) -> Bool {
        fg.invokeMethod("isSensitiveLabel", withArguments: [label])?.toBool() ?? true
    }

    func maskForDisplay(_ value: String) -> String { call("maskForDisplay", [value]) }

    /// Final gate before anything may leave the device.
    func assertClean(_ payload: String, rawValues: [String]) -> CleanCheck {
        decode(call("assertClean", [payload, encode(rawValues)]), as: CleanCheck.self)
            ?? CleanCheck(clean: false, found: [.init(type: "engine_error", snippet: "")], bytes: 0)
    }

    // MARK: Prompts (masked field context only)

    func explainPrompt(_ field: FormField, lang: String) -> String? {
        decode(call("explainRequest", [encode(field.engineView), lang]), as: PromptBox.self)?.prompt
    }

    func plainPrompt(_ field: FormField, lang: String) -> String? {
        decode(call("plainRequest", [encode(field.engineView), lang]), as: PromptBox.self)?.prompt
    }

    func guideNote(for key: String) -> GuideNote? {
        guard let guide = decode(call("guide"), as: GuideJSON.self) else { return nil }
        return guide.fields[key]
    }

    // MARK: Checks

    func contradictions(_ answers: [String: String]) -> [Issue] {
        decode(call("contradictions", [encode(answers)]), as: [Issue].self) ?? []
    }

    func audit(fields: [FormField], answers: [String: String], fees: [Fee], totals: PrivacyTotals) -> AuditResult? {
        struct Args: Encodable { let fields: [EngineField]; let answers: [String: String]; let fees: [Fee]; let privacyTotals: PrivacyTotals }
        let args = Args(fields: fields.map(\.engineView), answers: answers, fees: fees, privacyTotals: totals)
        return decode(call("audit", [encode(args)]), as: AuditResult.self)
    }
}

struct PromptBox: Decodable { let prompt: String }
struct GuideNote: Decodable { let note: String?; let mistake: String? }
struct GuideJSON: Decodable { let fields: [String: GuideNote] }

struct CleanCheck: Decodable {
    struct Hit: Decodable { let type: String; let snippet: String }
    let clean: Bool
    let found: [Hit]
    let bytes: Int
}

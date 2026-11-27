import Foundation
import FirebaseAILogic

/// Hybrid inference router for Apple platforms. Mirrors src/engine/ai.js on the web.
///
/// Policy, in order:
///  1. Prompts are built ONLY from masked field context (JS engine, same code as the web).
///  2. assertClean() runs on the final prompt. Anything found => BLOCKED, deterministic fallback.
///  3. Strict privacy => Apple on-device model only. Not available => rules only, nothing sent.
///  4. Language the on-device model handles => hybrid: Apple Foundation Models first, Gemini fallback.
///  5. Any other language => Gemini in the cloud, still with the masked prompt.
/// The actual route is read back from the response and written to the privacy log.
@MainActor
@Observable
final class AIRouter {
    enum Route: String { case onDevice = "On this device", cloud = "Cloud · masked", rules = "Rules only", blocked = "Blocked" }

    struct Entry: Identifiable {
        let id = UUID()
        let date = Date()
        let task: String
        let route: Route
        let asked: String
        let source: String
        let bytes: Int
        let payload: String
        let note: String
    }

    static let cloudModelName = "gemini-3.5-flash-lite"
    static let onDeviceSource = "apple-foundation-models-system-language-model"
    /// Languages we route to the Apple on-device model first. Others go to Gemini (masked).
    static let onDeviceLanguages: Set<String> = ["English", "Spanish", "French", "German", "Italian", "Portuguese", "Japanese", "Korean", "Chinese"]
    static let languages = ["English", "Spanish", "French", "German", "Portuguese", "Japanese", "Chinese", "Hindi", "Arabic", "Vietnamese", "Tagalog", "Swahili"]

    var strictPrivacy = false
    var simulateNoOnDevice = false
    private(set) var log: [Entry] = []

    private let ai = FirebaseAI.firebaseAI(backend: .googleAI())

    var onDeviceReady: Bool { FirebaseAI.SystemLanguageModel.default.isAvailable && !simulateNoOnDevice }

    var onDeviceStatus: String {
        if simulateNoOnDevice { return "Simulating a device without Apple Intelligence" }
        switch FirebaseAI.SystemLanguageModel.default.availability {
        case .available: return "Apple Intelligence on-device model ready"
        case .unavailable(.deviceNotEligible): return "This device can't run Apple Intelligence"
        case .unavailable(.appleIntelligenceNotEnabled): return "Turn on Apple Intelligence in Settings"
        case .unavailable(.modelNotReady): return "Apple's on-device model is still downloading"
        default: return "On-device model unavailable"
        }
    }

    var totals: PrivacyTotals {
        let ai = log.filter { $0.route == .onDevice || $0.route == .cloud }
        return PrivacyTotals(sensitiveSent: 0, requests: ai.count, on_device: ai.filter { $0.route == .onDevice }.count)
    }

    /// Returns the model's text, or nil when the caller should use its deterministic fallback.
    func run(task: String, prompt: String, rawValues: [String], lang: String) async -> (text: String?, route: Route) {
        let gate = Engine.shared.assertClean(prompt, rawValues: rawValues)
        guard gate.clean else {
            record(task, .blocked, asked: "—", source: "—", bytes: 0, payload: "(not sent)",
                   note: "Firewall found \(gate.found.map(\.type).joined(separator: ", ")). Request stopped on this device.")
            return (nil, .blocked)
        }

        let langOnDevice = Self.onDeviceLanguages.contains(lang)
        do {
            if strictPrivacy {
                guard onDeviceReady else {
                    record(task, .rules, asked: "ONLY_ON_DEVICE", source: "—", bytes: 0, payload: "(not sent)",
                           note: "Strict privacy mode: cloud refused and no on-device model, so the built-in guide answered.")
                    return (nil, .rules)
                }
                let text = try await onDevice(prompt)
                record(task, .onDevice, asked: "ONLY_ON_DEVICE", source: Self.onDeviceSource, bytes: gate.bytes, payload: prompt,
                       note: "Strict privacy mode: Apple Foundation Models on this device.")
                return (text, .onDevice)
            }
            if simulateNoOnDevice || !langOnDevice {
                let text = try await cloud(prompt)
                record(task, .cloud, asked: "ONLY_IN_CLOUD", source: Self.cloudModelName, bytes: gate.bytes, payload: prompt,
                       note: simulateNoOnDevice ? "Demo switch: no on-device model, so Gemini answered with the masked prompt."
                                                : "\(lang) is not handled on this device yet, so Gemini answered with the masked prompt.")
                return (text, .cloud)
            }
            let (text, source) = try await hybrid(prompt)
            let local = source.contains("apple-foundation")
            record(task, local ? .onDevice : .cloud, asked: "PREFER_ON_DEVICE", source: source, bytes: gate.bytes, payload: prompt,
                   note: local ? "Apple Foundation Models answered on this device." : "On-device model not available here: fell back to Gemini with masked text.")
            return (text, local ? .onDevice : .cloud)
        } catch {
            record(task, .rules, asked: strictPrivacy ? "ONLY_ON_DEVICE" : "PREFER_ON_DEVICE", source: "error", bytes: 0, payload: "(no answer)",
                   note: "Model error (\(error.localizedDescription)). The built-in guide answered instead.")
            return (nil, .rules)
        }
    }

    // MARK: Firebase AI Logic sessions (one fresh session per single-turn request)

    private func onDevice(_ prompt: String) async throws -> String {
        let session = ai.generativeModelSession(model: FirebaseAI.SystemLanguageModel.default)
        return try await session.respond(to: prompt).content
    }

    private func cloud(_ prompt: String) async throws -> String {
        let session = ai.generativeModelSession(model: ai.geminiModel(name: Self.cloudModelName))
        return try await session.respond(to: prompt).content
    }

    /// Apple Foundation Models first, Gemini in the cloud as the fallback.
    private func hybrid(_ prompt: String) async throws -> (String, String) {
        let session = ai.generativeModelSession(
            model: .hybridModel(primary: FirebaseAI.SystemLanguageModel.default,
                                secondary: ai.geminiModel(name: Self.cloudModelName)))
        let response = try await session.respond(to: prompt)
        // modelVersion is "apple-foundation-models-system-language-model" when the on-device model answered.
        let source = "\(response.rawResponse.modelVersion ?? Self.cloudModelName)"
        return (response.content, source)
    }

    private func record(_ task: String, _ route: Route, asked: String, source: String, bytes: Int, payload: String, note: String) {
        log.insert(Entry(task: task, route: route, asked: asked, source: source, bytes: bytes, payload: payload, note: note), at: 0)
    }
}

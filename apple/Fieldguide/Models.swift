import Foundation

/// One question on a paper form, as read by Vision and matched to a template.
struct FormField: Identifiable, Hashable {
    var id: String { key }
    var key: String
    var label: String
    var help: String = ""
    var type: String = "text"          // text, date, number, select, radio, textarea
    var required = false
    var section = ""
    var choices: [Choice] = []
    /// Exactly what is written on the paper (shown to the user).
    var value: String = ""
    var dateOrder = "DMY"

    /// What the rules read: ISO dates, option codes, plain numbers.
    var normalized: String {
        let v = value.trimmingCharacters(in: .whitespacesAndNewlines)
        switch type {
        case "date": return FormParser.isoDate(v, order: dateOrder) ?? v
        case "number": return v.filter { $0.isNumber || $0 == "." }
        case "select", "radio": return FormParser.bestChoice(v, in: choices)?.value ?? v.lowercased()
        default: return v
        }
    }

    /// The object handed to the JS engine. Labels are scrubbed and values reduced to shapes there.
    var engineView: EngineField {
        EngineField(key: key, label: label, help: help, type: type == "number" || type == "date" ? "text" : type,
                    required: required, options: choices.map(\.text), section: section, value: normalized)
    }
}

struct Choice: Codable, Hashable { let text: String; let value: String }

struct EngineField: Codable { let key, label, help, type: String; let required: Bool; let options: [String]; let section, value: String }

struct Fee: Codable, Hashable, Identifiable {
    var id: String { label }
    var label: String
    var amount: Double
    var checked: Bool
}

struct Issue: Decodable, Identifiable, Hashable {
    let id: String
    let severity: String       // block | review
    let kind: String
    let title: String
    let detail: String
    let fields: [String]
    let why: String
}

struct AuditItem: Decodable, Identifiable, Hashable {
    let id: String
    let label: String
    let status: String         // ok | review | block
    let detail: String
    let basis: String?
}

struct AuditResult: Decodable {
    let verdict: String        // clear | review | block
    let items: [AuditItem]
    let contradictions: [Issue]
}

struct PrivacyTotals: Encodable {
    let sensitiveSent: Int
    let requests: Int
    let on_device: Int
}

struct Explanation: Decodable, Hashable {
    var plain: String
    var why: String
    var mistake: String
    var check: String
}

/// Form template: printed labels → field keys, types and choices.
struct FormTemplate: Decodable {
    struct Field: Decodable {
        let key: String
        let label: String
        let type: String
        let required: Bool
        let help: String?
        let section: String?
        let choices: [Choice]?
    }
    let id: String
    let title: String
    let detect: [String]
    let dateOrder: String
    let fields: [Field]

    static let all: [FormTemplate] = {
        ["examplia-ev1"].compactMap { name in
            guard let url = Bundle.main.url(forResource: name, withExtension: "json"),
                  let data = try? Data(contentsOf: url) else { return nil }
            return try? JSONDecoder().decode(FormTemplate.self, from: data)
        }
    }()
}

struct ParsedForm {
    var title: String
    var templateID: String?
    var fields: [FormField]
    var fees: [Fee]
    var declarationTicked: Bool?
    var rawLines: [String]
}

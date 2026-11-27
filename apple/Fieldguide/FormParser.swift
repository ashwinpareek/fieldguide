import Foundation

/// Turns OCR rows into form fields. Deterministic: no model involved.
/// Known forms use a template (printed label → key/type/choices). Unknown forms still work:
/// every "Label: value" row becomes a field that can be explained and protected.
enum FormParser {
    static func parse(_ lines: [String]) -> ParsedForm {
        let joined = lines.joined(separator: "\n").uppercased()
        let template = FormTemplate.all.first { t in t.detect.allSatisfy { joined.contains($0.uppercased()) } }

        var fields: [FormField] = template?.fields.map {
            FormField(key: $0.key, label: $0.label, help: $0.help ?? "", type: $0.type, required: $0.required,
                      section: $0.section ?? "", choices: $0.choices ?? [], value: "", dateOrder: template?.dateOrder ?? "DMY")
        } ?? []
        var matched = Set<String>()
        var fees: [Fee] = []
        var declaration: Bool?
        var section = ""

        for raw in lines {
            var line = raw.trimmingCharacters(in: .whitespaces)
            line = line.replacingOccurrences(of: #"^\(?\d{1,2}\s*[.)]\s*"#, with: "", options: .regularExpression)
            guard !line.isEmpty else { continue }

            // Checkboxes: "[X] something", "[ ] something"
            if let m = line.firstMatch(of: #/^[\[\(|]\s*([xX✓✔×]?)\s*[\]\)|]\s*(.+)$/#) {
                let ticked = !m.1.isEmpty
                let rest = String(m.2)
                if rest.lowercased().contains("declare") { declaration = ticked; continue }
                if let amount = rest.firstMatch(of: #/(?:USD|US\$|\$|EUR|€|GBP|£)\s*([\d,]+(?:\.\d+)?)/#) {
                    let label = rest.replacingOccurrences(of: #"\s*\(recommended\)"#, with: "", options: .regularExpression)
                    fees.append(Fee(label: label, amount: Double(amount.1.replacingOccurrences(of: ",", with: "")) ?? 0, checked: ticked))
                }
                continue
            }

            // Section headings like "C. YOUR JOURNEY"
            if line == line.uppercased(), line.count < 40, !line.contains(":") {
                section = line.replacingOccurrences(of: #"^[A-Z]\.\s*"#, with: "", options: .regularExpression).capitalized
                continue
            }

            guard let colon = line.firstIndex(where: { $0 == ":" || $0 == "：" }) else { continue }
            let labelPart = String(line[..<colon]).trimmingCharacters(in: .whitespaces)
            let valuePart = String(line[line.index(after: colon)...]).trimmingCharacters(in: .whitespaces)
                .replacingOccurrences(of: #"^_+$"#, with: "", options: .regularExpression)
            guard labelPart.count >= 3 else { continue }

            if template != nil {
                let best = fields.indices
                    .filter { !matched.contains(fields[$0].key) }
                    .map { ($0, similarity(labelPart, fields[$0].label)) }
                    .max { $0.1 < $1.1 }
                if let best, best.1 >= 0.72 {
                    let i = best.0
                    fields[i].value = valuePart
                    matched.insert(fields[i].key)
                }
            } else if !labelPart.lowercased().hasPrefix("signature") {
                let key = slug(labelPart)
                guard !fields.contains(where: { $0.key == key }) else { continue }
                fields.append(FormField(key: key, label: labelPart, type: isoDate(valuePart, order: "DMY") != nil ? "date" : "text",
                                        required: labelPart.contains("*"), section: section, value: valuePart))
            }
        }
        let title = template?.title ?? lines.first(where: { $0.count > 6 }) ?? "Your form"
        return ParsedForm(title: title, templateID: template?.id, fields: fields, fees: fees, declarationTicked: declaration, rawLines: lines)
    }

    // MARK: Helpers

    static func normalize(_ s: String) -> String {
        s.lowercased().unicodeScalars.filter { CharacterSet.alphanumerics.contains($0) || $0 == " " }
            .map(String.init).joined().split(separator: " ").joined(separator: " ")
    }

    static func slug(_ s: String) -> String { normalize(s).replacingOccurrences(of: " ", with: "_") }

    /// 0...1, Levenshtein ratio on normalized text (OCR-tolerant).
    static func similarity(_ a: String, _ b: String) -> Double {
        let x = Array(normalize(a)), y = Array(normalize(b))
        if x.isEmpty || y.isEmpty { return 0 }
        if x == y { return 1 }
        var prev = Array(0...y.count), cur = Array(repeating: 0, count: y.count + 1)
        for i in 1...x.count {
            cur[0] = i
            for j in 1...y.count {
                cur[j] = min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (x[i - 1] == y[j - 1] ? 0 : 1))
            }
            swap(&prev, &cur)
        }
        return 1 - Double(prev[y.count]) / Double(max(x.count, y.count))
    }

    static func bestChoice(_ text: String, in choices: [Choice]) -> Choice? {
        guard !text.isEmpty else { return nil }
        let scored = choices.map { ($0, similarity(text, $0.text)) }.max { $0.1 < $1.1 }
        if let scored, scored.1 >= 0.6 { return scored.0 }
        return choices.first { normalize(text).contains(normalize($0.text)) || normalize($0.text).contains(normalize(text)) }
    }

    /// "05/03/2027" (DMY) → "2027-03-05". Also accepts "5 Mar 2027" and ISO.
    static func isoDate(_ text: String, order: String) -> String? {
        let t = text.trimmingCharacters(in: .whitespaces)
        if t.wholeMatch(of: #/\d{4}-\d{2}-\d{2}/#) != nil { return t }
        if let m = t.wholeMatch(of: #/(\d{1,2})\s*[\/.\-]\s*(\d{1,2})\s*[\/.\-]\s*(\d{2,4})/#) {
            var a = Int(m.1)!, b = Int(m.2)!, y = Int(m.3)!
            if y < 100 { y += y > 40 ? 1900 : 2000 }
            if order == "MDY" { swap(&a, &b) }
            guard (1...31).contains(a), (1...12).contains(b) else { return nil }
            return String(format: "%04d-%02d-%02d", y, b, a)
        }
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_US_POSIX")
        for format in ["d MMM yyyy", "d MMMM yyyy", "MMM d, yyyy", "MMMM d, yyyy"] {
            f.dateFormat = format
            if let d = f.date(from: t) { f.dateFormat = "yyyy-MM-dd"; return f.string(from: d) }
        }
        return nil
    }
}

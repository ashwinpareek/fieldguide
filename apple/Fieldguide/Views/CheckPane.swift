import SwiftUI

/// "Check before I send": deterministic rules from the shared engine. No AI decides anything here.
struct CheckPane: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                if let audit = model.audit {
                    Stamp(verdict: audit.verdict)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 6)
                        .transition(.scale(scale: 2.4).combined(with: .opacity))

                    ForEach(audit.contradictions) { IssueCard(issue: $0) }

                    VStack(alignment: .leading, spacing: 12) {
                        ForEach(audit.items) { AuditRow(item: $0) }
                    }
                    .paperCard()
                } else {
                    VStack(alignment: .leading, spacing: 10) {
                        Text("Check before you send").font(Theme.serif(24, .bold))
                        Text("Fieldguide compares your answers with each other, checks the fees against the official schedule and makes sure nothing personal left this device. Rules decide; AI only explains.")
                            .font(Theme.sans(14)).foregroundStyle(Theme.ink.opacity(0.75))
                        Button { model.runAudit() } label: { Label("Check my form", systemImage: "checkmark.seal") }
                            .buttonStyle(InkButton(color: Theme.red))
                            .padding(.top, 4)
                    }
                    .paperCard(22)
                }

                FeesAndDeclaration()
            }
            .padding(.horizontal, 20).padding(.bottom, 30)
            .frame(maxWidth: 760)
            .frame(maxWidth: .infinity)
        }
    }
}

struct Stamp: View {
    let verdict: String
    var body: some View {
        let (text, color): (String, Color) = switch verdict {
        case "block": ("NOT READY TO SEND", Theme.red)
        case "review": ("CHECK THESE FIRST", Color.orange)
        default: ("READY TO SEND", Theme.green)
        }
        Text(text)
            .font(.system(size: 30, weight: .black, design: .monospaced))
            .tracking(2)
            .foregroundStyle(color)
            .padding(.horizontal, 22).padding(.vertical, 12)
            .overlay(RoundedRectangle(cornerRadius: 6).stroke(color, lineWidth: 4))
            .overlay(RoundedRectangle(cornerRadius: 3).stroke(color.opacity(0.6), lineWidth: 1.5).padding(5))
            .rotationEffect(.degrees(-6))
            .opacity(0.9)
            .accessibilityLabel(text)
    }
}

struct IssueCard: View {
    let issue: Issue
    @State private var showWhy = false
    var body: some View {
        let color = issue.severity == "block" ? Theme.red : Color.orange
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Chip(text: issue.kind, color: color, filled: true)
                Spacer()
                Button(showWhy ? "Hide why" : "Why flagged") { withAnimation { showWhy.toggle() } }
                    .buttonStyle(.plain).font(Theme.sans(12, .semibold)).foregroundStyle(Theme.green)
            }
            Text(issue.title).font(Theme.serif(19, .bold))
            Text(issue.detail).font(Theme.sans(15)).fixedSize(horizontal: false, vertical: true)
            if showWhy {
                Text(issue.why).font(Theme.mono(12)).foregroundStyle(Theme.ink.opacity(0.7))
            }
        }
        .paperCard()
        .overlay(alignment: .leading) { Rectangle().fill(color).frame(width: 4).padding(.vertical, 1) }
    }
}

struct AuditRow: View {
    let item: AuditItem
    var body: some View {
        let (icon, color): (String, Color) = switch item.status {
        case "block": ("xmark.octagon.fill", Theme.red)
        case "review": ("exclamationmark.triangle.fill", Color.orange)
        default: ("checkmark.circle.fill", Theme.green)
        }
        HStack(alignment: .top, spacing: 10) {
            Image(systemName: icon).foregroundStyle(color).font(.system(size: 18))
            VStack(alignment: .leading, spacing: 3) {
                Text(item.label).font(Theme.sans(15, .semibold))
                Text(item.detail).font(Theme.sans(13)).foregroundStyle(Theme.ink.opacity(0.8)).fixedSize(horizontal: false, vertical: true)
                if let basis = item.basis, !basis.isEmpty {
                    Text("Basis: \(basis)").font(Theme.mono(11)).foregroundStyle(Theme.ink.opacity(0.5))
                }
            }
        }
    }
}

struct FeesAndDeclaration: View {
    @Environment(AppModel.self) private var model
    var body: some View {
        if let form = model.form, !form.fees.isEmpty || form.declarationTicked != nil {
            VStack(alignment: .leading, spacing: 10) {
                Text("ON YOUR PAPER").font(Theme.sans(11, .bold)).tracking(1.2).foregroundStyle(Theme.ink.opacity(0.55))
                ForEach(form.fees) { fee in
                    Button { model.toggleFee(fee) } label: {
                        HStack(alignment: .top) {
                            Image(systemName: fee.checked ? "checkmark.square.fill" : "square")
                            Text(fee.label).font(Theme.sans(14)).multilineTextAlignment(.leading)
                            Spacer()
                        }
                    }.buttonStyle(.plain)
                }
                if let ticked = form.declarationTicked {
                    Button { model.toggleDeclaration() } label: {
                        HStack {
                            Image(systemName: ticked ? "checkmark.square.fill" : "square")
                            Text("I declare that the information given is true and complete.").font(Theme.sans(14))
                            Spacer()
                        }
                    }.buttonStyle(.plain)
                }
                Text("Untick an optional extra or tick the declaration, then check again.")
                    .font(Theme.sans(12)).foregroundStyle(Theme.ink.opacity(0.55))
            }
            .paperCard()
        }
    }
}

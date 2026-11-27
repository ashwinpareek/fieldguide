import SwiftUI

/// "What left this device": every AI request, where it ran and the exact text that was sent.
struct PrivacyPane: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        let log = model.router.log
        let onDevice = log.filter { $0.route == .onDevice }.count
        let cloud = log.filter { $0.route == .cloud }.count
        let blocked = log.filter { $0.route == .blocked }.count
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                HStack(spacing: 10) {
                    Tally(n: onDevice, label: "on this device", color: Theme.green)
                    Tally(n: cloud, label: "cloud, masked", color: Theme.blue)
                    Tally(n: blocked, label: "blocked", color: Theme.red)
                    Tally(n: 0, label: "personal answers sent", color: Theme.ink)
                }
                StatusLine()
                if log.isEmpty {
                    Text("Nothing has been asked yet. Turn on Plain words or tap a question, then come back here to see exactly what was sent and where it ran.")
                        .font(Theme.sans(14)).foregroundStyle(Theme.ink.opacity(0.7)).paperCard()
                }
                ForEach(log) { LogRow(entry: $0) }
            }
            .padding(.horizontal, 20).padding(.bottom, 30)
            .frame(maxWidth: 760)
            .frame(maxWidth: .infinity)
        }
    }
}

struct Tally: View {
    let n: Int, label: String, color: Color
    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text("\(n)").font(Theme.serif(28, .bold)).foregroundStyle(color).contentTransition(.numericText())
            Text(label).font(Theme.sans(11)).foregroundStyle(Theme.ink.opacity(0.65)).lineLimit(2)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .paperCard(12)
    }
}

struct LogRow: View {
    let entry: AIRouter.Entry
    @State private var open = false
    var body: some View {
        let color: Color = switch entry.route {
        case .onDevice: Theme.green
        case .cloud: Theme.blue
        case .blocked: Theme.red
        case .rules: Theme.ink
        }
        VStack(alignment: .leading, spacing: 6) {
            HStack {
                Chip(text: entry.route.rawValue, color: color, filled: true)
                Text(entry.task).font(Theme.sans(14, .semibold)).lineLimit(1)
                Spacer()
                Text(entry.date, style: .time).font(Theme.mono(11)).foregroundStyle(Theme.ink.opacity(0.5))
            }
            Text(entry.note).font(Theme.sans(13)).foregroundStyle(Theme.ink.opacity(0.8))
            Text("Asked Firebase AI Logic: \(entry.asked) · answered by \(entry.source) · \(entry.bytes) bytes")
                .font(Theme.mono(11)).foregroundStyle(Theme.ink.opacity(0.55))
            Button(open ? "Hide what was sent" : "Show exactly what was sent") { withAnimation { open.toggle() } }
                .buttonStyle(.plain).font(Theme.sans(12, .semibold)).foregroundStyle(Theme.green)
            if open {
                Text(entry.payload)
                    .font(Theme.mono(11))
                    .textSelection(.enabled)
                    .padding(10)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(Theme.ink.opacity(0.05), in: RoundedRectangle(cornerRadius: 4))
            }
        }
        .paperCard(14)
    }
}

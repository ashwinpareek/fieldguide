import SwiftUI
import PhotosUI
import UniformTypeIdentifiers

struct RootView: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        ZStack {
            Theme.paperDeep.ignoresSafeArea()
            switch model.stage {
            case .home: HomeView().transition(.opacity)
            case .reading: ReadingView().transition(.opacity)
            case .form: FormScreen().transition(.move(edge: .bottom).combined(with: .opacity))
            }
        }
        .foregroundStyle(Theme.ink)
        .alert("Couldn't read that", isPresented: Binding(get: { model.error != nil }, set: { if !$0 { model.error = nil } })) {
            Button("OK") { model.error = nil }
        } message: { Text(model.error ?? "") }
    }
}

// MARK: Home

struct HomeView: View {
    @Environment(AppModel.self) private var model
    @State private var appeared = false
    @State private var showImporter = false
    @State private var photo: PhotosPickerItem?
    #if os(iOS)
    @State private var showScanner = false
    #endif

    var body: some View {
        ScrollView {
            VStack(spacing: 28) {
                PaperStack(appeared: appeared)
                    .frame(height: 230)
                    .padding(.top, 36)

                VStack(spacing: 10) {
                    Text("Fieldguide").font(Theme.serif(46, .bold))
                    Text("A safety check for forms that matter.")
                        .font(Theme.serif(20, .regular)).italic()
                    Text("Photograph a paper form. Fieldguide reads it on this device, explains every question in plain words, keeps your personal details private and catches mistakes before you send it.")
                        .font(Theme.sans(15)).multilineTextAlignment(.center).foregroundStyle(Theme.ink.opacity(0.75))
                        .frame(maxWidth: 520)
                }

                VStack(spacing: 12) {
                    Button { model.loadSample() } label: {
                        Label("Try the sample visa form", systemImage: "doc.text.magnifyingglass").frame(maxWidth: 320)
                    }.buttonStyle(InkButton(color: Theme.green))

                    #if os(iOS)
                    if DocumentScanner.isSupported {
                        Button { showScanner = true } label: {
                            Label("Scan a paper form", systemImage: "camera.viewfinder").frame(maxWidth: 320)
                        }.buttonStyle(InkButton(filled: false))
                    }
                    #endif

                    PhotosPicker(selection: $photo, matching: .images) {
                        Label("Choose a photo", systemImage: "photo").frame(maxWidth: 320)
                    }.buttonStyle(InkButton(filled: false))

                    Button { showImporter = true } label: {
                        Label("Open an image or PDF", systemImage: "folder").frame(maxWidth: 320)
                    }.buttonStyle(InkButton(filled: false))
                }

                StatusLine().padding(.bottom, 30)
            }
            .padding(.horizontal, 24)
            .frame(maxWidth: .infinity)
        }
        .onAppear { withAnimation(.spring(response: 0.9, dampingFraction: 0.75).delay(0.1)) { appeared = true } }
        .fileImporter(isPresented: $showImporter, allowedContentTypes: [.image, .pdf]) { result in
            guard case .success(let url) = result else { return }
            let scoped = url.startAccessingSecurityScopedResource()
            defer { if scoped { url.stopAccessingSecurityScopedResource() } }
            if let img = OCR.image(at: url) { Task { await model.read(img) } } else { model.error = "That file isn't an image or PDF I can read." }
        }
        .onChange(of: photo) { _, item in
            guard let item else { return }
            Task {
                if let data = try? await item.loadTransferable(type: Data.self), let img = OCR.image(from: data) { await model.read(img) }
                else { model.error = "Couldn't open that photo." }
                photo = nil
            }
        }
        #if os(iOS)
        .sheet(isPresented: $showScanner) {
            DocumentScanner { img in showScanner = false; if let img { Task { await model.read(img) } } }
                .ignoresSafeArea()
        }
        #endif
    }
}

/// Three sheets that drift in and settle into a stack (echo of the website's hero).
struct PaperStack: View {
    let appeared: Bool
    var body: some View {
        ZStack {
            ForEach(0..<3, id: \.self) { i in
                let d = Double(2 - i)
                RoundedRectangle(cornerRadius: 4)
                    .fill(Theme.paper)
                    .overlay(alignment: .topLeading) { SheetLines(highlight: i == 2).padding(16) }
                    .overlay(RoundedRectangle(cornerRadius: 4).stroke(Theme.ink.opacity(0.25), lineWidth: 1))
                    .frame(width: 170, height: 220)
                    .shadow(color: Theme.ink.opacity(0.12), radius: 8, y: 5)
                    .rotationEffect(.degrees(appeared ? (d - 1) * 5 : (d - 1) * 28))
                    .offset(x: appeared ? (d - 1) * 16 : (d - 1) * 160, y: appeared ? d * -4 : -60 + d * 30)
                    .opacity(appeared ? 1 : 0)
            }
        }
    }
}

struct SheetLines: View {
    var highlight = false
    var body: some View {
        VStack(alignment: .leading, spacing: 11) {
            RoundedRectangle(cornerRadius: 1).fill(Theme.ink).frame(width: 90, height: 7)
            ForEach(0..<7, id: \.self) { i in
                HStack(spacing: 6) {
                    RoundedRectangle(cornerRadius: 1).fill(Theme.ink.opacity(0.45)).frame(width: CGFloat([42, 60, 34, 52, 46, 38, 56][i]), height: 4)
                    RoundedRectangle(cornerRadius: 1).fill(Theme.blue.opacity(0.7)).frame(width: CGFloat([40, 26, 50, 30, 44, 20, 32][i]), height: 4)
                        .background(highlight && i == 4 ? Theme.yellow.opacity(0.8) : .clear)
                }
            }
        }
    }
}

struct StatusLine: View {
    @Environment(AppModel.self) private var model
    var body: some View {
        HStack(spacing: 8) {
            Circle().fill(model.router.onDeviceReady ? Theme.green : Theme.red.opacity(0.8)).frame(width: 8, height: 8)
            Text(model.router.onDeviceStatus).font(Theme.mono(12))
        }
        .padding(.horizontal, 12).padding(.vertical, 6)
        .background(Theme.paper, in: Capsule())
        .overlay(Capsule().stroke(Theme.rule))
    }
}

// MARK: Reading (on-device OCR)

struct ReadingView: View {
    @Environment(AppModel.self) private var model
    @State private var sweep = false

    var body: some View {
        VStack(spacing: 22) {
            if let img = model.image {
                Image(decorative: img, scale: 1)
                    .resizable().scaledToFit()
                    .frame(maxWidth: 380, maxHeight: 520)
                    .overlay {
                        GeometryReader { geo in
                            LinearGradient(colors: [Theme.green.opacity(0), Theme.green.opacity(0.35), Theme.green.opacity(0)], startPoint: .top, endPoint: .bottom)
                                .frame(height: 70)
                                .overlay(Rectangle().fill(Theme.green).frame(height: 2))
                                .offset(y: sweep ? geo.size.height - 35 : -35)
                        }
                        .clipped()
                    }
                    .paperCard(6)
            }
            VStack(spacing: 6) {
                Text("Reading the form on this device").font(Theme.serif(22))
                Text("Apple Vision · nothing is uploaded").font(Theme.mono(12)).foregroundStyle(Theme.green)
            }
        }
        .padding(30)
        .onAppear { withAnimation(.easeInOut(duration: 1.1).repeatForever(autoreverses: true)) { sweep = true } }
    }
}

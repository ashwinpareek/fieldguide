import SwiftUI
import FirebaseCore
import FirebaseAppCheck

@main
struct FieldguideApp: App {
    @State private var model: AppModel

    init() {
        // App Check must be set up before FirebaseApp.configure(). Firebase AI Logic enforces it.
        #if DEBUG
        AppCheck.setAppCheckProviderFactory(AppCheckDebugProviderFactory())
        #else
        AppCheck.setAppCheckProviderFactory(AppAttestFactory())
        #endif
        FirebaseApp.configure()
        _model = State(initialValue: AppModel())
    }

    var body: some Scene {
        WindowGroup {
            RootView()
                .environment(model)
                .tint(Theme.green)
                #if os(macOS)
                .frame(minWidth: 900, minHeight: 680)
                #endif
        }
    }
}

#if !DEBUG
/// Release builds attest with App Attest (iOS) / DeviceCheck fallback.
final class AppAttestFactory: NSObject, AppCheckProviderFactory {
    func createProvider(with app: FirebaseApp) -> AppCheckProvider? {
        #if os(iOS)
        return AppAttestProvider(app: app)
        #else
        return DeviceCheckProvider(app: app)
        #endif
    }
}
#endif

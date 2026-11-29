import SwiftUI

@main
struct Bulls2BearApp: App {
    @Environment(\.scenePhase) private var scenePhase

    var body: some Scene {
        WindowGroup {
            RootView()
                .onAppear { ContentShield.shared.start() }
        }
        .onChange(of: scenePhase) { phase in
            // Hide lessons in the app switcher preview, like the Android app.
            ContentShield.shared.setBackgrounded(phase != .active)
        }
    }
}

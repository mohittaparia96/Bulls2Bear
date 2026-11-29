import SwiftUI
import UIKit

/// Protects paid video:
/// - while the screen is being recorded or mirrored (AirPlay / cable), the app is covered by a notice;
/// - in the app switcher, a branded cover replaces the page preview.
/// iOS doesn't let apps block screenshots; recordings are what the shield stops.
@MainActor
final class ContentShield {
    static let shared = ContentShield()

    private var window: UIWindow?
    private var started = false
    private var backgrounded = false

    func start() {
        guard !started else { return }
        started = true
        NotificationCenter.default.addObserver(
            forName: UIScreen.capturedDidChangeNotification, object: nil, queue: .main
        ) { [weak self] _ in
            Task { @MainActor in self?.update() }
        }
        update()
    }

    func setBackgrounded(_ value: Bool) {
        backgrounded = value
        update()
    }

    private var activeScene: UIWindowScene? {
        let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
        return scenes.first(where: { $0.activationState == .foregroundActive }) ?? scenes.first
    }

    private func update() {
        let recording = activeScene?.screen.isCaptured ?? false
        if recording {
            show(.recording)
        } else if backgrounded {
            show(.privacy)
        } else {
            window?.isHidden = true
            window = nil
        }
    }

    private func show(_ reason: ShieldView.Reason) {
        guard let scene = activeScene else { return }
        let host = UIHostingController(rootView: ShieldView(reason: reason))
        host.view.backgroundColor = .clear
        let shieldWindow = window ?? UIWindow(windowScene: scene)
        shieldWindow.windowLevel = .alert + 1
        shieldWindow.rootViewController = host
        shieldWindow.isHidden = false
        window = shieldWindow
    }
}

struct ShieldView: View {
    enum Reason { case recording, privacy }
    let reason: Reason

    var body: some View {
        ZStack {
            Color("LaunchBackground").ignoresSafeArea()
            VStack(spacing: 14) {
                Image("LaunchLogo")
                    .resizable()
                    .scaledToFit()
                    .frame(width: 150, height: 150)
                if reason == .recording {
                    Text("Screen recording isn't allowed")
                        .font(.headline)
                        .foregroundStyle(.white)
                    Text("Stop recording or mirroring to continue learning.")
                        .font(.subheadline)
                        .foregroundStyle(.white.opacity(0.7))
                        .multilineTextAlignment(.center)
                }
            }
            .padding(32)
        }
    }
}

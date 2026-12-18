// iPhone only: the Mac app runs without it (Safari.swift's Mac module answers in its place).
#if os(iOS)

import StoreKit
import UIKit

/// The App Clip an invitation link opens on a phone without Innkeep
/// (https://www.innkeep.club/join?token=…): Exact builds it from the same
/// executable under the bundle id `club.innkeep.main.Clip`, so the app asks
/// here which copy it is. In the clip, the App Store's own overlay offers the
/// full app once the person has joined, or when they ask for it (Apple, HIG
/// "App Clips": recommend the app at a natural pause, politely).
@MainActor
enum AppClip {
    /// Whether this copy is the App Clip. Only reads the bundle id, so any thread may ask
    /// (Safari.swift asks from the bridge's thread, not the main one).
    nonisolated static var running: Bool {
        Bundle.main.bundleIdentifier?.hasSuffix(".Clip") == true
    }

    /// Shows the App Store's overlay for the full app over the front scene. False where there is
    /// no clip or no scene to show it in.
    static func offerFullApp() -> Bool {
        guard running,
              let scene = UIApplication.shared.connectedScenes
                  .compactMap({ $0 as? UIWindowScene })
                  .first(where: { $0.activationState == .foregroundActive }) else { return false }
        let overlay = SKOverlay(configuration: SKOverlay.AppClipConfiguration(position: .bottom))
        overlay.present(in: scene)
        return true
    }
}

#endif

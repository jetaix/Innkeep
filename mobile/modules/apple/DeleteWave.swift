// iPhone only: the Mac app runs without it (Safari.swift's Mac module answers in its place).
#if os(iOS)

import SwiftUI
import UIKit

/// The colourful wave that runs over the screen when something is deleted,
/// as on the web (web/src/ui/delete-wave.ts). Two steps, asked through the
/// app's module (Safari.swift):
///
/// - `{ask: "wave-before"}`, as a deletion is sent: a picture of the screen as
///   it stands, the item still in it.
/// - `{ask: "wave"}`, once the server has deleted it: that picture is laid
///   over the screen, a second one is taken of the screen without the item,
///   and the wave carries the first into the second, up from the bottom where
///   the confirming button was. Then the pictures are taken away.
///
/// The wave is Distortion waves' SwiftUI port (DistortionWave.swift and the
/// files beside it). Its shaders are compiled on the build worker into
/// assets/delete-wave.metallib (.ci/prepare-native.sh, from
/// native/DistortionWaveShaders.metal): a build without that file, a scripted
/// drive, and a phone set to reduce motion show no wave.
enum DeleteWave {
    private static var before: UIImage?
    private static var beforeAt = Date.distantPast
    private static var overlay: UIWindow?

    /// A picture older than this is of another screen: no wave from it.
    private static let freshFor: TimeInterval = 20
    /// How long the screen is given to draw itself without the item.
    private static let settle: TimeInterval = 0.35

    static var available: Bool {
        WaveShaders.url != nil && !UIAccessibility.isReduceMotionEnabled
    }

    /// Takes the picture of the screen before the deletion. On the main thread.
    static func remember() {
        guard available, let window = appWindow() else { return }
        before = picture(of: window)
        beforeAt = Date()
    }

    /// Lays the picture over the screen and sends the wave. On the main thread.
    static func play() {
        guard available, let window = appWindow(), let scene = window.windowScene,
              let first = before, Date().timeIntervalSince(beforeAt) < freshFor else { return }
        before = nil
        overlay?.isHidden = true

        let stage = WaveStageModel(first: first)
        let frame = window.bounds
        let host = UIHostingController(rootView: WaveOverlayView(stage: stage, size: frame.size, done: { finish() }))
        host.view.backgroundColor = .clear
        host.view.isUserInteractionEnabled = false
        let cover = UIWindow(windowScene: scene)
        cover.frame = window.frame
        cover.windowLevel = .alert + 1
        cover.isUserInteractionEnabled = false
        cover.rootViewController = host
        cover.isHidden = false
        overlay = cover

        // The screen draws itself without the item under the cover, then is pictured again.
        DispatchQueue.main.asyncAfter(deadline: .now() + settle) {
            guard overlay === cover else { return }
            stage.second = picture(of: window)
            stage.revealed = true
        }
        // Taken away whatever happens: a wave that never says it ended leaves no cover.
        DispatchQueue.main.asyncAfter(deadline: .now() + settle + WaveOverlayView.style.duration + 1.5) {
            if overlay === cover { finish() }
        }
    }

    private static func finish() {
        overlay?.isHidden = true
        overlay = nil
    }

    /// The window the app draws in: the key one of the foreground scene, never the cover.
    private static func appWindow() -> UIWindow? {
        let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
        let scene = scenes.first { $0.activationState == .foregroundActive } ?? scenes.first
        let windows = scene?.windows.filter { $0 !== overlay && !$0.isHidden } ?? []
        return windows.first { $0.isKeyWindow } ?? windows.first
    }

    private static func picture(of window: UIWindow) -> UIImage {
        UIGraphicsImageRenderer(bounds: window.bounds).image { _ in
            window.drawHierarchy(in: window.bounds, afterScreenUpdates: false)
        }
    }
}

/// Where the shaders were compiled to, and their library.
enum WaveShaders {
    static let url = Bundle.main.url(forResource: "delete-wave", withExtension: "metallib", subdirectory: "assets")
        ?? Bundle.main.url(forResource: "delete-wave", withExtension: "metallib")
    static let library: ShaderLibrary = url.map { ShaderLibrary(url: $0) } ?? .default
}

/// The two pictures and which one shows.
final class WaveStageModel: ObservableObject {
    let first: UIImage
    @Published var second: UIImage?
    @Published var revealed = false

    init(first: UIImage) {
        self.first = first
    }
}

struct WaveOverlayView: View {
    @ObservedObject var stage: WaveStageModel
    let size: CGSize
    let done: () -> Void

    /// About 1.8 s from the first pull to clear edges, half the library's own: a deletion is quick.
    static let style: DistortionWaveStyle = {
        var style = DistortionWaveStyle(type: .vertical)
        style.anticipation = 0.3
        style.travel = 1.6
        style.rimFade = 1.6
        style.hairlineFade = 1.4
        style.particleLife = 1.3
        style.cornerRadius = 0
        return style
    }()

    var body: some View {
        // Up from the bottom of the screen, where a deletion is confirmed.
        let source = CGRect(x: size.width * 0.2, y: size.height - 96, width: size.width * 0.6, height: 52)
        DistortionWave(isRevealed: stage.revealed, source: source, style: Self.style, onFinish: done) {
            Image(uiImage: stage.first).resizable().frame(width: size.width, height: size.height)
        } revealed: {
            Image(uiImage: stage.second ?? stage.first).resizable().frame(width: size.width, height: size.height)
        }
        .frame(width: size.width, height: size.height)
        .ignoresSafeArea()
    }
}

#endif

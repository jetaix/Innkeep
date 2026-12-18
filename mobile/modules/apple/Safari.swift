#if os(iOS)

import AVFoundation
import AVKit
import Foundation
import StoreKit
import UIKit

/// What the app knows of the Safari extension it carries, for the setup
/// checklist: whether this build carries it at all (the signed builds do,
/// .ci/graft-safari.sh adds it), and when it last said it was on. The
/// extension's native half writes that moment in the App Group the two share
/// (safari/Innkeep/Shared (Extension)/SafariWebExtensionHandler.swift); iOS
/// itself does not say whether an extension is turned on.
///
/// It also runs the delete wave (DeleteWave.swift), and opens RevenueCat's
/// Customer Center (CustomerCenter.swift).
///
/// It also says whether this copy is the App Clip an invitation link opened
/// (`{ask: "clip"}`), and there offers the full app with the App Store's own
/// overlay (`{ask: "full-app"}`, AppClip.swift).
///
/// It also shows the way: `{ask: "guide"}` floats the short film of the steps
/// (assets/guide-<language>.mp4, made by tools/guide-video.mjs) in picture in
/// picture, then opens Safari under it.
final class Safari: ExactModule {
    /// The key the extension writes: seconds since 1970, as a number.
    private static let seenKey = "safari.seenAt"

    /// The app's one module, made as each session starts: it also keeps the
    /// app awake long enough to finish its writes when it leaves (Suspension.swift).
    required init(context: ExactModuleContext) {
        super.init(context: context)
        if !context.agent { Suspension.install() }
    }

    override func call(_ request: [String: Any]) -> [String: Any] {
        // A scripted drive has no Safari beside it.
        if context.agent { return ["carried": false, "seenAt": 0] }
        let appex = Bundle.main.builtInPlugInsURL?.appendingPathComponent("InnkeepSafari.appex")
        let carried = appex.map { FileManager.default.fileExists(atPath: $0.path) } ?? false
        guard carried,
              let group = Bundle.main.object(forInfoDictionaryKey: "ExactAppGroup") as? String,
              let shared = UserDefaults(suiteName: group) else {
            return ["carried": carried, "seenAt": 0]
        }
        return ["carried": true, "seenAt": shared.double(forKey: Self.seenKey)]
    }

    override func later(_ request: [String: Any], reply: ExactReply) {
        // The delete wave (DeleteWave.swift): a picture before the deletion, the wave after it.
        if let ask = request["ask"] as? String, ask == "wave-before" || ask == "wave" {
            guard !context.agent else { return reply.send(["ok": false]) }
            return DispatchQueue.main.async {
                if ask == "wave" { DeleteWave.play() } else { DeleteWave.remember() }
                reply.send(["ok": DeleteWave.available])
            }
        }
        // The App Clip: the same app under its own bundle id, `club.innkeep.main.Clip` (app.json `host.ios.appClip`).
        if request["ask"] as? String == "clip" {
            return reply.send(["clip": !context.agent && AppClip.running])
        }
        if request["ask"] as? String == "full-app" {
            guard !context.agent else { return reply.send(["ok": false]) }
            return DispatchQueue.main.async {
                MainActor.assumeIsolated { reply.send(["ok": AppClip.offerFullApp()]) }
            }
        }
        // RevenueCat's Customer Center (CustomerCenter.swift), answered once it is closed.
        if request["ask"] as? String == "customer-center" {
            guard !context.agent else { return reply.send(["ok": false, "error": ""]) }
            let key = request["key"] as? String ?? "", customer = request["customer"] as? String ?? ""
            let locale = request["locale"] as? String ?? "en"
            return DispatchQueue.main.async {
                MainActor.assumeIsolated {
                    CustomerCenter.show(key: key, customer: customer, locale: locale) { shown in
                        reply.send(["ok": shown, "error": ""])
                    }
                }
            }
        }
        guard request["ask"] as? String == "guide" else { return reply.send(call(request)) }
        // A scripted drive opens nothing: the view falls back on its own link.
        guard !context.agent, let page = (request["url"] as? String).flatMap(URL.init(string:)) else {
            return reply.send(["ok": false, "error": ""])
        }
        let language = request["locale"] as? String == "fr" ? "fr" : "en"
        let film = Bundle.main.url(forResource: "guide-\(language)", withExtension: "mp4", subdirectory: "assets")
        Guide.show(film: film, over: page) { opened in
            reply.send(["ok": opened, "error": ""])
        }
    }
}

/// The film of the steps, floating over Safari. One at a time: asking again
/// starts it over. It plays without sound, in a loop, until the host closes
/// its window or comes back to the app through it.
private final class Guide: NSObject, AVPictureInPictureControllerDelegate {
    private static var current: Guide?

    private let player: AVQueuePlayer
    private let looper: AVPlayerLooper
    private let stage = UIView(frame: CGRect(x: 0, y: 0, width: 2, height: 2))
    private let layer: AVPlayerLayer
    private var window: AVPictureInPictureController?
    private var ready: NSKeyValueObservation?
    private var page: URL?
    private var done: ((Bool) -> Void)?
    private var back: NSObjectProtocol?

    /// Floats `film` and opens `page` in Safari, in that order, so that the
    /// film is already there when Safari comes forward. Without the film, or
    /// where the phone has no picture in picture, Safari opens all the same.
    static func show(film: URL?, over page: URL, done: @escaping (Bool) -> Void) {
        current?.close()
        guard let film, AVPictureInPictureController.isPictureInPictureSupported(),
              let scene = UIApplication.shared.connectedScenes
                  .compactMap({ $0 as? UIWindowScene })
                  .first(where: { $0.activationState == .foregroundActive }),
              let front = scene.windows.first(where: \.isKeyWindow) ?? scene.windows.first else {
            return openSafari(page, done)
        }
        let guide = Guide(film: film, page: page, done: done)
        current = guide
        guide.start(in: front)
    }

    private init(film: URL, page: URL, done: @escaping (Bool) -> Void) {
        let item = AVPlayerItem(url: film)
        player = AVQueuePlayer()
        looper = AVPlayerLooper(player: player, templateItem: item)
        layer = AVPlayerLayer(player: player)
        self.page = page
        self.done = done
        super.init()
    }

    private func start(in front: UIWindow) {
        // Picture in picture is given only to an app whose audio session plays, even a silent film.
        let session = AVAudioSession.sharedInstance()
        try? session.setCategory(.playback, mode: .moviePlayback)
        try? session.setActive(true)
        player.isMuted = true
        // The player's picture must be on screen for the system to lift it: a picture under the
        // app's own views is not, and picture in picture is then never possible. Two points, on top.
        stage.isUserInteractionEnabled = false
        stage.isAccessibilityElement = false
        layer.frame = stage.bounds
        stage.layer.addSublayer(layer)
        front.addSubview(stage)
        // Should the system refuse to lift it here, it lifts a film that plays on screen as the app
        // leaves for Safari (canStartPictureInPictureAutomaticallyFromInline). Back in the app with
        // no film floating, it stops.
        back = NotificationCenter.default.addObserver(
            forName: UIApplication.didBecomeActiveNotification, object: nil, queue: .main
        ) { [weak self] _ in
            guard let self, self.page == nil, self.window?.isPictureInPictureActive != true else { return }
            self.close()
        }
        guard let window = AVPictureInPictureController(playerLayer: layer) else { return leave() }
        window.delegate = self
        window.canStartPictureInPictureAutomaticallyFromInline = true
        self.window = window
        player.play()
        ready = window.observe(\.isPictureInPicturePossible, options: [.initial, .new]) { [weak self] window, _ in
            guard window.isPictureInPicturePossible else { return }
            self?.ready = nil
            window.startPictureInPicture()
        }
        // The film that would not float in three seconds does not hold Safari back.
        DispatchQueue.main.asyncAfter(deadline: .now() + 3) { [weak self] in
            guard let self, self.page != nil else { return }
            self.ready = nil
            self.leave()
        }
    }

    /// Safari, once: with the film floating, or without it.
    private func leave() {
        guard let page, let done else { return }
        self.page = nil
        self.done = nil
        // Still playing: leaving for Safari lifts it, where the system would not before.
        Self.openSafari(page, done)
    }

    private func close() {
        ready = nil
        if let back { NotificationCenter.default.removeObserver(back) }
        back = nil
        window?.delegate = nil
        if window?.isPictureInPictureActive == true { window?.stopPictureInPicture() }
        window = nil
        player.pause()
        looper.disableLooping()
        stage.removeFromSuperview()
        try? AVAudioSession.sharedInstance().setCategory(.ambient)
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
        if Self.current === self { Self.current = nil }
    }

    /// Safari itself, whatever the phone's default browser: the extension lives there. A phone
    /// that does not know Safari's own scheme opens the address the ordinary way.
    private static func openSafari(_ page: URL, _ done: @escaping (Bool) -> Void) {
        let app = UIApplication.shared
        guard let own = URL(string: "x-safari-\(page.absoluteString)") else { return app.open(page, completionHandler: done) }
        app.open(own) { opened in
            if opened { done(true) } else { app.open(page, completionHandler: done) }
        }
    }

    func pictureInPictureControllerDidStartPictureInPicture(_ controller: AVPictureInPictureController) {
        leave()
    }

    func pictureInPictureController(_ controller: AVPictureInPictureController, failedToStartPictureInPictureWithError error: Error) {
        leave()
    }

    func pictureInPictureControllerDidStopPictureInPicture(_ controller: AVPictureInPictureController) {
        close()
    }

    func pictureInPictureController(
        _ controller: AVPictureInPictureController,
        restoreUserInterfaceForPictureInPictureStopWithCompletionHandler completionHandler: @escaping (Bool) -> Void
    ) {
        completionHandler(true)
    }
}

let exactModule: ExactModule.Type = Safari.self

#else

import Foundation

/// The Mac app's module. The Mac has no Safari extension to carry in the app, no App Clip, no
/// Customer Center and no delete wave here (they are the iPhone's): it says so, and the app
/// leaves those out.
final class Safari: ExactModule {
    override func call(_ request: [String: Any]) -> [String: Any] {
        ["carried": false, "seenAt": 0]
    }

    override func later(_ request: [String: Any], reply: ExactReply) {
        switch request["ask"] as? String {
        case "clip": reply.send(["clip": false, "mac": true])
        case "customer-center", "guide": reply.send(["ok": false, "error": ""])
        case "wave", "wave-before", "full-app": reply.send(["ok": false])
        default: reply.send(call(request))
        }
    }
}

let exactModule: ExactModule.Type = Safari.self

#endif

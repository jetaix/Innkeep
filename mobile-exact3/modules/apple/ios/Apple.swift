import AVFoundation
import AVKit
import ExactAppModules
import InnkeepCustomerCenter
import Foundation
import StoreKit
import UIKit

import struct ExactModules.CallContext

/// What the app does with iOS beyond Exact's own packages (module.contract).
///
/// The Safari extension's native half writes the moment it last ran in the
/// App Group the two share (safari/Innkeep/Shared (Extension)/
/// SafariWebExtensionHandler.swift); iOS itself does not say whether an
/// extension is turned on. The guide film (assets/guide-<language>.mp4, made by
/// tools/guide-video.mjs) floats in picture in picture over Safari.
final class AppleModule: ExactModule {
  /// The key the extension writes: seconds since 1970, as a number.
  private static let seenKey = "safari.seenAt"

  func safariStatus(context: CallContext, args: LocalApple_SafariStatusArgs) async throws
    -> SafariStatus
  {
    // Made as a session starts: from then on the app stays awake long enough to finish its
    // writes when it leaves (Suspension.swift).
    Suspension.install()
    let appex = Bundle.main.builtInPlugInsURL?.appendingPathComponent("InnkeepSafari.appex")
    let carried = appex.map { FileManager.default.fileExists(atPath: $0.path) } ?? false
    guard carried,
      let group = Bundle.main.object(forInfoDictionaryKey: "ExactAppGroup") as? String,
      let shared = UserDefaults(suiteName: group)
    else { return SafariStatus(carried: carried, seenAt: 0) }
    return SafariStatus(carried: true, seenAt: shared.double(forKey: Self.seenKey))
  }

  func showGuide(context: CallContext, args: LocalApple_ShowGuideArgs) async throws -> Bool {
    guard let page = URL(string: args.url) else { return false }
    let language = args.locale == "fr" ? "fr" : "en"
    let film = Bundle.main.url(
      forResource: "guide-\(language)", withExtension: "mp4", subdirectory: "assets")
    return await withCheckedContinuation { done in
      DispatchQueue.main.async {
        Guide.show(film: film, over: page) { opened in done.resume(returning: opened) }
      }
    }
  }

  func openPage(context: CallContext, args: LocalApple_OpenPageArgs) async throws -> Bool {
    guard let page = URL(string: args.url), page.scheme?.lowercased() == "https" else {
      return false
    }
    return await withCheckedContinuation { done in
      DispatchQueue.main.async {
        Guide.openSafari(page) { opened in done.resume(returning: opened) }
      }
    }
  }

  func deleteWave(context: CallContext, args: LocalApple_DeleteWaveArgs) async throws -> Bool {
    await MainActor.run {
      if args.step == "after" { DeleteWave.play() } else { DeleteWave.remember() }
      return DeleteWave.available
    }
  }

  /// Asked as the app opens (the `appHost` source), so Suspension is installed then too.
  func inClip(context: CallContext, args: LocalApple_InClipArgs) async throws -> Bool {
    Suspension.install()
    return AppClip.running
  }

  func offerFullApp(context: CallContext, args: LocalApple_OfferFullAppArgs) async throws -> Bool {
    await MainActor.run { AppClip.offerFullApp() }
  }

  func customerCenter(context: CallContext, args: LocalApple_CustomerCenterArgs) async throws
    -> Bool
  {
    await withCheckedContinuation { done in
      Task { @MainActor in
        CustomerCenter.show(key: args.key, customer: args.customer, locale: args.locale) {
          shown in done.resume(returning: shown)
        }
      }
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
    fileprivate static func openSafari(_ page: URL, _ done: @escaping (Bool) -> Void) {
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


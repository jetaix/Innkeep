//
//  SafariWebExtensionHandler.swift
//  Shared (Extension)
//
//  Created by Jonathan Etaix on 25/11/2026.
//

import SafariServices

/// The native half of the extension: Safari hands it what the background
/// script sends with `runtime.sendNativeMessage`.
///
/// Inside Innkeep's iPhone app it keeps one fact, when the extension last said
/// it was on, in the App Group the app shares with its extensions. The app's
/// setup checklist reads it there (mobile/modules/apple/Safari.swift) to tick
/// "turned on in Safari". Nothing leaves the phone.
///
/// The group is named by `InnkeepAppGroup` in this extension's Info.plist, which
/// mobile/.ci/graft-safari.sh writes when it signs the extension into that
/// group. A build without the key (the Mac app, the iPhone wrapper of this
/// Xcode project) keeps nothing.
class SafariWebExtensionHandler: NSObject, NSExtensionRequestHandling {

    /// Seconds since 1970, as a number. The app reads the same key.
    static let seenKey = "safari.seenAt"

    func beginRequest(with context: NSExtensionContext) {
        let request = context.inputItems.first as? NSExtensionItem

        let message: Any?
        if #available(iOS 15.0, macOS 11.0, *) {
            message = request?.userInfo?[SFExtensionMessageKey]
        } else {
            message = request?.userInfo?["message"]
        }

        var kept = false
        if (message as? [String: Any])?["type"] as? String == "innkeep:on", let shared = Self.shared() {
            shared.set(Date().timeIntervalSince1970, forKey: Self.seenKey)
            kept = true
        }

        let response = NSExtensionItem()
        if #available(iOS 15.0, macOS 11.0, *) {
            response.userInfo = [ SFExtensionMessageKey: [ "kept": kept ] ]
        } else {
            response.userInfo = [ "message": [ "kept": kept ] ]
        }

        context.completeRequest(returningItems: [ response ], completionHandler: nil)
    }

    /// The defaults of the group this extension was signed into, or nil when it was signed into none.
    static func shared() -> UserDefaults? {
        guard let group = Bundle.main.object(forInfoDictionaryKey: "InnkeepAppGroup") as? String, !group.isEmpty else {
            return nil
        }
        return UserDefaults(suiteName: group)
    }

}

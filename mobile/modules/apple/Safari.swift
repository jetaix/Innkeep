import Foundation

/// What the app knows of the Safari extension it carries, for the setup
/// checklist: whether this build carries it at all (the signed builds do,
/// .ci/graft-safari.sh adds it), and when it last said it was on. The
/// extension's native half writes that moment in the App Group the two share
/// (safari/Innkeep/Shared (Extension)/SafariWebExtensionHandler.swift); iOS
/// itself does not say whether an extension is turned on.
final class Safari: ExactModule {
    /// The key the extension writes: seconds since 1970, as a number.
    private static let seenKey = "safari.seenAt"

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

    override func later(_ request: [String: Any], reply: ExactReply) { reply.send(call(request)) }
}

let exactModule: ExactModule.Type = Safari.self

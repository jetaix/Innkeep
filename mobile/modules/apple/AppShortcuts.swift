// iPhone only: the Mac app runs without it (Safari.swift's Mac module answers in its place).
#if os(iOS)

import AppIntents
import Foundation

/// The app's screens as App Shortcuts: what Spotlight shows under Innkeep
/// when a host types its name, and what Siri and the Shortcuts app offer.
/// Each opens the app on its screen, as the app icon's menu does (that menu
/// is set from app.contract, `setQuickActions`, through @exact/quick-actions).
///
/// The titles and phrases are English here and French in
/// native/lproj/fr.lproj (Localizable.strings and AppShortcuts.strings),
/// which .ci/graft-safari.sh places in the app: Exact copies no .lproj of an
/// app's own.
///
/// Opening goes through Exact's own channel, the one its generated intents
/// use for a search result (`exact.contentIndex.open` `{url}`, ExactKit's
/// ShortcutItems.swift): a navigation to that location at the root of its tab.
@MainActor private func openScreen(_ url: String) {
    NotificationCenter.default.post(name: Notification.Name("exact.contentIndex.open"), object: NSMutableDictionary(dictionary: ["url": url]))
}

struct OpenNewStay: AppIntent {
    static let title: LocalizedStringResource = "Add a Stay"
    static let description = IntentDescription("Opens Innkeep on the form to add a stay.")
    static let openAppWhenRun = true
    @MainActor func perform() async throws -> some IntentResult {
        openScreen("/new-stay")
        return .result()
    }
}

struct OpenStays: AppIntent {
    static let title: LocalizedStringResource = "Stays"
    static let description = IntentDescription("Opens Innkeep on the stays: who is in now and who comes next.")
    static let openAppWhenRun = true
    @MainActor func perform() async throws -> some IntentResult {
        openScreen("/stays")
        return .result()
    }
}

struct OpenRevenue: AppIntent {
    static let title: LocalizedStringResource = "Revenue"
    static let description = IntentDescription("Opens Innkeep on the revenue, month by month, after costs.")
    static let openAppWhenRun = true
    @MainActor func perform() async throws -> some IntentResult {
        openScreen("/revenue")
        return .result()
    }
}

struct OpenPricing: AppIntent {
    static let title: LocalizedStringResource = "Pricing"
    static let description = IntentDescription("Opens Innkeep on the nightly prices.")
    static let openAppWhenRun = true
    @MainActor func perform() async throws -> some IntentResult {
        openScreen("/pricing")
        return .result()
    }
}

/// The one App Shortcuts provider of the app: Exact allows one, and the
/// manifest declares no faced tools with phrases of their own.
struct InnkeepShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(intent: OpenNewStay(), phrases: [
            "Add a stay in \(.applicationName)",
            "New stay in \(.applicationName)",
        ], shortTitle: "Add a Stay", systemImageName: "plus")
        AppShortcut(intent: OpenStays(), phrases: [
            "Show my stays in \(.applicationName)",
            "Open stays in \(.applicationName)",
        ], shortTitle: "Stays", systemImageName: "calendar")
        AppShortcut(intent: OpenRevenue(), phrases: [
            "Show my revenue in \(.applicationName)",
            "Open revenue in \(.applicationName)",
        ], shortTitle: "Revenue", systemImageName: "chart.bar")
        AppShortcut(intent: OpenPricing(), phrases: [
            "Show my prices in \(.applicationName)",
            "Open pricing in \(.applicationName)",
        ], shortTitle: "Pricing", systemImageName: "tag")
    }
}

#endif

import ExactAppModules
import UIKit

import struct ExactModules.CallContext

/// The app icon's long-press menu. Each item carries its route as `url` in userInfo; the
/// host opens it as a link (see PORTING.md: the tap path is to be checked on Exact 3).
final class QuickActionsModule: ExactModule {
  func setAppShortcuts(context: CallContext, args: LocalQuickActions_SetAppShortcutsArgs)
    async throws -> Bool
  {
    let items = args.shortcuts.map { s in
      UIApplicationShortcutItem(
        type: s.url,
        localizedTitle: s.short_name ?? s.name,
        localizedSubtitle: s.description,
        icon: s.apple?.symbol.map { UIApplicationShortcutIcon(systemImageName: $0) },
        userInfo: ["url": s.url as NSString]
      )
    }
    await MainActor.run { UIApplication.shared.shortcutItems = items }
    return true
  }
}

import ExactAppModules

import struct ExactModules.CallContext

/// A Mac app icon has no long-press menu, so there is nothing to set.
final class QuickActionsModule: ExactModule {
  func setAppShortcuts(context: CallContext, args: LocalQuickActions_SetAppShortcutsArgs)
    async throws -> Bool
  {
    false
  }
}

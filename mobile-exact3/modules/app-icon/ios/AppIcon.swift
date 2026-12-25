import ExactAppModules
import UIKit

import struct ExactModules.CallContext

/// The Home Screen icon (UIApplication's alternate icons). iOS shows its own alert at each change,
/// so the app sets it only from a tap.
final class AppIconModule: ExactModule {
  func appIcon(context: CallContext, args: LocalAppIcon_AppIconArgs) async throws -> AppIconStatus {
    await MainActor.run { Self.status() }
  }

  func setAppIcon(context: CallContext, args: LocalAppIcon_SetAppIconArgs) async throws
    -> AppIconStatus
  {
    try await UIApplication.shared.setAlternateIconName(args.icon)
    return await MainActor.run { Self.status() }
  }

  /// The alternates the build declares (CFBundleAlternateIcons) and the one in use.
  @MainActor private static func status() -> AppIconStatus {
    let icons = Bundle.main.object(forInfoDictionaryKey: "CFBundleIcons") as? [String: Any]
    let alternates = icons?["CFBundleAlternateIcons"] as? [String: Any] ?? [:]
    return AppIconStatus(
      available: UIApplication.shared.supportsAlternateIcons,
      icon: UIApplication.shared.alternateIconName,
      icons: alternates.keys.sorted()
    )
  }
}

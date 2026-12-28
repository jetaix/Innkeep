import ExactAppModules
import Foundation
import UserNotifications

import struct ExactModules.CallContext

/// Low Power Mode (ProcessInfo), the language the app runs in and the notification permission,
/// read when the app asks.
final class PhoneModule: ExactModule {
  func powerState(context: CallContext, args: LocalPhone_PowerStateArgs) async throws -> PowerState {
    PowerState(lowPowerMode: ProcessInfo.processInfo.isLowPowerModeEnabled)
  }

  /// The localization iOS chose among the app's own (en, fr), else the phone's first language.
  func language(context: CallContext, args: LocalPhone_LanguageArgs) async throws -> String {
    Bundle.main.preferredLocalizations.first ?? Locale.preferredLanguages.first ?? "en"
  }

  /// What the person last answered about notifications; provisional and ephemeral count as allowed.
  func notificationPermission(
    context: CallContext, args: LocalPhone_NotificationPermissionArgs
  ) async throws -> NotificationPermission {
    let settings = await UNUserNotificationCenter.current().notificationSettings()
    switch settings.authorizationStatus {
    case .notDetermined:
      return NotificationPermission(available: true, state: "prompt")
    case .denied:
      return NotificationPermission(available: true, state: "denied")
    default:
      return NotificationPermission(available: true, state: "granted")
    }
  }
}

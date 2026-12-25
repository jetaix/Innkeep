import ExactAppModules
import Foundation

import struct ExactModules.CallContext

/// Low Power Mode (ProcessInfo) and the language the app runs in, read when the app asks.
final class PhoneModule: ExactModule {
  func powerState(context: CallContext, args: LocalPhone_PowerStateArgs) async throws -> PowerState {
    PowerState(lowPowerMode: ProcessInfo.processInfo.isLowPowerModeEnabled)
  }

  /// The localization iOS chose among the app's own (en, fr), else the phone's first language.
  func language(context: CallContext, args: LocalPhone_LanguageArgs) async throws -> String {
    Bundle.main.preferredLocalizations.first ?? Locale.preferredLanguages.first ?? "en"
  }
}

import ExactAppModules
import Foundation

import struct ExactModules.CallContext

/// Low Power Mode (ProcessInfo), read when the app asks.
final class PowerModule: ExactModule {
  func powerState(context: CallContext, args: LocalPower_PowerStateArgs) async throws -> PowerState {
    PowerState(lowPowerMode: ProcessInfo.processInfo.isLowPowerModeEnabled)
  }
}

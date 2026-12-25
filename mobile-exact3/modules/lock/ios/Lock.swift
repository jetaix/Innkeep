import ExactAppModules
import LocalAuthentication

import struct ExactModules.CallContext

/// Face ID, Touch ID, Optic ID, or the passcode when none is set up.
final class LockModule: ExactModule {
  func lockAbility(context: CallContext, args: LocalLock_LockAbilityArgs) async throws -> LockAbility {
    let check = LAContext()
    var error: NSError?
    let can = check.canEvaluatePolicy(.deviceOwnerAuthentication, error: &error)
    _ = check.canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error: nil)
    let biometry: String
    switch check.biometryType {
    case .faceID: biometry = "faceID"
    case .touchID: biometry = "touchID"
    case .opticID: biometry = "opticID"
    default: biometry = "none"
    }
    return LockAbility(canProtectSecrets: can, biometry: biometry)
  }

  /// `reason` is the line iOS shows under Touch ID (Face ID shows the Info.plist purpose).
  func unlock(context: CallContext, args: LocalLock_UnlockArgs) async throws -> Bool {
    do {
      return try await LAContext().evaluatePolicy(
        .deviceOwnerAuthentication, localizedReason: args.reason)
    } catch let error as LAError
      where [.userCancel, .appCancel, .systemCancel, .userFallback].contains(error.code)
    {
      return false
    }
  }
}

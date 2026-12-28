import ExactAppModules
import Foundation
import Security

import struct ExactModules.CallContext

/// Generic passwords under the app's bundle id, readable after the first unlock (a widget may
/// refresh while the phone is locked) and never synced to other devices.
final class KeychainModule: ExactModule {
  private var service: String { Bundle.main.bundleIdentifier ?? "club.innkeep.main" }

  func readKept(context: CallContext, args: LocalKeychain_ReadKeptArgs) async throws -> [KeptValue] {
    args.names.compactMap { name in value(name).map { KeptValue(name: name, value: $0) } }
  }

  func keep(context: CallContext, args: LocalKeychain_KeepArgs) async throws -> Bool {
    let query = base(args.name)
    let data = Data(args.value.utf8)
    let updated = SecItemUpdate(query as CFDictionary, [kSecValueData: data] as CFDictionary)
    if updated == errSecSuccess { return true }
    var item = query
    item[kSecValueData] = data
    item[kSecAttrAccessible] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
    return SecItemAdd(item as CFDictionary, nil) == errSecSuccess
  }

  func forget(context: CallContext, args: LocalKeychain_ForgetArgs) async throws -> Bool {
    let status = SecItemDelete(base(args.name) as CFDictionary)
    return status == errSecSuccess || status == errSecItemNotFound
  }

  private func base(_ name: String) -> [CFString: Any] {
    [kSecClass: kSecClassGenericPassword, kSecAttrService: service, kSecAttrAccount: name]
  }

  private func value(_ name: String) -> String? {
    var query = base(name)
    query[kSecReturnData] = true
    query[kSecMatchLimit] = kSecMatchLimitOne
    var found: CFTypeRef?
    guard SecItemCopyMatching(query as CFDictionary, &found) == errSecSuccess,
      let data = found as? Data
    else { return nil }
    return String(data: data, encoding: .utf8)
  }
}

import AppKit
import ExactAppModules
import StoreKit

import struct ExactModules.CallContext

/// The Mac App Store rating prompt. Apple decides whether it shows.
final class StoreReviewModule: ExactModule {
  func storeReviewStatus(context: CallContext, args: LocalStoreReview_StoreReviewStatusArgs)
    async throws -> StoreReviewStatus
  {
    StoreReviewStatus(available: true)
  }

  func requestReview(context: CallContext, args: LocalStoreReview_RequestReviewArgs) async throws
    -> Bool
  {
    await MainActor.run {
      guard let controller = NSApplication.shared.keyWindow?.contentViewController else {
        return false
      }
      AppStore.requestReview(in: controller)
      return true
    }
  }
}

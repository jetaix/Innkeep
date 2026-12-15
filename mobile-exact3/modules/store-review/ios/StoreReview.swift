import ExactAppModules
import StoreKit
import UIKit

import struct ExactModules.CallContext

/// The App Store rating prompt. Apple decides whether it shows (at most three times a year).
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
      let scene = UIApplication.shared.connectedScenes
        .compactMap { $0 as? UIWindowScene }
        .first { $0.activationState == .foregroundActive }
      guard let scene else { return false }
      AppStore.requestReview(in: scene)
      return true
    }
  }
}

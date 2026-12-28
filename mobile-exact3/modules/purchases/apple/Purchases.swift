import ExactAppModules
import Foundation
import StoreKit

import struct ExactModules.CallContext

/// The App Store subscription through StoreKit 2. A purchase stays unfinished until the
/// Innkeep has checked its signed transaction (app.ts `deliverPurchases`), which then calls
/// `acknowledge`; Apple hands an unfinished one over again at every launch.
final class PurchasesModule: ExactModule {
  func purchasesStatus(context: CallContext, args: LocalPurchases_PurchasesStatusArgs)
    async throws -> PurchasesStatus
  {
    let storefront = await Storefront.current
    return PurchasesStatus(
      available: true,
      canMakePayments: AppStore.canMakePayments,
      storefront: storefront?.countryCode
    )
  }

  func unfinishedPurchases(context: CallContext, args: LocalPurchases_UnfinishedPurchasesArgs)
    async throws -> [PurchaseDetails]
  {
    var rows: [PurchaseDetails] = []
    for await result in Transaction.unfinished {
      if case .verified(let t) = result {
        rows.append(Self.details(t, result.jwsRepresentation, acknowledged: false))
      }
    }
    return rows
  }

  func getDetails(context: CallContext, args: LocalPurchases_GetDetailsArgs) async throws
    -> [ItemDetails]
  {
    try await Product.products(for: args.itemIds).map { p in
      ItemDetails(
        itemId: p.id,
        title: p.displayName,
        price: PaymentCurrencyAmount(
          currency: p.priceFormatStyle.currencyCode, value: "\(p.price)"),
        description: p.description,
        displayPrice: p.displayPrice,
        subscriptionPeriod: p.subscription.map { Self.iso($0.subscriptionPeriod) },
        freeTrialPeriod: p.subscription?.introductoryOffer.flatMap {
          $0.paymentMode == .freeTrial ? Self.iso($0.period) : nil
        }
      )
    }
  }

  func purchase(context: CallContext, args: LocalPurchases_PurchaseArgs) async throws
    -> PurchaseDetails
  {
    guard let product = try await Product.products(for: [args.itemId]).first else {
      throw StoreKitError.notAvailableInStorefront
    }
    switch try await product.purchase() {
    case .success(let verification):
      guard case .verified(let t) = verification else { throw StoreKitError.unknown }
      return Self.details(t, verification.jwsRepresentation, acknowledged: false)
    case .pending:
      return PurchaseDetails(
        itemId: args.itemId, purchaseToken: "", purchaseState: "pending",
        purchaseTime: Date().timeIntervalSince1970 * 1000, acknowledged: false,
        expirationTime: nil, apple: nil)
    case .userCancelled:
      throw CancellationError()
    @unknown default:
      throw StoreKitError.unknown
    }
  }

  func restorePurchases(context: CallContext, args: LocalPurchases_RestorePurchasesArgs)
    async throws -> [PurchaseDetails]
  {
    try await AppStore.sync()
    var rows: [PurchaseDetails] = []
    for await result in Transaction.currentEntitlements {
      if case .verified(let t) = result {
        rows.append(Self.details(t, result.jwsRepresentation, acknowledged: true))
      }
    }
    return rows
  }

  func acknowledge(context: CallContext, args: LocalPurchases_AcknowledgeArgs) async throws
    -> Bool
  {
    for await result in Transaction.unfinished {
      if case .verified(let t) = result, String(t.id) == args.purchaseToken {
        await t.finish()
        return true
      }
    }
    return false
  }

  private static func details(_ t: Transaction, _ jws: String, acknowledged: Bool)
    -> PurchaseDetails
  {
    PurchaseDetails(
      itemId: t.productID,
      purchaseToken: String(t.id),
      purchaseState: "purchased",
      purchaseTime: t.purchaseDate.timeIntervalSince1970 * 1000,
      acknowledged: acknowledged,
      expirationTime: t.expirationDate.map { $0.timeIntervalSince1970 * 1000 },
      apple: ApplePurchaseDetails(jwsRepresentation: jws)
    )
  }

  /// ISO 8601 duration, as Exact 2's package answered: P1M, P7D, P1Y.
  private static func iso(_ period: Product.SubscriptionPeriod) -> String {
    switch period.unit {
    case .day: "P\(period.value)D"
    case .week: "P\(period.value)W"
    case .month: "P\(period.value)M"
    case .year: "P\(period.value)Y"
    @unknown default: "P\(period.value)D"
    }
  }
}

// iPhone only: the Mac app runs without it (Safari.swift's Mac module answers in its place).
#if os(iOS)

import RevenueCat
import RevenueCatUI
import UIKit

/// RevenueCat's Customer Center over the app: where a host who pays through
/// the App Store sees their subscription, cancels it, asks for a refund or
/// restores a purchase, as RevenueCat's dashboard sets it up.
///
/// RevenueCat is told the space's own id (`innkeep-space-<id>`, the one the
/// server hands purchases over with, src/features/billing/config.ts) and the
/// app's public key, both from the Innkeep's `/billing`. It only reads and
/// shows: purchases are still bought and finished by Exact's
/// `@exact/purchases`, so RevenueCat is set up as an app that completes its
/// own purchases (`purchasesAreCompletedBy: .myApp`). A restore it makes goes
/// to RevenueCat for that id, whose webhook then tells the Innkeep.
@MainActor
enum CustomerCenter {
    /// The one open at a time.
    private static weak var shown: Holder?

    /// Opens it over the front screen; `done` answers once it is closed,
    /// or at once with false where nothing could be shown.
    static func show(key: String, customer: String, locale: String, done: @escaping (Bool) -> Void) {
        guard !key.isEmpty, !customer.isEmpty, shown == nil, let front = frontController() else { return done(false) }
        Task { @MainActor in
            if Purchases.isConfigured {
                if Purchases.shared.appUserID != customer { _ = try? await Purchases.shared.logIn(customer) }
            } else {
                Purchases.logLevel = .warn
                Purchases.configure(with: Configuration.Builder(withAPIKey: key)
                    .with(appUserID: customer)
                    .with(purchasesAreCompletedBy: .myApp, storeKitVersion: .storeKit2)
                    .build())
            }
            Purchases.shared.overridePreferredUILocale(locale == "fr" ? "fr_FR" : "en_US")
            let holder = Holder(done: done)
            let center = CustomerCenterViewController()
            holder.addChild(center)
            center.view.frame = holder.view.bounds
            center.view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
            holder.view.addSubview(center.view)
            center.didMove(toParent: holder)
            holder.modalPresentationStyle = .pageSheet
            shown = holder
            front.present(holder, animated: true)
        }
    }

    /// The screen on top, to present over.
    private static func frontController() -> UIViewController? {
        let scene = UIApplication.shared.connectedScenes
            .compactMap { $0 as? UIWindowScene }
            .first { $0.activationState == .foregroundActive }
        guard let window = scene?.windows.first(where: \.isKeyWindow) ?? scene?.windows.first else { return nil }
        var top = window.rootViewController
        while let next = top?.presentedViewController, !next.isBeingDismissed { top = next }
        return top
    }

    /// Holds the Customer Center and says when it has gone, whether by its
    /// close button or by a swipe down.
    private final class Holder: UIViewController {
        private var done: ((Bool) -> Void)?

        init(done: @escaping (Bool) -> Void) {
            self.done = done
            super.init(nibName: nil, bundle: nil)
        }

        @available(*, unavailable)
        required init?(coder: NSCoder) { fatalError("init(coder:) is not used") }

        override func viewDidDisappear(_ animated: Bool) {
            super.viewDidDisappear(animated)
            // Only when it is closed, not when something (Apple's own sheet) covers it.
            guard isBeingDismissed || presentingViewController == nil else { return }
            done?(true)
            done = nil
        }
    }
}

#endif

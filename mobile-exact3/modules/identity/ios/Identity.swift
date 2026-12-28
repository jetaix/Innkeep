import AuthenticationServices
import ExactAppModules
import UIKit

import struct ExactModules.CallContext

/// Sign in with Apple: Apple's sheet, then its ID token (with the name, given the first time only).
final class IdentityModule: ExactModule {
  func identityCapabilities(context: CallContext, args: LocalIdentity_IdentityCapabilitiesArgs)
    async throws -> IdentityCapabilities
  {
    let none = IdentityProviderCapabilities(active: false, passive: false, withPublicKey: false)
    let apple = IdentityProviderCapabilities(active: true, passive: false, withPublicKey: false)
    return IdentityCapabilities(
      available: true, providers: IdentityProviderList(apple: apple, google: none))
  }

  func signInWithApple(context: CallContext, args: LocalIdentity_SignInWithAppleArgs) async throws
    -> AppleCredential
  {
    let request = ASAuthorizationAppleIDProvider().createRequest()
    request.requestedScopes = [.fullName, .email]
    request.nonce = args.nonce
    let credential = try await AppleSheet.run(request)
    let token = credential.identityToken.flatMap { String(data: $0, encoding: .utf8) } ?? ""
    return AppleCredential(
      idToken: token,
      firstName: credential.fullName?.givenName ?? "",
      lastName: credential.fullName?.familyName ?? ""
    )
  }
}

extension IdentityModule {
  /// A sign-in page in the system browser (ASWebAuthenticationSession), back at `callback`.
  func openSignInPage(context: CallContext, args: LocalIdentity_OpenSignInPageArgs) async throws
    -> String
  {
    guard let url = URL(string: args.url), let callback = URL(string: args.callback),
      let scheme = callback.scheme
    else { throw URLError(.badURL) }
    return try await BrowserPage.run(url: url, scheme: scheme).absoluteString
  }
}

/// The system browser's sign-in sheet, which shares Safari's cookies.
@MainActor
private final class BrowserPage: NSObject, ASWebAuthenticationPresentationContextProviding {
  private static var current: (BrowserPage, ASWebAuthenticationSession)?

  static func run(url: URL, scheme: String) async throws -> URL {
    let page = BrowserPage()
    defer { current = nil }
    return try await withCheckedThrowingContinuation { continuation in
      let session = ASWebAuthenticationSession(url: url, callbackURLScheme: scheme) { answer, error in
        if let answer {
          continuation.resume(returning: answer)
        } else {
          continuation.resume(throwing: error ?? ASWebAuthenticationSessionError(.canceledLogin))
        }
      }
      session.presentationContextProvider = page
      current = (page, session)
      session.start()
    }
  }

  func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
    UIApplication.shared.connectedScenes
      .compactMap { $0 as? UIWindowScene }
      .flatMap(\.windows)
      .first { $0.isKeyWindow } ?? ASPresentationAnchor()
  }
}

/// One Apple sheet at a time, answered once.
@MainActor
private final class AppleSheet: NSObject, ASAuthorizationControllerDelegate,
  ASAuthorizationControllerPresentationContextProviding
{
  private var continuation: CheckedContinuation<ASAuthorizationAppleIDCredential, Error>?
  private static var current: AppleSheet?

  static func run(_ request: ASAuthorizationAppleIDRequest) async throws
    -> ASAuthorizationAppleIDCredential
  {
    let sheet = AppleSheet()
    current = sheet
    defer { current = nil }
    return try await withCheckedThrowingContinuation { continuation in
      sheet.continuation = continuation
      let controller = ASAuthorizationController(authorizationRequests: [request])
      controller.delegate = sheet
      controller.presentationContextProvider = sheet
      controller.performRequests()
    }
  }

  func presentationAnchor(for controller: ASAuthorizationController) -> ASPresentationAnchor {
    UIApplication.shared.connectedScenes
      .compactMap { $0 as? UIWindowScene }
      .flatMap(\.windows)
      .first { $0.isKeyWindow } ?? ASPresentationAnchor()
  }

  func authorizationController(
    controller: ASAuthorizationController,
    didCompleteWithAuthorization authorization: ASAuthorization
  ) {
    if let credential = authorization.credential as? ASAuthorizationAppleIDCredential {
      continuation?.resume(returning: credential)
    } else {
      continuation?.resume(throwing: ASAuthorizationError(.unknown))
    }
    continuation = nil
  }

  func authorizationController(
    controller: ASAuthorizationController, didCompleteWithError error: Error
  ) {
    continuation?.resume(throwing: error)
    continuation = nil
  }
}

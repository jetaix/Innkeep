// The web build signs in with an e-mail code only.
const none = { active: false, passive: false, withPublicKey: false };
export async function identityCapabilities() {
  return { available: false, providers: { apple: none, google: none } };
}
export async function signInWithApple() {
  throw Object.assign(new Error("Sign in with Apple is not available here."), { name: "NotSupportedError" });
}
export async function openSignInPage() {
  throw Object.assign(new Error("Sign-in pages open from the app only."), { name: "NotSupportedError" });
}

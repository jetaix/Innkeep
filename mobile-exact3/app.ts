/*
 * What Exact 3 reads from the app's TypeScript: the grants, then one export per source that
 * app.contract declares (and each widget's refresh). The code itself is in innkeep.ts, where the
 * tests reach the helpers too: Exact 3 refuses any other export here.
 */
// One grant a line (Exact 3 reads this export as written, so no names stand in for values): the
// clock and random numbers (dates, sign-in nonces, push hashes); alerts when a booking arrives or
// is cancelled; the welcome's light that follows how the phone is held; and the Face ID, Touch ID
// or passcode lock the host may ask for. The network, the Keychain and signing in with Apple and
// Google go through the app's own modules (modules/http, modules/keychain, modules/identity).
export const grants = `clock
crypto.random
device.notifications purpose.notifications
device.push
device.motion purpose.motion
device.local-auth purpose.unlock`;

export {
  acceptInvite,
  addCleaning,
  afterCostsWidget,
  afterLoanWidget,
  aheadWidget,
  appHost,
  changePassword,
  checkSignInCode,
  customerCenter,
  deleteCost,
  deleteLoan,
  deleteStay,
  deliverPurchases,
  dismissTip,
  forgetLive,
  forgetPush,
  iconStatus,
  identityStatus,
  invite,
  linkCalendars,
  loadCancelled,
  loadCleaning,
  loadExtension,
  loadInvitation,
  loadMe,
  loadMissingNames,
  loadNews,
  loadOverview,
  loadPeople,
  loadPlaces,
  loadPlan,
  loadPricing,
  loadRevenue,
  loadReviews,
  loadSetup,
  loadStays,
  loadTips,
  lockAbility,
  monthWidget,
  nextWidget,
  openDemo,
  payoutWidget,
  powerStatus,
  purchaseQueue,
  pushPermission,
  readCalendars,
  registerLive,
  registerPush,
  removeCleaning,
  removeMember,
  restoreTips,
  reviewStatus,
  revokeInvite,
  saveCost,
  saveLoan,
  saveStay,
  sendSignInCode,
  setCleaning,
  setRequest,
  setRole,
  setStep,
  shopStatus,
  showFullApp,
  showGuide,
  showPage,
  signIn,
  signInWithProvider,
  signOut,
  storeProducts,
  syncNow,
} from "./innkeep";

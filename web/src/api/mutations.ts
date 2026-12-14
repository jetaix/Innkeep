import { mutationOptions, type QueryClient, type QueryKey } from "@tanstack/react-query";
import { rpc, unwrap } from "./client";

/**
 * One definition per change. Each says which cached data it makes stale, so
 * a page never has to remember what to reload after a save: the queries that
 * read those resources fetch again on their own.
 */
type Locale = "en" | "fr";
type Fields = Record<string, unknown>;

const stale = (...keys: QueryKey[]) => ({
  onSuccess: async (_data: unknown, _sent: unknown, _result: unknown, context: { client: QueryClient }) => {
    await Promise.all(keys.map((queryKey) => context.client.invalidateQueries({ queryKey })));
  },
});

// What a change to bookings, places or costs can move: the figures built from them.
const FIGURES: QueryKey[] = [["overview"], ["revenue"], ["suggestions"], ["nav"], ["cleaning"], ["pricing"]];
// Marks a change that deletes something: the page shows the delete wave (web/src/ui/delete-wave.ts).
const DELETION = { wave: true };
const id = (value: number) => ({ id: String(value) });

// Costs
export const addCharge = mutationOptions({
  mutationFn: (json: Fields) => unwrap(rpc.charges.$post({ json })),
  ...stale(["charges"], ...FIGURES),
});
export const updateCharge = mutationOptions({
  mutationFn: ({ charge, json }: { charge: number; json: Fields }) =>
    unwrap(rpc.charges[":id"].$put({ param: id(charge), json })),
  ...stale(["charges"], ...FIGURES),
});
export const deleteCharge = mutationOptions({
  meta: DELETION,
  mutationFn: (charge: number) => unwrap(rpc.charges[":id"].$delete({ param: id(charge) })),
  ...stale(["charges"], ...FIGURES),
});
export const addLoan = mutationOptions({
  mutationFn: (json: Fields) => unwrap(rpc.loans.$post({ json })),
  ...stale(["charges"], ...FIGURES),
});
export const updateLoan = mutationOptions({
  mutationFn: ({ loan, json }: { loan: number; json: Fields }) =>
    unwrap(rpc.loans[":id"].$put({ param: id(loan), json })),
  ...stale(["charges"], ...FIGURES),
});
export const deleteLoan = mutationOptions({
  meta: DELETION,
  mutationFn: (loan: number) => unwrap(rpc.loans[":id"].$delete({ param: id(loan) })),
  ...stale(["charges"], ...FIGURES),
});
export const importSchedule = mutationOptions({
  mutationFn: ({ loan, table }: { loan: number; table: string }) =>
    unwrap(rpc.loans[":id"].schedule.$put({ param: id(loan), json: { table } })),
  ...stale(["charges"], ...FIGURES),
});
export const clearSchedule = mutationOptions({
  meta: DELETION,
  mutationFn: (loan: number) => unwrap(rpc.loans[":id"].schedule.$delete({ param: id(loan) })),
  ...stale(["charges"], ...FIGURES),
});

// Suggestions and advice
export const dismissSuggestion = mutationOptions({
  mutationFn: (key: string) => unwrap(rpc.suggestions.dismiss.$post({ json: { key } })),
  ...stale(["suggestions"], ["nav"], ["overview"]),
});
export const restoreSuggestions = mutationOptions({
  mutationFn: () => unwrap(rpc.suggestions.restore.$post()),
  ...stale(["suggestions"], ["nav"], ["overview"]),
});
export const requestAdvice = mutationOptions({
  mutationFn: (locale: Locale) => unwrap(rpc.advice.$post({ json: { locale } })),
  ...stale(["advice"]),
});

// Claude's key
export const connectClaude = mutationOptions({
  mutationFn: (json: { apiKey: string; locale: Locale }) => unwrap(rpc.claude.$post({ json })),
  ...stale(["settings"], ["advice"]),
});
export const disconnectClaude = mutationOptions({
  meta: DELETION,
  mutationFn: () => unwrap(rpc.claude.$delete()),
  ...stale(["settings"], ["advice"]),
});

// Properties and their listings
export const createProperty = mutationOptions({
  mutationFn: (name: string) => unwrap(rpc.properties.$post({ json: { name } })),
  ...stale(["properties"], ...FIGURES),
});
export const updateProperty = mutationOptions({
  mutationFn: (sent: { id: number; fields: Fields }) =>
    unwrap(rpc.properties[":id"].$put({ param: id(sent.id), json: sent.fields })),
  ...stale(["properties"], ...FIGURES),
});
export const deleteProperty = mutationOptions({
  meta: DELETION,
  mutationFn: (property: number) => unwrap(rpc.properties[":id"].$delete({ param: id(property) })),
  ...stale(["properties"], ["stays"], ["reviews"], ["feeds"], ["freshness"], ...FIGURES),
});
export const saveListing = mutationOptions({
  mutationFn: (sent: { property: number; channel: "airbnb" | "booking"; fields: Fields }) =>
    unwrap(
      rpc.properties[":id"].listings[":channel"].$put({
        param: { id: String(sent.property), channel: sent.channel },
        json: sent.fields,
      }),
    ),
  ...stale(["properties"], ["stays"], ["feeds"], ["freshness"], ...FIGURES),
});
/** The "Add a property" guide: saves the calendar links filled in, and says whether one could not be read. */
export const connectCalendars = mutationOptions({
  mutationFn: (sent: { property: number; links: Record<"airbnb" | "booking", string> }) =>
    unwrap(rpc.setup[":id"].calendars.$put({ param: id(sent.property), json: sent.links })),
  ...stale(["setup"], ["properties"], ["stays"], ["feeds"], ["freshness"], ...FIGURES),
});
/** Notes that a search for similar rentals is about to be opened for a stay. */
export const requestSimilar = mutationOptions({
  mutationFn: (sent: { property: number; checkIn: string; checkOut: string }) =>
    unwrap(
      rpc.properties[":id"].similar.$put({
        param: id(sent.property),
        json: { checkIn: sent.checkIn, checkOut: sent.checkOut },
      }),
    ),
  ...stale(["properties"]),
});
export const forgetSimilar = mutationOptions({
  meta: DELETION,
  mutationFn: (sent: { property: number; search: number }) =>
    unwrap(
      rpc.properties[":id"].similar[":search"].$delete({
        param: { id: String(sent.property), search: String(sent.search) },
      }),
    ),
  ...stale(["properties"]),
});
export const syncListing = mutationOptions({
  mutationFn: (listing: number) => unwrap(rpc.listings[":id"].sync.$post({ param: id(listing) })),
  ...stale(["properties"], ["stays"], ["feeds"], ["freshness"], ...FIGURES),
});
export const markPublished = mutationOptions({
  mutationFn: (listing: number) => unwrap(rpc.listings[":id"].published.$post({ param: id(listing) })),
  ...stale(["properties"], ["suggestions"], ["nav"]),
});
/** Imports the calendars. With `onlyIfStale`, the server decides whether it is worth doing. */
export const sync = mutationOptions({
  mutationFn: (onlyIfStale: boolean) => unwrap(rpc.sync.$post({ json: { onlyIfStale } })),
  onSuccess: async (data, _sent, _result, { client }) => {
    if (data.synced) await client.invalidateQueries();
  },
});
export const loadSampleData = mutationOptions({
  mutationFn: () => unwrap(rpc["sample-data"].$post()),
  onSuccess: (_data, _sent, _result, { client }) => client.invalidateQueries(),
});
export const clearSampleData = mutationOptions({
  meta: DELETION,
  mutationFn: () => unwrap(rpc["sample-data"].$delete()),
  onSuccess: (_data, _sent, _result, { client }) => client.invalidateQueries(),
});

// Stays and blocked dates
export const createStay = mutationOptions({
  mutationFn: (json: Fields) => unwrap(rpc.stays.$post({ json })),
  ...stale(["stays"], ...FIGURES),
});
export const updateStay = mutationOptions({
  mutationFn: (sent: { id: number; fields: Fields }) =>
    unwrap(rpc.stays[":id"].$put({ param: id(sent.id), json: sent.fields })),
  ...stale(["stays"], ...FIGURES),
});
export const deleteStay = mutationOptions({
  meta: DELETION,
  mutationFn: (stay: number) => unwrap(rpc.stays[":id"].$delete({ param: id(stay) })),
  ...stale(["stays"], ...FIGURES),
});

// Cleaners and cleanings
export const addCleaner = mutationOptions({
  mutationFn: (json: { name: string; phone: string }) => unwrap(rpc.cleaners.$post({ json })),
  ...stale(["cleaning"]),
});
export const deleteCleaner = mutationOptions({
  meta: DELETION,
  mutationFn: (cleaner: number) => unwrap(rpc.cleaners[":id"].$delete({ param: id(cleaner) })),
  ...stale(["cleaning"]),
});
export const assignCleaner = mutationOptions({
  mutationFn: (sent: { property: number; priority: 0 | 1; cleanerId: number | "" }) =>
    unwrap(
      rpc.properties[":id"].cleaners[":priority"].$put({
        param: { id: String(sent.property), priority: String(sent.priority) },
        json: { cleanerId: sent.cleanerId },
      }),
    ),
  ...stale(["cleaning"]),
});
export const setCleaningEnabled = mutationOptions({
  mutationFn: (sent: { property: number; enabled: boolean }) =>
    unwrap(
      rpc.properties[":id"].cleaning.$put({ param: id(sent.property), json: { enabled: sent.enabled } }),
    ),
  ...stale(["cleaning"], ["properties"]),
});
export const addManualCleaning = mutationOptions({
  mutationFn: (json: { propertyId: number; date: string; notes: string }) =>
    unwrap(rpc.cleanings.$post({ json })),
  ...stale(["cleaning"]),
});
/** One cleaning day: its status, where the request to the cleaner stands, or its note and cleaner. */
export const updateCleaning = mutationOptions({
  mutationFn: (sent: { property: number; date: string; fields: Fields }) =>
    unwrap(
      rpc.cleanings[":propertyId"][":date"].$put({
        param: { propertyId: String(sent.property), date: sent.date },
        json: sent.fields,
      }),
    ),
  ...stale(["cleaning"]),
});
export const removeManualCleaning = mutationOptions({
  meta: DELETION,
  mutationFn: (sent: { property: number; date: string }) =>
    unwrap(
      rpc.cleanings[":propertyId"][":date"].$delete({
        param: { propertyId: String(sent.property), date: sent.date },
      }),
    ),
  ...stale(["cleaning"]),
});

// Telegram (host only)
export const sendTelegramTest = mutationOptions({
  mutationFn: () => unwrap(rpc.telegram.test.$post()),
});
export const findTelegramChats = mutationOptions({
  mutationFn: () => unwrap(rpc.telegram.chats.$post()),
});
export const chooseTelegramChat = mutationOptions({
  mutationFn: (json: { id: string; title: string }) => unwrap(rpc.telegram.chat.$put({ json })),
  ...stale(["settings"]),
});

// The webhook for new reservations (host only)
export const saveWebhook = mutationOptions({
  mutationFn: (json: { url: string; locale: Locale }) => unwrap(rpc.webhook.$put({ json })),
  ...stale(["settings"]),
});
export const removeWebhook = mutationOptions({
  meta: DELETION,
  mutationFn: () => unwrap(rpc.webhook.$delete()),
  ...stale(["settings"]),
});
export const sendWebhookTest = mutationOptions({
  mutationFn: () => unwrap(rpc.webhook.test.$post()),
});

// Accounts and sessions

/**
 * After signing in, up or out, nothing read before belongs to whoever is
 * there now. Who they are is forgotten outright, not just marked old: the
 * frame asks for it before it opens, and must not be told the previous answer.
 */
const anotherPerson = {
  onSuccess: (_data: unknown, _sent: unknown, _result: unknown, { client }: { client: QueryClient }) => {
    client.removeQueries({ queryKey: ["session"] });
    return client.invalidateQueries();
  },
};
export const signIn = mutationOptions({
  mutationFn: (json: { email: string; password: string }) => unwrap(rpc.session.$post({ json })),
  ...anotherPerson,
});
export const signUp = mutationOptions({
  mutationFn: (json: { name: string; email: string; password: string }) =>
    unwrap(rpc.account.$post({ json })),
  ...anotherPerson,
});
/** One's own password: nothing to reload, the session is renewed by the answer. */
export const changePassword = mutationOptions({
  mutationFn: (json: { current: string; password: string }) => unwrap(rpc.account.password.$put({ json })),
});
/** Deleting one's own account, with its address typed again (`src/features/members/delete-account.ts`). */
export const deleteOwnAccount = mutationOptions({
  mutationFn: (email: string) => unwrap(rpc.account.$delete({ json: { email } })),
  meta: DELETION,
});
/** A link with which a member chooses a new password; shown once to the admin who asked. */
export const resetMemberPassword = mutationOptions({
  mutationFn: (member: number) => unwrap(rpc.members[":id"].reset.$post({ param: id(member) })),
});
// Access while sign-up is in beta
export const approveAccess = mutationOptions({
  mutationFn: (request: number) => unwrap(rpc["access-requests"][":id"].$put({ param: id(request) })),
  ...stale(["access-requests"]),
});
export const approveEmail = mutationOptions({
  mutationFn: (email: string) => unwrap(rpc["access-requests"].$post({ json: { email } })),
  ...stale(["access-requests"]),
});
export const removeAccess = mutationOptions({
  meta: DELETION,
  mutationFn: (request: number) => unwrap(rpc["access-requests"][":id"].$delete({ param: id(request) })),
  ...stale(["access-requests"]),
});

// Members and invitations
export const invite = mutationOptions({
  mutationFn: (json: { role: "admin" | "visitor"; email: string }) => unwrap(rpc.invitations.$post({ json })),
  ...stale(["members"]),
});
export const revokeInvitation = mutationOptions({
  meta: DELETION,
  mutationFn: (invitation: number) => unwrap(rpc.invitations[":id"].$delete({ param: id(invitation) })),
  ...stale(["members"]),
});
export const setMemberRole = mutationOptions({
  mutationFn: ({ member, role }: { member: number; role: "admin" | "visitor" }) =>
    unwrap(rpc.members[":id"].$put({ param: id(member), json: { role } })),
  ...stale(["members"]),
});
export const removeMember = mutationOptions({
  meta: DELETION,
  mutationFn: (member: number) => unwrap(rpc.members[":id"].$delete({ param: id(member) })),
  ...stale(["members"]),
});

/** Used through `useSignOut` (`features/auth/sign-out.ts`), which opens the sign-in page and then drops the data. */
export const signOut = mutationOptions({
  mutationFn: () => unwrap(rpc.session.$delete()),
});
export const requestAccess = mutationOptions({
  mutationFn: (json: { email: string; company?: string; locale: Locale }) =>
    unwrap(rpc.access.$post({ json })),
});

// The hosted version's subscription: each answers with a Stripe page to go to.
export const startCheckout = mutationOptions({
  mutationFn: () => unwrap(rpc.billing.checkout.$post()),
});
export const openBillingPortal = mutationOptions({
  mutationFn: () => unwrap(rpc.billing.portal.$post()),
});

// The operator's page.
export const operatorSignIn = mutationOptions({
  mutationFn: (json: { username: string; password: string }) => unwrap(rpc.admin.session.$post({ json })),
  ...stale(["operator"]),
});
export const operatorSignOut = mutationOptions({
  mutationFn: () => unwrap(rpc.admin.session.$delete()),
  ...stale(["operator"]),
});
export const operatorApprove = mutationOptions({
  mutationFn: (request: number) => unwrap(rpc.admin["access-requests"][":id"].$put({ param: id(request) })),
  ...stale(["operator", "access-requests"]),
});
export const operatorApproveEmail = mutationOptions({
  mutationFn: (email: string) => unwrap(rpc.admin["access-requests"].$post({ json: { email } })),
  ...stale(["operator", "access-requests"]),
});
export const operatorRemoveAccess = mutationOptions({
  meta: DELETION,
  mutationFn: (request: number) =>
    unwrap(rpc.admin["access-requests"][":id"].$delete({ param: id(request) })),
  ...stale(["operator", "access-requests"]),
});
export const operatorTelegramTest = mutationOptions({
  mutationFn: () => unwrap(rpc.admin["telegram-test"].$post()),
});

// The hosted Innkeep signs people in with Clerk: its session token opens one of ours (`web/server/clerk.ts`).
export const signInWithClerk = mutationOptions({
  mutationFn: (token: string) => unwrap(rpc.session.clerk.$post({ json: { token } })),
  ...anotherPerson,
});

// Guest messages
export const markConversationRead = mutationOptions({
  mutationFn: (conversation: number) => unwrap(rpc.messages[":id"].read.$put({ param: id(conversation) })),
  ...stale(["messages"], ["nav"]),
});
/** Keeps the host's reply and answers with the platform's reply address, for their mail app. */
export const addGuestReply = mutationOptions({
  mutationFn: ({ conversation, body }: { conversation: number; body: string }) =>
    unwrap(rpc.messages[":id"].replies.$post({ param: id(conversation), json: { body } })),
  ...stale(["messages"], ["nav"]),
});

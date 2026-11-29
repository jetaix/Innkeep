/**
 * Makes, or refreshes, the account App Review signs in with: an admin in a
 * space of its own, filled with sample properties and bookings around today.
 *
 *   REVIEW_PASSWORD='…' bun run review-account            # hello.apple@innkeep.club
 *   REVIEW_PASSWORD='…' bun run review-account other@example.com
 *
 * It works on the database the environment names, as the server does: for
 * innkeep.club, export TURSO_DATABASE_URL, TURSO_AUTH_TOKEN, TURSO_ORG,
 * TURSO_API_TOKEN and TURSO_GROUP_TOKEN from the production settings first.
 * Without them it uses the local data/innkeep.db.
 *
 * Without REVIEW_PASSWORD it chooses one and prints it once. The password is
 * never written to this repository: it goes in App Store Connect, under App
 * Review Information. Run it again before each submission to reset the data.
 */
import { randomBytes } from "node:crypto";
import { prepareReviewAccount, REVIEW_EMAIL } from "../src/features/members/review";

const email = process.argv[2] ?? REVIEW_EMAIL;
const chosen = process.env.REVIEW_PASSWORD?.trim();
const password = chosen || randomBytes(12).toString("base64url");
const where = process.env.TURSO_DATABASE_URL
  ? new URL(process.env.TURSO_DATABASE_URL).host
  : (process.env.DATABASE_PATH ?? "data/innkeep.db");

const done = await prepareReviewAccount({ email, password });
console.log(`${done.created ? "Created" : "Refreshed"} ${done.email} in space ${done.spaceId} (${where}).`);
console.log("Sample properties, stays, cleanings and costs are loaded around today.");
if (!chosen) console.log(`Password: ${password}\nKeep it in App Store Connect; it is not shown again.`);
process.exit(0);

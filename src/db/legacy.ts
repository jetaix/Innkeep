import type { Client } from "@libsql/client";

/**
 * The SQLite schema Innkeep used before it moved to Postgres, kept only to
 * bring an old SQLite file or Turso database up to date before its rows are
 * copied over (`src/db/move.ts`). Never append here: new migrations go in
 * `src/db/index.ts`.
 */
export const LEGACY_MIGRATIONS: string[] = [
  // 1: properties, listings, reservations, inbox
  `
CREATE TABLE IF NOT EXISTS properties (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  address TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  max_guests INTEGER NOT NULL DEFAULT 2,
  bedrooms INTEGER NOT NULL DEFAULT 1,
  bathrooms INTEGER NOT NULL DEFAULT 1,
  base_price INTEGER NOT NULL DEFAULT 100,
  currency TEXT NOT NULL DEFAULT 'EUR',
  check_in_time TEXT NOT NULL DEFAULT '15:00',
  check_out_time TEXT NOT NULL DEFAULT '11:00',
  house_rules TEXT NOT NULL DEFAULT '',
  ical_token TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS listings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  channel TEXT NOT NULL,
  listing_url TEXT NOT NULL DEFAULT '',
  ical_url TEXT NOT NULL DEFAULT '',
  title_override TEXT NOT NULL DEFAULT '',
  description_override TEXT NOT NULL DEFAULT '',
  published_hash TEXT,
  published_at INTEGER,
  last_synced_at INTEGER,
  last_sync_error TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS listings_property_channel ON listings(property_id, channel);
CREATE TABLE IF NOT EXISTS reservations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  source TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'reservation',
  external_uid TEXT,
  guest_name TEXT NOT NULL DEFAULT '',
  check_in TEXT NOT NULL,
  check_out TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'confirmed',
  channel_info TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS reservations_external ON reservations(property_id, source, external_uid);
CREATE TABLE IF NOT EXISTS conversations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  source TEXT NOT NULL,
  guest_name TEXT NOT NULL,
  external_thread_id TEXT,
  unread INTEGER NOT NULL DEFAULT 0,
  last_message_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS conversations_thread ON conversations(source, external_thread_id);
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  conversation_id INTEGER NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  direction TEXT NOT NULL,
  body TEXT NOT NULL,
  delivery TEXT NOT NULL DEFAULT 'delivered',
  sent_at INTEGER NOT NULL
);
`,
  // 2: money (reservation payouts, charges) and suggestions
  `
ALTER TABLE reservations ADD COLUMN amount INTEGER;
CREATE TABLE IF NOT EXISTS charges (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  property_id INTEGER REFERENCES properties(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'other',
  frequency TEXT NOT NULL,
  amount INTEGER NOT NULL,
  applies_to TEXT NOT NULL DEFAULT 'all',
  starts_on TEXT NOT NULL,
  ends_on TEXT,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS dismissed_suggestions (
  key TEXT PRIMARY KEY,
  dismissed_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS ai_advice (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  generated_at INTEGER NOT NULL,
  model TEXT NOT NULL,
  payload TEXT NOT NULL
);
`,
  // 3: details the browser extension reads from the host's own reservations page
  `
ALTER TABLE reservations ADD COLUMN external_code TEXT;
ALTER TABLE reservations ADD COLUMN guests INTEGER;
`,
  // 4: the channel's own id for a listing, so extension data lands on the right property
  `
ALTER TABLE listings ADD COLUMN external_id TEXT;
`,
  // 5: everything else the extension can read: booking date, platform status, price before fees, listing facts
  `
ALTER TABLE reservations ADD COLUMN booked_on TEXT;
ALTER TABLE reservations ADD COLUMN channel_status TEXT;
ALTER TABLE reservations ADD COLUMN gross_amount INTEGER;
ALTER TABLE reservations ADD COLUMN channel_fees INTEGER;
ALTER TABLE listings ADD COLUMN channel_details TEXT;
ALTER TABLE listings ADD COLUMN channel_details_at INTEGER;
`,
  // 6: the listing or room a stay was booked for, and small facts about the app itself
  `
ALTER TABLE reservations ADD COLUMN unit_name TEXT;
CREATE TABLE IF NOT EXISTS app_state (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`,
  // 7: the price of each night as each platform's calendar shows it
  `
CREATE TABLE IF NOT EXISTS nightly_prices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  source TEXT NOT NULL,
  plan TEXT NOT NULL DEFAULT '',
  date TEXT NOT NULL,
  amount INTEGER NOT NULL,
  note TEXT,
  seen_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS nightly_prices_night ON nightly_prices (property_id, source, plan, date);
`,
  // 8: what a guest is shown for a whole stay on the public listing page, fees and discounts included
  `
CREATE TABLE IF NOT EXISTS guest_quotes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  source TEXT NOT NULL,
  check_in TEXT NOT NULL,
  check_out TEXT NOT NULL,
  guests INTEGER,
  total INTEGER NOT NULL,
  original INTEGER,
  seen_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS guest_quotes_stay ON guest_quotes (property_id, source, check_in, check_out);
`,
  // 9: the listing as each platform's public page shows it
  `
ALTER TABLE listings ADD COLUMN public_preview TEXT;
ALTER TABLE listings ADD COLUMN public_preview_at INTEGER;
`,
  // 10: the reviews guests left on each platform, and the host's replies
  `
CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  source TEXT NOT NULL,
  external_key TEXT NOT NULL,
  author TEXT NOT NULL,
  rating REAL,
  scale INTEGER NOT NULL DEFAULT 5,
  reviewed_on TEXT,
  stay TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  negative TEXT NOT NULL DEFAULT '',
  reply TEXT NOT NULL DEFAULT '',
  seen_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS reviews_key ON reviews (property_id, source, external_key);
`,
  // 11: admin pages of a platform kept as shown (every amenity, every photo, policies…)
  `
CREATE TABLE IF NOT EXISTS channel_pages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  listing_id INTEGER NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  page TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  lines TEXT NOT NULL DEFAULT '[]',
  images TEXT NOT NULL DEFAULT '[]',
  seen_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS channel_pages_page ON channel_pages (listing_id, page);
`,
  // 12: cleaning schedule: who cleans which place, and the state of each cleaning
  `
ALTER TABLE properties ADD COLUMN cleaning_enabled INTEGER NOT NULL DEFAULT 1;
CREATE TABLE IF NOT EXISTS cleaners (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS cleaner_assignments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  cleaner_id INTEGER NOT NULL REFERENCES cleaners(id) ON DELETE CASCADE,
  priority INTEGER NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX IF NOT EXISTS cleaner_assignments_rank ON cleaner_assignments (property_id, priority);
CREATE TABLE IF NOT EXISTS cleanings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  cleaner_id INTEGER REFERENCES cleaners(id) ON DELETE SET NULL,
  notes TEXT NOT NULL DEFAULT '',
  manual INTEGER NOT NULL DEFAULT 0,
  done_at INTEGER
);
CREATE UNIQUE INDEX IF NOT EXISTS cleanings_day ON cleanings (property_id, date);
`,
  // 13: when the host was told on Telegram that a cleaning is needed
  `
ALTER TABLE cleanings ADD COLUMN notified_at INTEGER;
`,
  // 14: an Airbnb listing's number is in its address ("/rooms/123"): fill it in where it is missing
  `
UPDATE listings
SET external_id = CAST(CAST(substr(listing_url, instr(listing_url, '/rooms/') + 7) AS INTEGER) AS TEXT)
WHERE channel = 'airbnb'
  AND external_id IS NULL
  AND instr(listing_url, '/rooms/') > 0
  AND CAST(substr(listing_url, instr(listing_url, '/rooms/') + 7) AS INTEGER) > 0;
`,
  // 15: the calendar link Airbnb exports carries the number too ("/calendar/ical/123.ics")
  `
UPDATE listings
SET external_id = CAST(CAST(substr(ical_url, instr(ical_url, '/calendar/ical/') + 15) AS INTEGER) AS TEXT)
WHERE channel = 'airbnb'
  AND external_id IS NULL
  AND instr(ical_url, 'airbnb.') > 0
  AND instr(ical_url, '/calendar/ical/') > 0
  AND CAST(substr(ical_url, instr(ical_url, '/calendar/ical/') + 15) AS INTEGER) > 0;
`,
  // 16: messages read from a platform's inbox are recognised when read again
  `
ALTER TABLE messages ADD COLUMN external_key TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS messages_external ON messages (conversation_id, external_key);
`,
  // 17: whether the cleaner was asked for a cleaning, and whether they agreed
  `
ALTER TABLE cleanings ADD COLUMN request TEXT NOT NULL DEFAULT 'none';
`,
  // 18: what happened to a stay (new, cancelled, dates changed), for the browser's notifications
  `
CREATE TABLE IF NOT EXISTS reservation_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reservation_id INTEGER NOT NULL REFERENCES reservations(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  at INTEGER NOT NULL
);
`,
  // 19: loans to repay, counted as a monthly cost until the last payment
  `
CREATE TABLE IF NOT EXISTS loans (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  property_id INTEGER REFERENCES properties(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  principal INTEGER NOT NULL,
  rate INTEGER NOT NULL,
  months INTEGER NOT NULL,
  insurance INTEGER NOT NULL DEFAULT 0,
  starts_on TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
`,
  // 20: a loan's amortisation table, imported from the bank's own
  `
CREATE TABLE IF NOT EXISTS loan_payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  loan_id INTEGER NOT NULL REFERENCES loans(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  interest INTEGER NOT NULL,
  capital INTEGER NOT NULL,
  insurance INTEGER NOT NULL DEFAULT 0,
  remaining INTEGER
);
CREATE UNIQUE INDEX IF NOT EXISTS loan_payments_date ON loan_payments (loan_id, date);
`,
  // 21: members with a role, and the invitations that bring them in
  `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS users_email ON users (email);
CREATE TABLE IF NOT EXISTS invitations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  token_hash TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS invitations_token ON invitations (token_hash);
`,
  // 22: a loan's monthly payment as the borrower typed it, insurance included
  `
ALTER TABLE loans ADD COLUMN payment INTEGER;
`,
  // 23: accounts. A space is one household's Innkeep, and every user and invitation belongs to one.
  // Members invited before spaces existed shared the host's data: they get the space that holds it.
  `
CREATE TABLE IF NOT EXISTS spaces (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  store TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
ALTER TABLE users ADD COLUMN space_id INTEGER NOT NULL DEFAULT 0;
ALTER TABLE invitations ADD COLUMN space_id INTEGER NOT NULL DEFAULT 0;
ALTER TABLE invitations ADD COLUMN user_id INTEGER;
INSERT INTO spaces (name, store, created_at)
SELECT 'Innkeep', '', 0 WHERE EXISTS (SELECT 1 FROM users);
UPDATE users SET space_id = (SELECT id FROM spaces WHERE store = '' ORDER BY id LIMIT 1) WHERE space_id = 0;
UPDATE invitations SET space_id = COALESCE((SELECT id FROM spaces WHERE store = '' ORDER BY id LIMIT 1), 0) WHERE space_id = 0;
`,
  // 24: requests for access while sign-up is in beta, and the addresses the host let in
  `
CREATE TABLE IF NOT EXISTS access_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL,
  locale TEXT NOT NULL DEFAULT 'en',
  status TEXT NOT NULL DEFAULT 'pending',
  created_at INTEGER NOT NULL,
  approved_at INTEGER
);
CREATE UNIQUE INDEX IF NOT EXISTS access_requests_email ON access_requests (email);
`,
  // 25: rentals like the host's, read from a platform's search for one stay
  `
CREATE TABLE IF NOT EXISTS similar_searches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  source TEXT NOT NULL,
  check_in TEXT NOT NULL,
  check_out TEXT NOT NULL,
  guests INTEGER NOT NULL,
  bedrooms INTEGER NOT NULL,
  place TEXT NOT NULL,
  requested_at INTEGER NOT NULL,
  read_at INTEGER
);
CREATE UNIQUE INDEX IF NOT EXISTS similar_searches_stay ON similar_searches (property_id, source, check_in, check_out);
CREATE TABLE IF NOT EXISTS similar_listings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  search_id INTEGER NOT NULL REFERENCES similar_searches(id) ON DELETE CASCADE,
  external_id TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL DEFAULT '',
  total INTEGER NOT NULL,
  original INTEGER,
  rating REAL,
  reviews INTEGER,
  bedrooms INTEGER,
  position INTEGER NOT NULL,
  seen_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS similar_listings_rental ON similar_listings (search_id, external_id);
`,
  // 26: the phones that asked to be told about new and cancelled bookings, through Expo's push service
  `
CREATE TABLE IF NOT EXISTS push_devices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  token TEXT NOT NULL,
  user_id INTEGER NOT NULL,
  locale TEXT NOT NULL DEFAULT 'en',
  created_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS push_devices_token ON push_devices (token);
`,
  // 27: the phones that asked for the day's Live Activity, started and updated through Apple's push service
  `
CREATE TABLE IF NOT EXISTS live_activity_devices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  start_token TEXT NOT NULL,
  update_token TEXT,
  user_id INTEGER NOT NULL,
  locale TEXT NOT NULL DEFAULT 'en',
  sandbox INTEGER NOT NULL DEFAULT 0,
  generation TEXT NOT NULL,
  shape TEXT NOT NULL,
  layout INTEGER NOT NULL,
  day TEXT NOT NULL DEFAULT '',
  sent TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS live_activity_devices_start_token ON live_activity_devices (start_token);
`,
  // 28: the hosted version's subscription, kept on each space, and the outside account (Clerk) a person signs in with.
  // Spaces that exist already get their 7 days of trial from now, not from when they were made.
  `
ALTER TABLE spaces ADD COLUMN trial_ends_at INTEGER;
ALTER TABLE spaces ADD COLUMN plan TEXT NOT NULL DEFAULT 'none';
ALTER TABLE spaces ADD COLUMN paid_until INTEGER;
ALTER TABLE spaces ADD COLUMN paid_through TEXT;
ALTER TABLE spaces ADD COLUMN stripe_customer TEXT;
ALTER TABLE spaces ADD COLUMN stripe_subscription TEXT;
UPDATE spaces SET trial_ends_at = CAST(strftime('%s', 'now') AS INTEGER) * 1000 + 604800000 WHERE trial_ends_at IS NULL;
CREATE TABLE IF NOT EXISTS identities (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  provider TEXT NOT NULL,
  subject TEXT NOT NULL,
  user_id INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS identities_subject ON identities (provider, subject);
`,
  // 29: passkeys were kept here for a while; the hosted version now leaves them to Clerk.
  `
DROP TABLE IF EXISTS passkeys;
`,
];

/** One statement per entry: a hosted database takes them as a batch, not as a script. */
const statements = (script: string) =>
  script
    .split(/;\s*(?:\n|$)/)
    .map((statement) => statement.trim())
    .filter(Boolean);

/**
 * Brings the schema up to date. The version used to live in SQLite's
 * `user_version`, which a hosted database does not keep, so it is read once
 * from there and kept in a table from then on.
 */
export async function migrateLegacy(client: Client) {
  await client.execute("CREATE TABLE IF NOT EXISTS innkeep_schema (version INTEGER NOT NULL)");
  let current = (await client.execute("SELECT version FROM innkeep_schema")).rows[0]?.version as
    | number
    | undefined;
  if (current == null) {
    const legacy = await client.execute("PRAGMA user_version").catch(() => null);
    current = Number(legacy?.rows[0]?.user_version ?? 0);
    await client.execute({ sql: "INSERT INTO innkeep_schema (version) VALUES (?)", args: [current] });
  }
  for (let version = current; version < LEGACY_MIGRATIONS.length; version++) {
    await client.batch(
      [
        ...statements(LEGACY_MIGRATIONS[version]),
        { sql: "UPDATE innkeep_schema SET version = ?", args: [version + 1] },
      ],
      "write",
    );
  }
}

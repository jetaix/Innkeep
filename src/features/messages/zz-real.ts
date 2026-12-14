import PostalMime from "postal-mime";
import fs from "node:fs";
import { parseAirbnbMessageEmail } from "./airbnb-email";
for (const f of fs.readdirSync("/tmp/airbnb-mail").filter((f) => f.startsWith("1a"))) {
  const e = await PostalMime.parse(fs.readFileSync(`/tmp/airbnb-mail/${f}`));
  const h = (k: string) => e.headers.find((x) => x.key === k)?.value ?? null;
  const r = parseAirbnbMessageEmail({ from: e.from?.address ?? "", replyTo: e.replyTo?.[0]?.address ?? null, text: e.text ?? "", template: h("x-template") });
  console.log(f, h("x-template"), h("x-locale"), r ? JSON.stringify({ g: r.guestName, ci: r.checkIn, co: r.checkOut, l: !!r.listingId, n: r.messages.map((m) => [m.author, m.role, m.text.length, !!m.original, m.fromHost]) }) : "NULL");
}

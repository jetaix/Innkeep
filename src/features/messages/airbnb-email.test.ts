import { describe, expect, it } from "vitest";
import { FRENCH } from "./fixtures";
import { isAirbnbMessageEmail, parseAirbnbMessageEmail, properName, readDates } from "./airbnb-email";

const parts = { from: "Airbnb <express@airbnb.com>", replyTo: "abc123@reply.airbnb.com", text: FRENCH };

describe("parseAirbnbMessageEmail", () => {
  it("reads a French guest message with Airbnb's translation", () => {
    expect(parseAirbnbMessageEmail({ ...parts, template: "MESSAGING_NEW_MESSAGE_EMAIL_DIGEST" })).toEqual({
      threadId: "1234567890",
      replyTo: "abc123@reply.airbnb.com",
      listingId: "9876543210",
      guestName: "Clara",
      checkIn: "2027-01-10",
      checkOut: "2027-01-13",
      messages: [
        {
          author: "Clara",
          role: "Responsable de la réservation",
          text: "Hi! Can we drop the bags at noon?",
          original: "Hallo! Können wir die Taschen um 12 Uhr abstellen?",
          fromHost: false,
        },
      ],
    });
  });

  it("keeps a message of several paragraphs and reads a digest of two authors", () => {
    const text = FRENCH.replace(
      "   Hi! Can we drop the bags at noon?\n   \n   Traduit automatiquement à partir du message original :\n   \n   Hallo! Können wir die Taschen um 12 Uhr abstellen?",
      "   Bonjour !\n   \n   Le parking est-il gratuit ?\n   \n   SAM\n   \n   Hôte\n   \n   Oui, devant la porte.",
    );
    const read = parseAirbnbMessageEmail({ ...parts, text });
    expect(read?.guestName).toBe("Clara");
    expect(read?.messages).toEqual([
      {
        author: "Clara",
        role: "Responsable de la réservation",
        text: "Bonjour !\n\nLe parking est-il gratuit ?",
        original: null,
        fromHost: false,
      },
      { author: "Sam", role: "Hôte", text: "Oui, devant la porte.", original: null, fromHost: true },
    ]);
  });

  it("leaves other Airbnb emails and look-alikes alone", () => {
    expect(parseAirbnbMessageEmail({ ...parts, template: "RESERVATION_CONFIRMED" })).toBeNull();
    expect(parseAirbnbMessageEmail({ ...parts, from: "express@airbnb.evil.example" })).toBeNull();
    expect(parseAirbnbMessageEmail({ ...parts, replyTo: null })).toBeNull();
    expect(parseAirbnbMessageEmail({ ...parts, text: "Nouvelle réservation confirmée !" })).toBeNull();
    expect(isAirbnbMessageEmail({ from: "Airbnb <express@airbnb.fr>", replyTo: "x@reply.airbnb.com" })).toBe(
      true,
    );
  });
});

describe("readDates", () => {
  it("reads French and English dates", () => {
    expect(readDates("1 mai 2027   4 mai 2027")).toEqual(["2027-05-01", "2027-05-04"]);
    expect(readDates("1er août 2027")).toEqual(["2027-08-01"]);
    expect(readDates("Sat, May 1, 2027")).toEqual(["2027-05-01"]);
    expect(readDates("16:00")).toEqual([]);
  });
});

describe("properName", () => {
  it("undoes Airbnb's capitals", () => {
    expect(properName("JEAN-PIERRE")).toBe("Jean-Pierre");
    expect(properName("ÉLODIE")).toBe("Élodie");
    expect(properName("McKenzie")).toBe("McKenzie");
  });
});

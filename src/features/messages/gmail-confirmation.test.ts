import { describe, expect, it } from "vitest";
import { readForwardingConfirmation } from "./gmail-confirmation";

describe("readForwardingConfirmation", () => {
  it("reads Gmail's code, link and mailbox, in English and French", () => {
    const text =
      "To allow host@gmail.com to automatically forward mail, click:\nhttps://mail-settings.google.com/mail/vf-%5BANGjdJ%5D-abc\n";
    expect(
      readForwardingConfirmation({
        from: "Gmail Team <forwarding-noreply@google.com>",
        subject: "(#123456789) Gmail Forwarding Confirmation - Receive Mail from host@gmail.com",
        text,
      }),
    ).toEqual({
      code: "123456789",
      link: "https://mail-settings.google.com/mail/vf-%5BANGjdJ%5D-abc",
      mailbox: "host@gmail.com",
    });
    expect(
      readForwardingConfirmation({
        from: "forwarding-noreply@google.com",
        subject: "(n° 987654321) Confirmation de transfert Gmail - Recevoir des e-mails de host@gmail.com",
        text: "",
      })?.code,
    ).toBe("987654321");
  });

  it("ignores everything else", () => {
    expect(
      readForwardingConfirmation({ from: "someone@example.com", subject: "(#123456789)", text: "" }),
    ).toBeNull();
  });
});

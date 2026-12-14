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

  it("keeps the approval link when Gmail sends no code, and never the cancel link", () => {
    const text = [
      "etaixhost@gmail.com a demandé à transférer automatiquement ses",
      "messages vers votre adresse e-mail",
      "(m1-abc@in.example.com).",
      "",
      "https://mail-settings.google.com/mail/vf-%5BANGjdJ9Ag%5D-BvLpkg",
      "",
      "cliquez sur le lien suivant pour annuler la validation",
      ": https://mail-settings.google.com/mail/uf-%5BANGjdJ-L6%5D-BvLpkg",
    ].join("\n");
    expect(
      readForwardingConfirmation({
        from: '"L\'équipe Gmail" <forwarding-noreply@google.com>',
        subject: "(Gmail) Confirmation de transfert – Recevez les messages de host@gmail.com",
        text,
      }),
    ).toEqual({
      code: null,
      link: "https://mail-settings.google.com/mail/vf-%5BANGjdJ9Ag%5D-BvLpkg",
      mailbox: "host@gmail.com",
    });
  });

  it("ignores everything else", () => {
    expect(
      readForwardingConfirmation({ from: "someone@example.com", subject: "(#123456789)", text: "" }),
    ).toBeNull();
  });
});

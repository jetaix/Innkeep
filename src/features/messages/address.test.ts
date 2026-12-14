import { describe, expect, it } from "vitest";
import { findInboxSpace, inboxAddress, inboxSpace } from "./address";

describe("inbox addresses", () => {
  const address = inboxAddress("secret", 12, "In.Innkeep.club");

  it("are signed, so the space can be read back but not guessed", () => {
    expect(address).toMatch(/^m12-[0-9a-f]{20}@in\.innkeep\.club$/);
    expect(inboxSpace("secret", address, "in.innkeep.club")).toBe(12);
    expect(inboxSpace("secret", address.toUpperCase(), "in.innkeep.club")).toBe(12);
    expect(inboxSpace("other", address, "in.innkeep.club")).toBeNull();
    expect(inboxSpace("secret", address.replace("m12-", "m13-"), "in.innkeep.club")).toBeNull();
    expect(inboxSpace("secret", address, "example.com")).toBeNull();
  });

  it("are found among the recipients of a forwarded email", () => {
    expect(findInboxSpace("secret", ["host@gmail.com", `Innkeep <${address}>`], "in.innkeep.club")).toBe(12);
    expect(findInboxSpace("secret", ["host@gmail.com"], "in.innkeep.club")).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { doorAddress } from "./door-address";

describe("doorAddress", () => {
  it("brings the person back to the sign-in page", () => {
    expect(doorAddress("https://innkeep.club/login")).toBe("https://innkeep.club/login");
  });

  it("drops `out`, which would sign them straight out again", () => {
    expect(doorAddress("https://innkeep.club/login?out=true")).toBe("https://innkeep.club/login");
  });

  it("drops Clerk's own steps", () => {
    expect(doorAddress("https://innkeep.club/signup#/verify-email-address")).toBe(
      "https://innkeep.club/signup",
    );
  });

  it("keeps what the iPhone app's sign-in needs", () => {
    const app = "https://innkeep.club/app-sign-in?challenge=abc&return=club.innkeep.main%3A%2Fclerk";
    expect(doorAddress(app)).toBe(app);
  });
});

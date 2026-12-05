import { describe, expect, it } from "vitest";
import { handOffLink } from "./links";

describe("handOffLink", () => {
  it("writes the request into the assistant's own link, encoded", () => {
    expect(handOffLink("claude", "Install Innkeep & help me\nplease")).toBe(
      "https://claude.ai/new?q=Install%20Innkeep%20%26%20help%20me%0Aplease",
    );
    expect(handOffLink("chatgpt", "a b")).toBe("https://chatgpt.com/?q=a%20b");
    expect(handOffLink("claudeCode", "a b")).toBe("claude-cli://open?q=a%20b");
    expect(handOffLink("codex", "a b")).toBe("codex://new?prompt=a%20b");
  });

  it("gives no link to a website for a request that holds a secret", () => {
    expect(handOffLink("claude", "token abc", true)).toBeNull();
    expect(handOffLink("chatgpt", "token abc", true)).toBeNull();
    expect(handOffLink("claudeCode", "token abc", true)).not.toBeNull();
    expect(handOffLink("codex", "token abc", true)).not.toBeNull();
  });

  it("gives no link for a request the assistant's link would refuse", () => {
    expect(handOffLink("claudeCode", "x".repeat(5000))).not.toBeNull();
    expect(handOffLink("claudeCode", "x".repeat(5001))).toBeNull();
  });
});

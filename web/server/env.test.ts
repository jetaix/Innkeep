import { afterEach, describe, expect, test } from "vitest";
import { publicOrigin } from "./env";

const reached = (host: string, proto = "https") => ({
  url: `${proto}://${host}/api/app/extension`,
  header: (name: string) => (name === "host" ? host : name === "x-forwarded-proto" ? proto : undefined),
});

describe("publicOrigin", () => {
  const before = process.env.APP_URL;
  afterEach(() => {
    if (before === undefined) delete process.env.APP_URL;
    else process.env.APP_URL = before;
  });

  test("gives the address the page was reached at when APP_URL only redirects to it", () => {
    process.env.APP_URL = "https://innkeep.club";
    expect(publicOrigin(reached("www.innkeep.club"))).toBe("https://www.innkeep.club");
  });

  test("keeps APP_URL when the page was reached at another name", () => {
    process.env.APP_URL = "https://innkeep.example.com/";
    expect(publicOrigin(reached("192.168.1.20:3000", "http"))).toBe("https://innkeep.example.com");
    expect(publicOrigin(reached("innkeep.example.com"))).toBe("https://innkeep.example.com");
  });

  test("is null without APP_URL, so the page uses its own address", () => {
    delete process.env.APP_URL;
    expect(publicOrigin(reached("localhost:3000", "http"))).toBeNull();
  });
});

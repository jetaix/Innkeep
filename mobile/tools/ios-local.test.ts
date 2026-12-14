import { describe, expect, it } from "vitest";
import { ASC_ISSUER_ID, ascKeyEnv, keyFolders } from "./ios-local.mjs";

const folders = keyFolders("/Users/me");
const disk = (files: Record<string, string[]>) => (folder: string) => files[folder] ?? [];

describe("how ios:local signs in to Apple", () => {
  it("uses the API key in ~/.appstoreconnect, with no Apple ID and no capability sync", () => {
    const env = ascKeyEnv({}, folders, disk({ "/Users/me/.appstoreconnect": ["AuthKey_3M95A8H4L8.p8"] }));
    expect(env).toEqual({
      EXPO_ASC_API_KEY_PATH: "/Users/me/.appstoreconnect/AuthKey_3M95A8H4L8.p8",
      EXPO_ASC_KEY_ID: "3M95A8H4L8",
      EXPO_ASC_ISSUER_ID: ASC_ISSUER_ID,
      EXPO_APPLE_TEAM_ID: "8E752HCMRN",
      EXPO_NO_CAPABILITY_SYNC: "1",
    });
  });

  it("prefers private_keys/, Apple's own folder", () => {
    const env = ascKeyEnv(
      {},
      folders,
      disk({
        "/Users/me/.appstoreconnect/private_keys": ["AuthKey_3M95A8H4L8.p8"],
        "/Users/me/.appstoreconnect": ["AuthKey_3M95A8H4L8.p8"],
      }),
    );
    expect(env?.EXPO_ASC_API_KEY_PATH).toBe("/Users/me/.appstoreconnect/private_keys/AuthKey_3M95A8H4L8.p8");
  });

  it("takes another key's ID from its file name", () => {
    const env = ascKeyEnv({}, folders, disk({ "/Users/me/private_keys": ["AuthKey_ABC123.p8"] }));
    expect(env?.EXPO_ASC_KEY_ID).toBe("ABC123");
  });

  it("keeps what the environment already says", () => {
    const env = ascKeyEnv(
      { EXPO_ASC_API_KEY_PATH: "/keys/AuthKey_ZZZ.p8", EXPO_NO_CAPABILITY_SYNC: "0" },
      folders,
      disk({ "/keys": ["AuthKey_ZZZ.p8"] }),
    );
    expect(env?.EXPO_ASC_KEY_ID).toBe("ZZZ");
    expect(env?.EXPO_NO_CAPABILITY_SYNC).toBe("0");
  });

  it("stops when the given key does not exist", () => {
    expect(() => ascKeyEnv({ EXPO_ASC_API_KEY_PATH: "/nowhere/AuthKey_X.p8" }, folders, disk({}))).toThrow(
      /does not exist/,
    );
  });

  it("leaves the Apple ID sign-in when there is no key", () => {
    expect(ascKeyEnv({}, folders, disk({}))).toBeNull();
  });
});

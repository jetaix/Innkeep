import { describe, expect, it } from "vitest";
import { signingOf } from "../.ci/eas-credentials.mjs";

const target = (certificate: string) => ({
  distributionCertificate: { dataBase64: certificate, password: "pw" },
  provisioningProfileBase64: "cHJvZmlsZQ==",
});

describe("the credentials Expo hands a device build", () => {
  it("are read for the app's target", () => {
    expect(signingOf(JSON.stringify({ Innkeep: target("YQ==") }))).toEqual({
      name: "Innkeep",
      certificate: "YQ==",
      password: "pw",
      profile: "cHJvZmlsZQ==",
      widgetsProfile: null,
    });
  });

  it("are the app's own when an extension has some too", () => {
    const both = { InnkeepWidgets: target("d2lkZ2V0"), Innkeep: target("YXBw") };
    const signing = signingOf(JSON.stringify(both));
    expect(signing?.certificate).toBe("YXBw");
    expect(signing?.widgetsProfile).toBe("cHJvZmlsZQ==");
  });

  it("are none when the build was given nothing, or something else", () => {
    expect(signingOf("")).toBeNull();
    expect(signingOf("undefined")).toBeNull();
    expect(signingOf("{}")).toBeNull();
    expect(signingOf(JSON.stringify({ Innkeep: { distributionCertificate: {} } }))).toBeNull();
  });
});

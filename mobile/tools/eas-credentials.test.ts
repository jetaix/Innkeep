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
      safariProfile: null,
      clipProfile: null,
    });
  });

  it("include the Safari extension's profile when the build names that target", () => {
    const safari = { ...target("c2FmYXJp"), provisioningProfileBase64: "c2FmYXJp" };
    const all = { InnkeepSafari: safari, InnkeepWidgets: target("d2lkZ2V0"), Innkeep: target("YXBw") };
    const signing = signingOf(JSON.stringify(all));
    expect(signing?.name).toBe("Innkeep");
    expect(signing?.safariProfile).toBe("c2FmYXJp");
    expect(signing?.widgetsProfile).toBe("cHJvZmlsZQ==");
  });

  it("include the App Clip's profile when the build names that target", () => {
    const clip = { ...target("Y2xpcA=="), provisioningProfileBase64: "Y2xpcA==" };
    const all = { InnkeepClip: clip, InnkeepWidgets: target("d2lkZ2V0"), Innkeep: target("YXBw") };
    const signing = signingOf(JSON.stringify(all));
    expect(signing?.name).toBe("Innkeep");
    expect(signing?.clipProfile).toBe("Y2xpcA==");
    expect(signing?.certificate).toBe("YXBw");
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

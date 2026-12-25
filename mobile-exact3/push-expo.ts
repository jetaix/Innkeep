import { fetch } from "./http";
// Expo's push token exchange, copied from Exact 2's @exact/push/expo (exact2-final),
// which Exact 3 does not ship: the Innkeep sends alerts through Expo's push service.
export interface ExpoPushApp {
  extra: { eas: { projectId: string } };
}

export interface ExpoPushSubscription {
  apple?: {
    deviceToken: string;
    appId: string;
    installationId: string;
    environment?: "development" | "production" | null;
  } | null;
  android?: { installationId: string; token: string; appId: string } | null;
}

export interface ExpoPushOptions {
  /** APNs's sandbox (true) or production (false), when the subscription does not say. */
  development?: boolean;
}

/** Exchange the current APNs or FCM token with Expo. Call again when pushSubscription changes; send the result to your server. */
export async function getExpoPushTokenAsync(
  subscription: ExpoPushSubscription,
  app: ExpoPushApp,
  options: ExpoPushOptions = {},
): Promise<{ type: "expo"; data: string }> {
  const device = deviceOf(subscription);
  const projectId = app.extra?.eas?.projectId;
  if (!device)
    throw new TypeError("Expo push needs an APNs device token, or an Android FCM token and installationId");
  if (!projectId) throw new TypeError("app.json extra.eas.projectId is required for Expo push");
  if (!device.appId) throw new TypeError(`${device.platform} push subscription must name its application id`);
  if (!device.installation)
    throw new TypeError(`${device.platform} push subscription must name its installationId`);
  const development =
    device.type === "apns" ? apnsDevelopment(device.environment, options.development) : false;
  const response = await fetch("https://exp.host/--/api/v2/push/getExpoPushToken", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      type: device.type,
      deviceId: await expoDeviceId(device.installation),
      development,
      appId: device.appId,
      deviceToken: device.token,
      projectId,
    }),
  });
  if (!response.ok) {
    const detail = (await response.text().catch(() => "")).slice(0, 500);
    throw new Error(`Expo push token exchange failed (${response.status})${detail ? ` ${detail}` : ""}`);
  }
  const result = (await response.json()) as { data?: { expoPushToken?: unknown } } | null;
  if (typeof result?.data?.expoPushToken !== "string" || !result.data.expoPushToken) {
    throw new Error("Expo push token exchange returned no expoPushToken");
  }
  return { type: "expo", data: result.data.expoPushToken };
}

/**
 * What Expo's exchange takes from a platform's credential. `installation` seeds Expo's per-installation UUID, so it
 * stays the same across token rotation: Firebase's case-sensitive installation ID, or the UUID the Apple package keeps
 * in the Keychain for the installation.
 */
function deviceOf({ apple, android }: ExpoPushSubscription) {
  if (apple?.deviceToken) {
    return {
      type: "apns" as const,
      platform: "Apple",
      token: apple.deviceToken,
      installation: apple.installationId,
      appId: apple.appId,
      environment: apple.environment,
    };
  }
  if (android?.token && android.installationId) {
    return {
      type: "fcm" as const,
      platform: "Android",
      token: android.token,
      installation: android.installationId,
      appId: android.appId,
    };
  }
  return null;
}

/** Expo's `development` for an APNs token: the environment the host read, else the one the app states. */
function apnsDevelopment(environment: unknown, stated: unknown): boolean {
  if (environment == null) {
    if (typeof stated !== "boolean")
      throw new TypeError(
        "Expo push needs options.development for an APNs token: true when the build registers with the APNs sandbox",
      );
    return stated;
  }
  if (environment !== "development" && environment !== "production") {
    throw new TypeError(
      `subscription.apple.environment must be "development", "production" or null, not ${JSON.stringify(environment)}`,
    );
  }
  if (stated !== undefined && stated !== (environment === "development")) {
    throw new TypeError(
      `Expo push options.development (${String(stated)}) contradicts subscription.apple.environment ("${environment}")`,
    );
  }
  return environment === "development";
}

async function expoDeviceId(installation: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(installation));
  const bytes = new Uint8Array(digest, 0, 16);
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

import "server-only";
import { createPrivateKey, createSign } from "node:crypto";
import { connect } from "node:http2";

/**
 * Apple's push service, asked directly: Expo's service sends notifications,
 * not the pushes that start and update a Live Activity. It needs the team's
 * APNs key, the one Expo also holds for the notifications:
 *
 *   APNS_KEY        the .p8 file's text (its line breaks may be written \n)
 *   APNS_KEY_ID     the key's ID, ten characters
 *   APNS_TEAM_ID    the Apple team's ID
 *   APNS_BUNDLE_ID  the app's identifier, club.innkeep.main unless said
 *
 * Without the first three, no Live Activity is started and the app is told so.
 */
const HOSTS = { production: "https://api.push.apple.com", sandbox: "https://api.sandbox.push.apple.com" };

export type ApnsMessage = {
  token: string;
  /** A build signed for development is reached through Apple's sandbox. */
  sandbox: boolean;
  body: unknown;
};

/** Apple's answer for one message: 200, or the status and its reason ("BadDeviceToken", "Unregistered"…). */
export type ApnsAnswer = { status: number; reason: string };

const settings = () => ({
  key: (process.env.APNS_KEY ?? "").replace(/\\n/g, "\n").trim(),
  keyId: (process.env.APNS_KEY_ID ?? "").trim(),
  teamId: (process.env.APNS_TEAM_ID ?? "").trim(),
  bundleId: (process.env.APNS_BUNDLE_ID ?? "").trim() || "club.innkeep.main",
});

/** Whether this Innkeep can reach Apple's push service at all. */
export function apnsConfigured(): boolean {
  const { key, keyId, teamId } = settings();
  return key !== "" && keyId !== "" && teamId !== "";
}

const base64url = (value: string | Buffer) => Buffer.from(value).toString("base64url");

/** The token Apple asks for with each request: who sends, signed with the team's key. Good for an hour. */
export function providerToken(key: string, keyId: string, teamId: string, now: number): string {
  const head = base64url(JSON.stringify({ alg: "ES256", kid: keyId }));
  const claims = base64url(JSON.stringify({ iss: teamId, iat: Math.floor(now / 1000) }));
  const signature = createSign("SHA256")
    .update(`${head}.${claims}`)
    .sign({ key: createPrivateKey(key), dsaEncoding: "ieee-p1363" });
  return `${head}.${claims}.${base64url(signature)}`;
}

/** Sends to one of Apple's hosts over a single connection, and answers in the order asked. */
function sendTo(host: string, messages: ApnsMessage[], authorization: string, topic: string) {
  return new Promise<ApnsAnswer[]>((resolve) => {
    const answers: ApnsAnswer[] = messages.map(() => ({ status: 0, reason: "unreachable" }));
    const session = connect(host);
    let left = messages.length;
    const settle = () => {
      if (--left <= 0) session.close();
    };
    session.setTimeout(15_000, () => session.destroy());
    session.on("error", () => undefined);
    session.on("close", () => resolve(answers));
    messages.forEach((message, index) => {
      const request = session.request({
        ":method": "POST",
        ":path": `/3/device/${message.token}`,
        authorization,
        "apns-topic": topic,
        "apns-push-type": "liveactivity",
        "apns-priority": "10",
        "content-type": "application/json",
      });
      let text = "";
      request.setEncoding("utf8");
      request.on("response", (headers) => {
        answers[index] = { status: Number(headers[":status"]) || 0, reason: "" };
      });
      request.on("data", (chunk: string) => {
        text += chunk;
      });
      request.on("end", () => {
        try {
          const reason = (JSON.parse(text) as { reason?: unknown }).reason;
          if (typeof reason === "string") answers[index].reason = reason;
        } catch {
          // A success has no body.
        }
      });
      request.on("error", () => undefined);
      request.on("close", settle);
      request.end(JSON.stringify(message.body));
    });
  });
}

/**
 * Apple's service behind one name, so a test can stand in for it. Every
 * message gets an answer, in the order asked; one Apple never heard is status 0.
 */
export const apns = {
  async send(messages: ApnsMessage[]): Promise<ApnsAnswer[]> {
    const { key, keyId, teamId, bundleId } = settings();
    const authorization = `bearer ${providerToken(key, keyId, teamId, Date.now())}`;
    const topic = `${bundleId}.push-type.liveactivity`;
    const answers: ApnsAnswer[] = messages.map(() => ({ status: 0, reason: "unreachable" }));
    for (const sandbox of [false, true]) {
      const indexes = messages.flatMap((message, index) => (message.sandbox === sandbox ? [index] : []));
      if (indexes.length === 0) continue;
      const got = await sendTo(
        sandbox ? HOSTS.sandbox : HOSTS.production,
        indexes.map((index) => messages[index]),
        authorization,
        topic,
      );
      indexes.forEach((index, at) => {
        answers[index] = got[at];
      });
    }
    return answers;
  },
};

/** Apple says this token will never work again: the app was removed, or the token replaced. */
export const tokenGone = (answer: ApnsAnswer) =>
  answer.status === 410 || (answer.status === 400 && answer.reason === "BadDeviceToken");

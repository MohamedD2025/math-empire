import {
  createCipheriv,
  createPrivateKey,
  createPublicKey,
  diffieHellman,
  generateKeyPairSync,
  hkdfSync,
  randomBytes,
  sign as signJwt,
  type KeyObject,
} from "node:crypto";
import { VAPID_PUBLIC_KEY } from "./push-config";
import { isAllowedPushEndpoint } from "./push-endpoint";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const SUBSCRIPTIONS_KEY = "math_empire_push_subscriptions";
const VAPID_SUBJECT = "https://math-empire-mohammed-hamada-dawaba.vercel.app";
const MAX_PUSH_USERS_PER_PAGE = 1000;

type StoredSubscription = {
  endpoint: string;
  expirationTime?: number | null;
  keys: { p256dh: string; auth: string };
  addedAt?: string;
};

type ChatMessage = {
  id: string;
  user_id: string;
  body: string;
  attachment_name: string | null;
};

type EcJwk = { kty: "EC"; crv: "P-256"; x: string; y: string; d: string };

let vapidPrivateKey: KeyObject | null = null;
const vapidTokenCache = new Map<string, { token: string; expiresAt: number }>();

function toBase64Url(value: Buffer | Uint8Array | string): string {
  return Buffer.from(value).toString("base64url");
}

function fromBase64Url(value: string): Buffer {
  return Buffer.from(value, "base64url");
}

function getVapidPrivateKey() {
  if (vapidPrivateKey) return vapidPrivateKey;
  const raw = process.env["VAPID_PRIVATE_KEY"];
  if (!raw) throw new Error("Missing VAPID_PRIVATE_KEY.");
  const jwk = JSON.parse(raw) as EcJwk;
  if (jwk.kty !== "EC" || jwk.crv !== "P-256" || !jwk.d || !jwk.x || !jwk.y) {
    throw new Error("Invalid VAPID private key configuration.");
  }
  vapidPrivateKey = createPrivateKey({ key: jwk as never, format: "jwk" });
  return vapidPrivateKey;
}

function createVapidToken(origin: string): string {
  const cached = vapidTokenCache.get(origin);
  const now = Math.floor(Date.now() / 1000);
  if (cached && cached.expiresAt > now + 60) return cached.token;

  const header = toBase64Url(JSON.stringify({ typ: "JWT", alg: "ES256" }));
  const payload = toBase64Url(
    JSON.stringify({ aud: origin, exp: now + 12 * 60 * 60, sub: VAPID_SUBJECT }),
  );
  const unsigned = header + "." + payload;
  const signature = signJwt("sha256", Buffer.from(unsigned), {
    key: getVapidPrivateKey(),
    dsaEncoding: "ieee-p1363",
  });
  const token = unsigned + "." + toBase64Url(signature);
  vapidTokenCache.set(origin, { token, expiresAt: now + 12 * 60 * 60 });
  return token;
}

function clientPublicKeyFromSubscription(value: string) {
  const raw = fromBase64Url(value);
  if (raw.length !== 65 || raw[0] !== 4) throw new Error("Invalid push public key.");
  const jwk = {
    kty: "EC",
    crv: "P-256",
    x: toBase64Url(raw.subarray(1, 33)),
    y: toBase64Url(raw.subarray(33, 65)),
  };
  return { key: createPublicKey({ key: jwk as never, format: "jwk" }), raw };
}

function encryptPushPayload(subscription: StoredSubscription, payload: unknown): Buffer {
  const client = clientPublicKeyFromSubscription(subscription.keys.p256dh);
  const authSecret = fromBase64Url(subscription.keys.auth);
  if (authSecret.length < 16) throw new Error("Invalid push authentication secret.");

  const ephemeral = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  const serverJwk = ephemeral.publicKey.export({ format: "jwk" }) as { x?: string; y?: string };
  if (!serverJwk.x || !serverJwk.y) throw new Error("Unable to create push encryption key.");
  const serverPublic = Buffer.concat([
    Buffer.from([4]),
    fromBase64Url(serverJwk.x),
    fromBase64Url(serverJwk.y),
  ]);

  const sharedSecret = diffieHellman({
    privateKey: ephemeral.privateKey,
    publicKey: client.key,
  });
  const authInfo = Buffer.concat([
    Buffer.from("WebPush: info\0", "utf8"),
    client.raw,
    serverPublic,
  ]);
  const inputKeyMaterial = Buffer.from(hkdfSync("sha256", sharedSecret, authSecret, authInfo, 32));

  const salt = randomBytes(16);
  const contentKey = Buffer.from(
    hkdfSync(
      "sha256",
      inputKeyMaterial,
      salt,
      Buffer.from("Content-Encoding: aes128gcm\0", "utf8"),
      16,
    ),
  );
  const nonce = Buffer.from(
    hkdfSync(
      "sha256",
      inputKeyMaterial,
      salt,
      Buffer.from("Content-Encoding: nonce\0", "utf8"),
      12,
    ),
  );

  const cipher = createCipheriv("aes-128-gcm", contentKey, nonce);
  const plaintext = Buffer.concat([Buffer.from(JSON.stringify(payload), "utf8"), Buffer.from([2])]);
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final(), cipher.getAuthTag()]);

  const header = Buffer.alloc(21 + serverPublic.length);
  salt.copy(header, 0);
  header.writeUInt32BE(4096, 16);
  header[20] = serverPublic.length;
  serverPublic.copy(header, 21);
  return Buffer.concat([header, encrypted]);
}

async function sendEncryptedPush(
  subscription: StoredSubscription,
  payload: unknown,
): Promise<{ status: number; expired: boolean }> {
  if (!isAllowedPushEndpoint(subscription.endpoint)) {
    throw new Error("Push endpoint is not an approved provider.");
  }
  const endpoint = new URL(subscription.endpoint);
  const encrypted = encryptPushPayload(subscription, payload);
  const response = await fetch(subscription.endpoint, {
    method: "POST",
    redirect: "error",
    headers: {
      Authorization: `vapid t=${createVapidToken(endpoint.origin)}, k=${VAPID_PUBLIC_KEY}`,
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      TTL: "60",
    },
    body: new Uint8Array(encrypted),
    signal: AbortSignal.timeout(6000),
  });
  return { status: response.status, expired: response.status === 404 || response.status === 410 };
}

function readSubscriptions(value: unknown): StoredSubscription[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is StoredSubscription => {
    if (!item || typeof item !== "object") return false;
    const sub = item as Partial<StoredSubscription>;
    return (
      typeof sub.endpoint === "string" &&
      isAllowedPushEndpoint(sub.endpoint) &&
      !!sub.keys &&
      typeof sub.keys.p256dh === "string" &&
      typeof sub.keys.auth === "string"
    );
  });
}

async function usersWithPushSubscriptions() {
  const users: { id: string; app_metadata: Record<string, unknown> }[] = [];
  for (let page = 1; page <= 100; page += 1) {
    const { data, error } = await supabaseAdmin.auth.admin.listUsers({
      page,
      perPage: MAX_PUSH_USERS_PER_PAGE,
    });
    if (error) throw error;
    const batch = data.users ?? [];
    for (const user of batch) {
      const metadata = (user.app_metadata ?? {}) as Record<string, unknown>;
      if (readSubscriptions(metadata[SUBSCRIPTIONS_KEY]).length) {
        users.push({ id: user.id, app_metadata: metadata });
      }
    }
    if (batch.length < MAX_PUSH_USERS_PER_PAGE) break;
  }
  return users;
}

export async function sendGroupChatPushNotifications(message: ChatMessage) {
  if (!process.env["VAPID_PRIVATE_KEY"]) return;
  const users = await usersWithPushSubscriptions();
  const recipients = users.filter((user) => user.id !== message.user_id);
  if (!recipients.length) return;

  const { data: identities } = await supabaseAdmin.rpc("public_identities", {
    _ids: [message.user_id],
  });
  const senderName = identities?.[0]?.display_name?.trim() || "طالب";
  const messagePreview = Array.from(message.body.trim()).slice(0, 140).join("");
  const notification = {
    title: `رسالة جديدة من ${senderName}`,
    body:
      messagePreview ||
      (message.attachment_name
        ? "أرسل ملفًا في الدردشة الجماعية."
        : "أرسل رسالة جديدة في الدردشة الجماعية."),
    url: "/group-chat",
    tag: `group-chat-${message.id}`,
    messageId: message.id,
  };

  const expired = new Map<string, Set<string>>();
  const tasks = recipients.flatMap((user) =>
    readSubscriptions(user.app_metadata[SUBSCRIPTIONS_KEY]).map((subscription) => ({
      userId: user.id,
      subscription,
    })),
  );
  let index = 0;
  const workerCount = Math.min(20, tasks.length);
  await Promise.all(
    Array.from({ length: workerCount }, async () => {
      while (index < tasks.length) {
        const task = tasks[index++];
        if (!task) return;
        try {
          const result = await sendEncryptedPush(task.subscription, notification);
          if (result.expired) {
            const endpoints = expired.get(task.userId) ?? new Set<string>();
            endpoints.add(task.subscription.endpoint);
            expired.set(task.userId, endpoints);
          } else if (result.status < 200 || result.status >= 300) {
            console.warn("[Push] Provider rejected a delivery with status", result.status);
          }
        } catch (error) {
          console.warn("[Push] Delivery failed for one device:", error);
        }
      }
    }),
  );

  await Promise.all(
    [...expired.entries()].map(async ([userId, endpoints]) => {
      const user = users.find((candidate) => candidate.id === userId);
      if (!user) return;
      const remaining = readSubscriptions(user.app_metadata[SUBSCRIPTIONS_KEY]).filter(
        (subscription) => !endpoints.has(subscription.endpoint),
      );
      const { error } = await supabaseAdmin.auth.admin.updateUserById(userId, {
        app_metadata: { ...user.app_metadata, [SUBSCRIPTIONS_KEY]: remaining },
      });
      if (error) console.warn("[Push] Could not remove expired device subscription.");
    }),
  );
}

/**
 * Notify every device that explicitly enabled Web Push when a new production
 * deployment is live. The SHA is used as a stable notification tag.
 */
export async function sendAppUpdatePushNotifications(commitSha: string) {
  if (!/^[a-f0-9]{40}$/i.test(commitSha)) {
    throw new Error("Invalid production release identifier.");
  }
  if (!process.env["VAPID_PRIVATE_KEY"]) {
    throw new Error("Push notifications are not configured for production.");
  }

  const users = await usersWithPushSubscriptions();
  const tasks = users.flatMap((user) =>
    readSubscriptions(user.app_metadata[SUBSCRIPTIONS_KEY]).map((subscription) => ({
      userId: user.id,
      subscription,
    })),
  );

  if (tasks.length === 0) {
    return { attempted: 0, delivered: 0, failed: 0, expiredRemoved: 0 };
  }

  const notification = {
    title: "تحديث جديد في Math Empire",
    body: "تم نشر تحديث جديد للمنصة. افتح التطبيق لاكتشاف التحسينات.",
    url: "/",
    tag: `app-release-${commitSha}`,
    category: "app-update",
    releaseSha: commitSha,
  };

  const expired = new Map<string, Set<string>>();
  let delivered = 0;
  let failed = 0;
  let index = 0;
  const workerCount = Math.min(20, tasks.length);

  await Promise.all(
    Array.from({ length: workerCount }, async () => {
      while (index < tasks.length) {
        const task = tasks[index++];
        if (!task) return;
        try {
          const result = await sendEncryptedPush(task.subscription, notification);
          if (result.expired) {
            const endpoints = expired.get(task.userId) ?? new Set<string>();
            endpoints.add(task.subscription.endpoint);
            expired.set(task.userId, endpoints);
          } else if (result.status >= 200 && result.status < 300) {
            delivered += 1;
          } else {
            failed += 1;
            console.warn(
              "[Push] App-update provider rejected a delivery with status",
              result.status,
            );
          }
        } catch (error) {
          failed += 1;
          console.warn("[Push] App-update delivery failed for one device:", error);
        }
      }
    }),
  );

  let expiredRemoved = 0;
  await Promise.all(
    [...expired.entries()].map(async ([userId, endpoints]) => {
      const user = users.find((candidate) => candidate.id === userId);
      if (!user) return;
      const remaining = readSubscriptions(user.app_metadata[SUBSCRIPTIONS_KEY]).filter(
        (subscription) => !endpoints.has(subscription.endpoint),
      );
      const { error } = await supabaseAdmin.auth.admin.updateUserById(userId, {
        app_metadata: { ...user.app_metadata, [SUBSCRIPTIONS_KEY]: remaining },
      });
      if (error) {
        console.warn("[Push] Could not remove expired app-update subscription.");
      } else {
        expiredRemoved += endpoints.size;
      }
    }),
  );

  return { attempted: tasks.length, delivered, failed, expiredRemoved };
}

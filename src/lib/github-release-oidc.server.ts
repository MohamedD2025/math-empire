import { createPublicKey, verify as verifySignature } from "node:crypto";

const OIDC_ISSUER = "https://token.actions.githubusercontent.com";
const OIDC_AUDIENCE = "math-empire-release";
const RELEASE_REPOSITORY = "MohamedD2025/math-empire";
const RELEASE_REF = "refs/heads/perf/cache-offline-20261214";
const RELEASE_WORKFLOW_REF =
  "MohamedD2025/math-empire/.github/workflows/notify-release.yml@refs/heads/perf/cache-offline-20261214";

type GitHubReleaseClaims = {
  iss?: unknown;
  aud?: unknown;
  exp?: unknown;
  nbf?: unknown;
  repository?: unknown;
  ref?: unknown;
  event_name?: unknown;
  workflow_ref?: unknown;
  sha?: unknown;
};

type GitHubJwk = JsonWebKey & { kid?: string; alg?: string; use?: string };

let cachedKeys: { fetchedAt: number; keys: GitHubJwk[] } | null = null;

function decodeJsonPart<T>(part: string): T {
  return JSON.parse(Buffer.from(part, "base64url").toString("utf8")) as T;
}

export function isTrustedGitHubReleaseClaims(
  value: unknown,
  nowMilliseconds = Date.now(),
): value is GitHubReleaseClaims & { sha: string } {
  if (!value || typeof value !== "object") return false;
  const claims = value as GitHubReleaseClaims;
  const now = Math.floor(nowMilliseconds / 1000);
  const audienceMatches =
    claims.aud === OIDC_AUDIENCE ||
    (Array.isArray(claims.aud) && claims.aud.includes(OIDC_AUDIENCE));

  return (
    claims.iss === OIDC_ISSUER &&
    audienceMatches &&
    claims.repository === RELEASE_REPOSITORY &&
    claims.ref === RELEASE_REF &&
    claims.event_name === "push" &&
    claims.workflow_ref === RELEASE_WORKFLOW_REF &&
    typeof claims.sha === "string" &&
    /^[a-f0-9]{40}$/i.test(claims.sha) &&
    typeof claims.exp === "number" &&
    claims.exp > now &&
    (typeof claims.nbf !== "number" || claims.nbf <= now + 30)
  );
}

async function getGitHubSigningKeys(): Promise<GitHubJwk[]> {
  if (cachedKeys && Date.now() - cachedKeys.fetchedAt < 5 * 60_000) {
    return cachedKeys.keys;
  }

  const response = await fetch(OIDC_ISSUER + "/.well-known/jwks", {
    signal: AbortSignal.timeout(5000),
    headers: { Accept: "application/json" },
  });
  if (!response.ok) throw new Error("Could not load GitHub Actions signing keys.");

  const body = (await response.json()) as { keys?: GitHubJwk[] };
  if (!Array.isArray(body.keys) || body.keys.length === 0) {
    throw new Error("GitHub Actions signing keys are unavailable.");
  }
  cachedKeys = { fetchedAt: Date.now(), keys: body.keys };
  return body.keys;
}

/** Verify a short-lived GitHub Actions OIDC token for the one release workflow. */
export async function verifyGitHubReleaseToken(
  token: string,
): Promise<(GitHubReleaseClaims & { sha: string }) | null> {
  if (typeof token !== "string" || token.length > 8192) return null;
  const parts = token.split(".");
  if (parts.length !== 3 || parts.some((part) => !part)) return null;

  try {
    const header = decodeJsonPart<{ alg?: string; kid?: string }>(parts[0]!);
    if (header.alg !== "RS256" || typeof header.kid !== "string") return null;

    const keys = await getGitHubSigningKeys();
    const jwk = keys.find((key) => key.kid === header.kid && key.kty === "RSA");
    if (!jwk) return null;

    const publicKey = createPublicKey({ key: jwk as never, format: "jwk" });
    const valid = verifySignature(
      "RSA-SHA256",
      Buffer.from(parts[0] + "." + parts[1]),
      publicKey,
      Buffer.from(parts[2]!, "base64url"),
    );
    if (!valid) return null;

    const claims = decodeJsonPart<GitHubReleaseClaims>(parts[1]!);
    return isTrustedGitHubReleaseClaims(claims) ? claims : null;
  } catch {
    return null;
  }
}

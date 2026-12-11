import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

type JwkEntry = {
  kid: string;
  kty: string;
  alg?: string;
  use?: string;
  n: string;
  e: string;
};

type VerifiedFirebaseIdentity = {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  isAnonymous: boolean;
};

const JWKS_URL = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";

let cachedKeys: Map<string, crypto.KeyObject> = new Map();
let cacheExpiresAt = 0;
let cachedProjectId: string | null | undefined = undefined;

function getFirebaseProjectId(): string | null {
  if (cachedProjectId !== undefined) return cachedProjectId;
  try {
    const configPath = path.resolve(process.cwd(), "firebase-applet-config.json");
    if (!fs.existsSync(configPath)) {
      cachedProjectId = null;
      return null;
    }
    const raw = fs.readFileSync(configPath, "utf8");
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed === "object" && parsed !== null && "projectId" in parsed) {
      const pid = parsed.projectId;
      if (typeof pid === "string" && pid.length > 0 && pid !== "remixed-project-id") {
        cachedProjectId = pid;
        return pid;
      }
    }
  } catch {
    // Ignore missing config in isolated test runs.
  }
  cachedProjectId = null;
  return null;
}

function decodeBase64UrlJson(segment: string): Map<string, unknown> | null {
  try {
    const json = Buffer.from(segment, "base64url").toString("utf8");
    const parsed: unknown = JSON.parse(json);
    if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
      return new Map(Object.entries(parsed));
    }
    return null;
  } catch {
    return null;
  }
}

async function getGoogleJwks(): Promise<Map<string, crypto.KeyObject>> {
  const now = Date.now();
  if (cachedKeys.size > 0 && now < cacheExpiresAt) {
    return cachedKeys;
  }
  const res = await fetch(JWKS_URL);
  if (!res.ok) throw new Error(`JWKS fetch failed (${res.status})`);
  const cc = res.headers.get("cache-control") ?? "";
  const match = /max-age=(\d+)/i.exec(cc);
  const ttlSec = match && match[1] ? Math.min(21600, Math.max(300, Number(match[1]))) : 3600;
  const body: unknown = await res.json();
  if (typeof body !== "object" || body === null || !("keys" in body) || !Array.isArray(body.keys)) {
    throw new Error("Invalid JWKS response");
  }

  const next = new Map<string, crypto.KeyObject>();
  for (const item of body.keys) {
    if (
      typeof item === "object" &&
      item !== null &&
      "kid" in item &&
      "kty" in item &&
      "n" in item &&
      "e" in item &&
      typeof item.kid === "string" &&
      typeof item.kty === "string" &&
      typeof item.n === "string" &&
      typeof item.e === "string"
    ) {
      const jwk: JwkEntry = { kid: item.kid, kty: item.kty, n: item.n, e: item.e };
      next.set(jwk.kid, crypto.createPublicKey({ key: jwk, format: "jwk" }));
    }
  }
  cachedKeys = next;
  cacheExpiresAt = now + ttlSec * 1000;
  return next;
}

/**
 * Cryptographically verifies a Firebase Auth ID token (RS256) against Google's official JWKS
 * so the multiplayer backend derives player identity from a verified token instead of trusting client IDs.
 */
export async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedFirebaseIdentity | null> {
  const projectId = getFirebaseProjectId();
  if (!projectId) return null;
  if (typeof idToken !== "string" || idToken.length < 40 || idToken.length > 8192) return null;

  const parts = idToken.split(".");
  if (parts.length !== 3) return null;
  const [headerSeg, payloadSeg, sigSeg] = parts;
  if (!headerSeg || !payloadSeg || !sigSeg) return null;

  const header = decodeBase64UrlJson(headerSeg);
  const payload = decodeBase64UrlJson(payloadSeg);
  if (!header || !payload) return null;
  const kid = header.get("kid");
  if (header.get("alg") !== "RS256" || typeof kid !== "string") return null;

  const expectedIss = `https://securetoken.google.com/${projectId}`;
  const nowSec = Math.floor(Date.now() / 1000);
  const exp = payload.get("exp");
  const iat = payload.get("iat");
  const sub = payload.get("sub");

  if (payload.get("aud") !== projectId) return null;
  if (payload.get("iss") !== expectedIss) return null;
  if (typeof exp !== "number" || exp <= nowSec) return null;
  if (typeof iat !== "number" || iat > nowSec + 300) return null;
  if (typeof sub !== "string" || sub.length === 0 || sub.length > 128) return null;

  try {
    const keys = await getGoogleJwks();
    const pubKey = keys.get(kid);
    if (!pubKey) return null;

    const signingInput = Buffer.from(`${headerSeg}.${payloadSeg}`, "utf8");
    const signature = Buffer.from(sigSeg, "base64url");
    const valid = crypto.verify("RSA-SHA256", signingInput, pubKey, signature);
    if (!valid) return null;

    const firebaseClaim = payload.get("firebase");
    const signInProvider =
      typeof firebaseClaim === "object" && firebaseClaim !== null && "sign_in_provider" in firebaseClaim
        ? firebaseClaim.sign_in_provider
        : null;
    const emailClaim = payload.get("email");

    return {
      uid: sub,
      email: typeof emailClaim === "string" ? emailClaim : null,
      emailVerified: payload.get("email_verified") === true,
      isAnonymous: signInProvider === "anonymous",
    };
  } catch {
    return null;
  }
}

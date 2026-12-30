import crypto from "node:crypto";
import { cookies } from "next/headers";
import { findUserById } from "./db";
import type { UserRecord } from "./types";

const COOKIE_NAME = "alyaman_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

function getSecret(): string {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16) {
    return process.env.SESSION_SECRET;
  }
  // Ephemeral deterministic secret scoped to this process if env is not set
  return crypto
    .createHash("sha256")
    .update(`al-yaman-local-secret-${process.cwd()}`)
    .digest("hex");
}

function signPayload(payloadB64: string): string {
  return crypto
    .createHmac("sha256", getSecret())
    .update(payloadB64)
    .digest("base64url");
}

export function createSessionToken(user: UserRecord): string {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const payload = { uid: user.id, role: user.role, exp };
  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = signPayload(payloadB64);
  return `${payloadB64}.${sig}`;
}

export function verifySessionToken(token: string | undefined): { uid: number; role: string } | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payloadB64, sig] = parts;
  const expectedSig = signPayload(payloadB64);
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8")) as {
      uid: number;
      role: string;
      exp: number;
    };
    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) return null;
    if (!Number.isInteger(parsed.uid)) return null;
    return { uid: parsed.uid, role: parsed.role };
  } catch {
    return null;
  }
}

export async function getSessionUser(): Promise<UserRecord | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  const verified = verifySessionToken(token);
  if (!verified) return null;
  const user = findUserById(verified.uid);
  if (!user || !user.is_active) return null;
  return user;
}

export async function setSessionCookie(user: UserRecord) {
  const cookieStore = await cookies();
  const token = createSessionToken(user);
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure:
      process.env.NODE_ENV === "production" &&
      process.env.ALLOW_INSECURE_COOKIE !== "1" &&
      (process.env.VERCEL === "1" || (process.env.NEXT_PUBLIC_SITE_URL || "").startsWith("https://")),
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}

export async function requireStaff(): Promise<UserRecord | null> {
  const user = await getSessionUser();
  if (!user) return null;
  if (user.role !== "admin" && user.role !== "staff") return null;
  return user;
}

export async function requireAdmin(): Promise<UserRecord | null> {
  const user = await getSessionUser();
  if (!user) return null;
  if (user.role !== "admin") return null;
  return user;
}

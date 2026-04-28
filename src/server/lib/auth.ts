import crypto from "node:crypto";
import type { Context, Next } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";

const COOKIE_NAME = "eurosummer_session";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 90;

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 16) {
    throw new Error(
      "SESSION_SECRET must be set to a string of at least 16 chars",
    );
  }
  return s;
}

function sign(payload: string): string {
  const mac = crypto
    .createHmac("sha256", secret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${mac}`;
}

function verify(token: string): string | null {
  const idx = token.lastIndexOf(".");
  if (idx <= 0) return null;
  const payload = token.slice(0, idx);
  const expected = sign(payload).split(".")[1]!;
  const got = token.slice(idx + 1);
  if (expected.length !== got.length) return null;
  if (
    !crypto.timingSafeEqual(
      Buffer.from(expected, "utf8"),
      Buffer.from(got, "utf8"),
    )
  ) {
    return null;
  }
  return payload;
}

export function checkPassword(input: string): boolean {
  const expected = process.env.APP_PASSWORD ?? "";
  if (!expected) return false;
  const a = Buffer.from(input);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function issueSession(c: Context): void {
  const issuedAt = Date.now().toString(36);
  const token = sign(issuedAt);
  setCookie(c, COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "Lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}

export function clearSession(c: Context): void {
  deleteCookie(c, COOKIE_NAME, { path: "/" });
}

export function isAuthenticated(c: Context): boolean {
  const token = getCookie(c, COOKIE_NAME);
  if (!token) return false;
  const payload = verify(token);
  if (!payload) return false;
  const issuedAtMs = parseInt(payload, 36);
  if (!Number.isFinite(issuedAtMs)) return false;
  const ageSec = (Date.now() - issuedAtMs) / 1000;
  return ageSec < MAX_AGE_SECONDS;
}

export async function requireAuth(c: Context, next: Next): Promise<Response | void> {
  if (!isAuthenticated(c)) {
    return c.json({ error: "unauthorized" }, 401);
  }
  await next();
}

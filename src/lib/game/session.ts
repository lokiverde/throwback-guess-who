import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * HMAC-signed tokens for the admin side. Three kinds share one format:
 * "s" = 30 day session cookie, "l" = 15 minute single-use sign-in link from
 * the sign-in form, "a" = a leader's own login link (reusable on any device
 * until GAME.adminLinkUntil, like a member's upload link).
 * The kind is checked on verify so one can never stand in for another.
 */

export const SESSION_MS = 30 * 86_400_000;
export const LINK_MS = 15 * 60_000;
const MIN_SECRET = 16;

export interface SessionPayload {
  k: "s";
  e: string;
  x: number;
}

export interface LinkPayload {
  k: "l";
  e: string;
  n: string;
  x: number;
}

export interface AdminLinkPayload {
  k: "a";
  e: string;
  x: number;
}

type Payload = SessionPayload | LinkPayload | AdminLinkPayload;

export function sessionFor(email: string, now: number): SessionPayload {
  return { k: "s", e: email, x: now + SESSION_MS };
}

export function loginLinkFor(email: string, nonce: string, now: number): LinkPayload {
  return { k: "l", e: email, n: nonce, x: now + LINK_MS };
}

export function adminLinkFor(email: string, until: number): AdminLinkPayload {
  return { k: "a", e: email, x: until };
}

function mac(body: string, secret: string): Buffer {
  return createHmac("sha256", secret).update(body).digest();
}

export function sign(payload: Payload, secret: string): string {
  if (!secret || secret.length < MIN_SECRET) {
    throw new Error("GAME_SESSION_SECRET is missing or shorter than 16 characters");
  }
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${mac(body, secret).toString("base64url")}`;
}

function verify(value: string | null | undefined, secret: string, now: number): Payload | null {
  if (!value || !secret || secret.length < MIN_SECRET) return null;
  const parts = value.split(".");
  if (parts.length !== 2) return null;
  const [body, given] = parts;
  const expected = mac(body, secret);
  const givenBuf = Buffer.from(given, "base64url");
  if (givenBuf.length !== expected.length || !timingSafeEqual(givenBuf, expected)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as Payload;
    if (typeof payload?.x !== "number" || payload.x < now || typeof payload.e !== "string") return null;
    return payload;
  } catch {
    return null;
  }
}

export function verifySession(
  value: string | null | undefined,
  secret: string,
  now: number = Date.now(),
): SessionPayload | null {
  const p = verify(value, secret, now);
  return p?.k === "s" ? p : null;
}

export function verifyLoginLink(
  value: string | null | undefined,
  secret: string,
  now: number = Date.now(),
): LinkPayload | null {
  const p = verify(value, secret, now);
  return p?.k === "l" && typeof p.n === "string" ? p : null;
}

export function verifyAdminLink(
  value: string | null | undefined,
  secret: string,
  now: number = Date.now(),
): AdminLinkPayload | null {
  const p = verify(value, secret, now);
  return p?.k === "a" ? p : null;
}

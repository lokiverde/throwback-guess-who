// Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  adminLinkFor,
  loginLinkFor,
  sessionFor,
  sign,
  verifyAdminLink,
  verifyLoginLink,
  verifySession,
} from "./session.ts";
import { isIdShape, isTokenShape, newId, newToken } from "./tokens.ts";

const SECRET = "test-secret-at-least-16-chars";
const NOW = Date.parse("2026-12-01T12:00:00Z");

test("a session cookie round trips for the same secret", () => {
  const value = sign(sessionFor("sam@example.com", NOW), SECRET);
  assert.equal(verifySession(value, SECRET, NOW + 1000)?.e, "sam@example.com");
});

test("a tampered, expired, or foreign-secret session is refused", () => {
  const value = sign(sessionFor("sam@example.com", NOW), SECRET);
  const [body, mac] = value.split(".");
  const forged = Buffer.from(JSON.stringify({ k: "s", e: "x@example.com", x: NOW * 2 })).toString("base64url");
  assert.equal(verifySession(`${forged}.${mac}`, SECRET, NOW), null);
  assert.equal(verifySession(`${body}.${mac}x`, SECRET, NOW), null);
  assert.equal(verifySession(value, "another-secret-of-16-chars", NOW), null);
  assert.equal(verifySession(value, SECRET, NOW + 31 * 86_400_000), null);
  assert.equal(verifySession("", SECRET, NOW), null);
  assert.equal(verifySession(undefined, SECRET, NOW), null);
});

test("a sign-in link cannot be used as a session and the reverse", () => {
  const link = sign(loginLinkFor("alex@example.com", "nonce123", NOW), SECRET);
  const session = sign(sessionFor("alex@example.com", NOW), SECRET);
  assert.equal(verifySession(link, SECRET, NOW), null);
  assert.equal(verifyLoginLink(session, SECRET, NOW), null);
  assert.equal(verifyLoginLink(link, SECRET, NOW)?.n, "nonce123");
});

test("sign-in links expire after 15 minutes", () => {
  const link = sign(loginLinkFor("alex@example.com", "n", NOW), SECRET);
  assert.ok(verifyLoginLink(link, SECRET, NOW + 14 * 60_000));
  assert.equal(verifyLoginLink(link, SECRET, NOW + 16 * 60_000), null);
});

test("signing refuses a missing or short secret", () => {
  assert.throws(() => sign(sessionFor("a@b.co", NOW), ""));
  assert.throws(() => sign(sessionFor("a@b.co", NOW), "short"));
  assert.equal(verifySession("a.b", "", NOW), null);
});

test("tokens and ids are random and well formed", () => {
  const tokens = new Set(Array.from({ length: 200 }, newToken));
  assert.equal(tokens.size, 200);
  for (const t of tokens) assert.ok(isTokenShape(t), t);
  assert.ok(isIdShape(newId()));
  assert.equal(isTokenShape("../../etc/passwd"), false);
  assert.equal(isTokenShape(42), false);
  assert.equal(isIdShape("ABC"), false);
});

test("a leader login link works until its end date, on any device, and is its own kind of token", () => {
  const until = NOW + 20 * 86_400_000;
  const link = sign(adminLinkFor("morgan@example.com", until), SECRET);
  assert.equal(verifyAdminLink(link, SECRET, NOW)?.e, "morgan@example.com");
  assert.equal(verifyAdminLink(link, SECRET, NOW + 19 * 86_400_000)?.e, "morgan@example.com");
  assert.equal(verifyAdminLink(link, SECRET, until + 1), null);
  assert.equal(verifySession(link, SECRET, NOW), null);
  assert.equal(verifyLoginLink(link, SECRET, NOW), null);
  const session = sign(sessionFor("morgan@example.com", NOW), SECRET);
  assert.equal(verifyAdminLink(session, SECRET, NOW), null);
});

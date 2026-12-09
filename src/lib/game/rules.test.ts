// Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  autoRemindState,
  maskEmail,
  cleanText,
  daysLeft,
  isAdminEmail,
  isUploadOpen,
  MAX_PHOTO_BYTES,
  normalizeEmail,
  orderedIds,
  parseAdminList,
  photoProblem,
  statusOf,
} from "./rules.ts";

const DEADLINE = "2027-01-06T23:59:59-08:00";
const jpeg = (size = 10) => {
  const b = new Uint8Array(size);
  b.set([0xff, 0xd8, 0xff]);
  return b;
};

test("uploads are open until the deadline and closed after or when locked", () => {
  assert.equal(isUploadOpen(Date.parse("2027-01-06T22:00:00-08:00"), DEADLINE, false), true);
  assert.equal(isUploadOpen(Date.parse("2027-01-07T00:00:01-08:00"), DEADLINE, false), false);
  assert.equal(isUploadOpen(Date.parse("2026-12-01T00:00:00-08:00"), DEADLINE, true), false);
});

test("only real JPEGs under the size cap are accepted", () => {
  assert.equal(photoProblem(jpeg()), null);
  assert.match(photoProblem(new Uint8Array(0)) ?? "", /choose/i);
  assert.match(photoProblem(new Uint8Array([0x89, 0x50, 0x4e, 0x47])) ?? "", /photo/i);
  assert.match(photoProblem(jpeg(MAX_PHOTO_BYTES + 1)) ?? "", /big/i);
});

test("free text is trimmed, flattened, and capped", () => {
  assert.equal(cleanText("  an\nastronaut\t "), "an astronaut");
  assert.equal(cleanText("x".repeat(500)).length, 120);
  assert.equal(cleanText(undefined), "");
  assert.equal(cleanText(42), "");
});

test("admin emails match regardless of case and spacing", () => {
  const admins = parseAdminList(" Alex@Example.com, sam@example.com ,,", []);
  assert.deepEqual(admins, ["alex@example.com", "sam@example.com"]);
  assert.equal(isAdminEmail("  ALEX@example.com ", admins), true);
  assert.equal(isAdminEmail("mallory@example.com", admins), false);
  assert.equal(isAdminEmail("", admins), false);
  assert.deepEqual(parseAdminList(undefined, ["a@b.co"]), ["a@b.co"]);
  assert.equal(normalizeEmail(" A@B.CO "), "a@b.co");
});

test("days left rounds up and never goes negative", () => {
  assert.equal(daysLeft(Date.parse("2027-01-06T12:00:00-08:00"), DEADLINE), 1);
  assert.equal(daysLeft(Date.parse("2026-12-28T00:00:00-08:00"), DEADLINE), 10);
  assert.equal(daysLeft(Date.parse("2027-02-01T00:00:00-08:00"), DEADLINE), 0);
});

test("status: a photo beats opened beats invited", () => {
  assert.equal(statusOf({ hasPhoto: true }), "uploaded");
  assert.equal(statusOf({ hasPhoto: false, openedAt: "x", invitedAt: "y" }), "opened");
  assert.equal(statusOf({ hasPhoto: false, invitedAt: "y" }), "invited");
  assert.equal(statusOf({ hasPhoto: false }), "not invited");
});

test("slide order keeps the shuffle, drops people without photos, appends late uploads", () => {
  assert.deepEqual(orderedIds(["c", "a", "x"], ["a", "b", "c"]), ["c", "a", "b"]);
  assert.deepEqual(orderedIds([], ["a", "b"]), ["a", "b"]);
});

test("automatic reminder: waits, comes due once, then sent, off or missed", () => {
  const AT = "2026-12-01T08:00:00-08:00";
  const DUE = "2026-12-02T23:59:59-08:00";
  const t = (iso: string) => Date.parse(iso);
  const on = { locked: false };
  assert.equal(autoRemindState(t("2026-11-30T09:00:00-08:00"), on, AT, DUE), "waiting");
  assert.equal(autoRemindState(t("2026-12-01T09:00:00-08:00"), on, AT, DUE), "due");
  // a missed Dec 1 run still goes out on Dec 2
  assert.equal(autoRemindState(t("2026-12-02T09:00:00-08:00"), on, AT, DUE), "due");
  assert.equal(autoRemindState(t("2026-12-01T09:00:00-08:00"), { ...on, autoRemindSentAt: "2026-12-01T17:00:00Z" }, AT, DUE), "sent");
  assert.equal(autoRemindState(t("2026-12-01T09:00:00-08:00"), { ...on, autoRemind: false }, AT, DUE), "off");
  assert.equal(autoRemindState(t("2026-12-01T09:00:00-08:00"), { locked: true }, AT, DUE), "missed");
  assert.equal(autoRemindState(t("2026-12-03T09:00:00-08:00"), on, AT, DUE), "missed");
});

test("maskEmail keeps the first letter and the domain for logs", () => {
  assert.equal(maskEmail("morgan.leader@gmail.com"), "m***@gmail.com");
  assert.equal(maskEmail("m@example.org"), "m***@example.org");
  assert.equal(maskEmail("not-an-email"), "***");
});

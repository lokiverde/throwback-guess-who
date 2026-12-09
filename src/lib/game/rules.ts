/** Pure rules for the kid photo game. No I/O, safe to unit test. */

export const MAX_PHOTO_BYTES = 3 * 1024 * 1024;
export const MAX_TEXT = 120;

export function isUploadOpen(now: number, deadlineIso: string, locked: boolean): boolean {
  return !locked && now <= Date.parse(deadlineIso);
}

export function daysLeft(now: number, deadlineIso: string): number {
  const ms = Date.parse(deadlineIso) - now;
  return ms <= 0 ? 0 : Math.ceil(ms / 86_400_000);
}

function looksLikeJpeg(bytes: Uint8Array): boolean {
  return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

/** Returns a message for the member, or null when the photo is fine. */
export function photoProblem(bytes: Uint8Array): string | null {
  if (bytes.length === 0) return "Choose a photo first.";
  if (bytes.length > MAX_PHOTO_BYTES) return "That photo is too big. Try a smaller one.";
  if (!looksLikeJpeg(bytes)) return "We couldn't read that photo. Try a JPG or a screenshot of it.";
  return null;
}

export function cleanText(value: unknown, max: number = MAX_TEXT): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

export function normalizeEmail(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

export function parseAdminList(raw: string | undefined, fallback: readonly string[]): string[] {
  if (!raw || !raw.trim()) return [...fallback];
  return raw.split(",").map(normalizeEmail).filter(Boolean);
}

export function isAdminEmail(email: unknown, admins: readonly string[]): boolean {
  const e = normalizeEmail(email);
  return e !== "" && admins.includes(e);
}

export type Status ="uploaded" | "opened" | "invited" | "not invited";

export function statusOf(s: { hasPhoto: boolean; openedAt?: string; invitedAt?: string }): Status {
  if (s.hasPhoto) return "uploaded";
  if (s.openedAt) return "opened";
  return s.invitedAt ? "invited" : "not invited";
}

/**
 * Slide order: the saved shuffle first (only people who still have a photo),
 * then anyone who uploaded after the shuffle, in roster order.
 */
export function orderedIds(saved: readonly string[], withPhoto: readonly string[]): string[] {
  const have = new Set(withPhoto);
  const kept = saved.filter((id) => have.has(id));
  const keptSet = new Set(kept);
  return [...kept, ...withPhoto.filter((id) => !keptSet.has(id))];
}

/**
 * Test mode: member email (invites, reminders) is held until you set
 * GAME_INVITES_LIVE=1. Sign-in links, "Send test to me" and the leader
 * preview still send, because they only reach the three admins.
 */
export function invitesLiveFrom(raw: string | undefined): boolean {
  return raw === "1";
}

export function isHeld(kind: string, invitesLive: boolean): boolean {
  return !invitesLive && (kind === "invite" || kind === "remind");
}

export type AutoRemindState = "off" | "waiting" | "due" | "sent" | "missed";

export interface AutoRemindGame {
  locked: boolean;
  /** Admin switch. Unset means on. */
  autoRemind?: boolean;
  autoRemindSentAt?: string;
}

/**
 * The one automatic reminder: due from its send time until the photo
 * deadline, so a missed daily run still goes out the next day.
 */
export function autoRemindState(now: number, game: AutoRemindGame, remindAtIso: string, deadlineIso: string): AutoRemindState {
  if (game.autoRemindSentAt) return "sent";
  if (game.autoRemind === false) return "off";
  if (now < Date.parse(remindAtIso)) return "waiting";
  return isUploadOpen(now, deadlineIso, game.locked) ? "due" : "missed";
}

/** "m***@gmail.com": enough to spot a wrong address in the logs without keeping it. */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf("@");
  if (at < 1) return "***";
  return `${email[0]}***${email.slice(at)}`;
}

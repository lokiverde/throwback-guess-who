import { inviteEmail, inviteSummaryEmail, reminderEmail, sendEmail } from "./email.ts";
import type { Repo, Row } from "./repo.ts";

/** Member invite and reminder batches, shared by the admin buttons and the reminder cron. */

export const GAP_MS = 550; // Resend allows 2 requests a second
const REMIND_AGAIN_MS = 20 * 3_600_000;

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export interface BatchResult {
  sent: number;
  failed: string[];
  /** Names of the members it went to. */
  names?: string[];
  /** Test mode: how many would have been sent. */
  held?: number;
}

/** Invites: everyone not invited yet. Reminders: invited, no photo, not reminded in the last 20 hours. */
export function targets(kind: "invite" | "remind", rows: Row[], now: number): Row[] {
  if (kind === "invite") return rows.filter((r) => !r.staff.invitedAt);
  return rows.filter(
    (r) =>
      r.staff.invitedAt &&
      !r.entry.photo &&
      (!r.staff.remindedAt || now - Date.parse(r.staff.remindedAt) > REMIND_AGAIN_MS),
  );
}

export async function sendBatch(kind: "invite" | "remind", rows: Row[], repo: Repo, origin: string): Promise<BatchResult> {
  const failed: string[] = [];
  const names: string[] = [];
  for (const [i, r] of rows.entries()) {
    if (i > 0) await sleep(GAP_MS);
    const link = `${origin}/u/${r.member.token}`;
    const email =
      kind === "invite"
        ? inviteEmail(r.member.email, r.member.name, link)
        : reminderEmail(r.member.email, r.member.name, link);
    const result = await sendEmail(email);
    if (!result.ok) { failed.push(r.member.name); continue; }
    const stamp = new Date().toISOString();
    await repo.saveStaff(r.member.id, kind === "invite" ? { ...r.staff, invitedAt: stamp } : { ...r.staff, remindedAt: stamp });
    names.push(r.member.name);
  }
  return { sent: names.length, failed, names };
}

/**
 * After an invite batch, one email to the leaders on GAME_SUMMARY_TO with
 * who it went to and who failed. A failure here is logged, never thrown: the
 * invites already went out.
 */
export async function sendInviteSummary(result: BatchResult, origin: string, autoRemind: boolean): Promise<boolean> {
  if (!result.names?.length && !result.failed.length) return false;
  await sleep(GAP_MS);
  const email = inviteSummaryEmail({ sent: result.names ?? [], failed: result.failed, adminUrl: `${origin}/admin`, autoRemind });
  const sent = await sendEmail(email);
  if (!sent.ok) console.error(`[game] leader summary failed: ${sent.error}`);
  return sent.ok;
}

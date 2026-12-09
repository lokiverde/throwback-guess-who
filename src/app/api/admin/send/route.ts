import { fail, ok, requireAdmin } from "@/lib/game/auth";
import { GAME } from "@/lib/game/config";
import { inviteEmail, leaderPreviewEmail, sendEmail } from "@/lib/game/email";
import { leaderLink } from "@/lib/game/leader-link";
import { GAP_MS, sendBatch, sendInviteSummary, sleep, targets, type BatchResult } from "@/lib/game/mailer";
import type { Row } from "@/lib/game/repo";
import { isHeld, isUploadOpen, normalizeEmail } from "@/lib/game/rules";
import { gameEnv, getRepo, publicOrigin } from "@/lib/game/server";

/**
 * Invites, reminders and review copies. Nothing here runs without a
 * signed-in admin's click (the one automatic reminder is api/cron/remind).
 *   test    the invite and the leader note, to the clicking admin only
 *   preview a review copy to the other leaders, each with their own real link
 *   invite  every member not invited yet, each to that member alone, then
 *           one summary to the leaders on GAME_SUMMARY_TO of who it went to
 *   remind  invited members without a photo, at most once a day
 * Test mode: until GAME_INVITES_LIVE=1, invite and remind only count who
 * would get one. Nothing is sent and nobody is marked invited.
 */

export const maxDuration = 60;

type Kind = "test" | "preview" | "invite" | "remind";
const KINDS: readonly Kind[] = ["test", "preview", "invite", "remind"];

/** Review copies to every admin except the one clicking. Does not count as their invite. */
async function sendPreviews(admin: string, rows: Row[], origin: string): Promise<BatchResult> {
  const others = gameEnv().admins.filter((e) => e !== admin);
  const byEmail = new Map(rows.map((r) => [normalizeEmail(r.member.email), r]));
  const failed: string[] = [];
  let sent = 0;
  for (const [i, email] of others.entries()) {
    const row = byEmail.get(email);
    if (!row) { failed.push(`${email} (not on the roster)`); continue; }
    if (i > 0) await sleep(GAP_MS);
    const result = await sendEmail(
      leaderPreviewEmail(email, row.member.name, `${origin}/u/${row.member.token}`, leaderLink(origin, email)),
    );
    if (result.ok) sent++;
    else failed.push(row.member.name);
  }
  return { sent, failed };
}

/** Both emails, to the clicking admin only: the invite as members see it, and the leader note. */
async function sendTests(admin: string, rows: Row[], origin: string) {
  const byEmail = new Map(rows.map((r) => [normalizeEmail(r.member.email), r]));
  // Only the admin's own row, so a test never puts another member's private link in the admin's inbox.
  const mine = byEmail.get(admin);
  if (!mine) return fail("Add yourself to the member list first, so the test uses your own link.", 400);
  const link = `${origin}/u/${mine.member.token}`;
  const invite = await sendEmail(inviteEmail(admin, mine.member.name, link, { test: true }));
  if (!invite.ok) return fail(`Test email failed: ${invite.error}`, 502);
  await sleep(GAP_MS);
  const note = leaderPreviewEmail(admin, mine.member.name, link, leaderLink(origin, admin));
  const preview = await sendEmail({ ...note, subject: `[TEST] ${note.subject}` });
  return preview.ok ? ok({ sent: 2, failed: [] }) : fail(`Test invite sent, leader note failed: ${preview.error}`, 502);
}

export async function POST(req: Request) {
  const admin = await requireAdmin(req);
  if (typeof admin !== "string") return admin;

  let kind: Kind;
  try {
    kind = ((await req.json()) as { kind?: Kind }).kind as Kind;
  } catch {
    return fail("Bad request.", 400);
  }
  if (!KINDS.includes(kind)) return fail("Bad request.", 400);

  try {
    const repo = getRepo();
    const origin = publicOrigin(req);
    const rows = await repo.rows();
    if (rows.length === 0) return fail("Import the roster first.", 400);

    if (kind === "test") return await sendTests(admin, rows, origin);
    if (kind === "preview") return ok(await sendPreviews(admin, rows, origin));

    const now = Date.now();
    const game = await repo.game();
    if (!isUploadOpen(now, GAME.deadlineAt, game.locked)) return fail("Uploads are closed, so nothing was sent.", 400);
    const list = targets(kind, rows, now);
    if (list.length === 0) return ok({ sent: 0, failed: [] });
    if (isHeld(kind, gameEnv().invitesLive)) {
      console.info(`[game] test mode: held ${list.length} ${kind} email(s), nothing sent`);
      return ok({ sent: 0, failed: [], held: list.length });
    }
    const result = await sendBatch(kind, list, repo, origin);
    if (kind !== "invite") return ok(result);
    const summary = await sendInviteSummary(result, origin, game.autoRemind !== false);
    return ok({ ...result, summary });
  } catch (err) {
    console.error(`[game] send ${kind} failed`, err);
    return fail("Something went wrong sending. Check the roster before retrying.", 500);
  }
}

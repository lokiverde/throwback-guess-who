import { timingSafeEqual } from "node:crypto";
import { GAME } from "@/lib/game/config";
import { sendBatch, targets, type BatchResult } from "@/lib/game/mailer";
import { autoRemindState } from "@/lib/game/rules";
import { gameEnv, getRepo, publicOrigin } from "@/lib/game/server";

/**
 * The one automatic reminder. Vercel Cron (vercel.json) calls it once a day
 * with `Authorization: Bearer $CRON_SECRET`; without that secret it does nothing.
 * It emails invited members who have no photo yet, only from GAME.autoRemindAt
 * until the photo deadline, only once, only while an admin leaves it on, and
 * like every member email it is held (counted, not sent) in test mode.
 */

export const maxDuration = 60;

function authorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET ?? "";
  if (!secret) return false;
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  return got.length === want.length && timingSafeEqual(got, want);
}

export async function GET(req: Request) {
  if (!authorized(req)) return Response.json({ ok: false }, { status: 401 });
  try {
    const repo = getRepo();
    const now = Date.now();
    const state = autoRemindState(now, await repo.game(), GAME.autoRemindAt, GAME.deadlineAt);
    if (state !== "due") return Response.json({ ok: true, state });

    const list = targets("remind", await repo.rows(), now);
    if (!gameEnv().invitesLive) {
      console.info(`[game] test mode: automatic reminder held for ${list.length} member(s), nothing sent`);
      return Response.json({ ok: true, state, held: list.length });
    }
    // Nobody to remind (not invited yet, or everyone sent one): stay due, the next daily run checks again.
    if (list.length === 0) return Response.json({ ok: true, state, sent: 0 });
    const result: BatchResult = await sendBatch("remind", list, repo, publicOrigin(req));
    if (result.sent === 0) {
      console.error("[game] automatic reminder: every send failed, the next daily run retries", result.failed);
      return Response.json({ ok: false, state, ...result }, { status: 502 });
    }
    const fresh = await repo.game();
    await repo.saveGame({ ...fresh, autoRemindSentAt: new Date().toISOString(), autoRemindCount: result.sent });
    console.info(`[game] automatic reminder sent to ${result.sent}`, result.failed.length ? { failed: result.failed } : "");
    return Response.json({ ok: true, state: "sent", ...result });
  } catch (err) {
    console.error("[game] automatic reminder failed", err);
    return Response.json({ ok: false }, { status: 500 });
  }
}

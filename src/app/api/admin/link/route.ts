import { fail, ok, requireAdmin } from "@/lib/game/auth";
import { leaderLinkEmail, sendEmail } from "@/lib/game/email";
import { leaderLink } from "@/lib/game/leader-link";
import { isAdminEmail, normalizeEmail } from "@/lib/game/rules";
import { gameEnv, getRepo, publicOrigin } from "@/lib/game/server";

/**
 * A leader's own login link, for a signed-in admin to copy or have emailed.
 * Admin addresses only, so nothing here can mail a stranger.
 */
export async function POST(req: Request) {
  const admin = await requireAdmin(req);
  if (typeof admin !== "string") return admin;

  let email = "";
  let send = false;
  try {
    const body = (await req.json()) as { email?: unknown; send?: unknown };
    email = normalizeEmail(body.email);
    send = body.send === true;
  } catch {
    return fail("Bad request.", 400);
  }
  if (!isAdminEmail(email, gameEnv().admins)) return fail("That address isn't on the admin list.", 400);

  try {
    const link = leaderLink(publicOrigin(req), email);
    if (!send) return ok({ link, sent: false });
    const row = (await getRepo().rows()).find((r) => normalizeEmail(r.member.email) === email);
    const result = await sendEmail(leaderLinkEmail(email, row?.member.name ?? "", link));
    if (!result.ok) return fail(`The email didn't go out: ${result.error}`, 502);
    console.info(`[game] ${admin} emailed a login link to ${email}`);
    return ok({ link, sent: true });
  } catch (err) {
    console.error("[game] leader login link failed", err);
    return fail("Couldn't make the link. Try again.", 500);
  }
}

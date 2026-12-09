import { NextResponse } from "next/server";
import { withAdminSession } from "@/lib/game/leader-link";
import { isAdminEmail } from "@/lib/game/rules";
import { gameEnv } from "@/lib/game/server";
import { verifyAdminLink } from "@/lib/game/session";

/**
 * A leader's own login link. One click signs them in on any device until
 * GAME.adminLinkUntil: no password, no form, no second email. Reusable on
 * purpose, like a member's upload link, so a mail scanner opening it first
 * costs nothing. Rotating GAME_SESSION_SECRET cancels every link.
 */
export async function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const env = gameEnv();
  const to = (q: string) => NextResponse.redirect(new URL(`/admin${q}`, req.url), 303);
  const link = verifyAdminLink(decodeURIComponent(token), env.secret);
  if (!link || !isAdminEmail(link.e, env.admins)) return to("?signin=expired");
  return withAdminSession(to(""), link.e);
}

import { NextResponse } from "next/server";
import { sameOrigin } from "@/lib/game/auth";
import { withAdminSession } from "@/lib/game/leader-link";
import { isAdminEmail } from "@/lib/game/rules";
import { gameEnv, getRepo } from "@/lib/game/server";
import { verifyLoginLink } from "@/lib/game/session";

// POST only: the emailed link opens a page with a Sign in button, so mail
// scanners that prefetch links can't burn the single-use token.
export async function POST(req: Request) {
  const back = (q: string) => NextResponse.redirect(new URL(`/admin${q}`, req.url), 303);
  if (!sameOrigin(req)) return back("?signin=expired");

  const env = gameEnv();
  const form = await req.formData().catch(() => null);
  const link = verifyLoginLink(String(form?.get("k") ?? ""), env.secret);
  if (!link || !isAdminEmail(link.e, env.admins)) return back("?signin=expired");

  try {
    if (!(await getRepo().claimNonce(link.n))) return back("?signin=expired");
    return withAdminSession(back(""), link.e);
  } catch (err) {
    console.error("[game] verify failed", err);
    return back("?signin=expired");
  }
}

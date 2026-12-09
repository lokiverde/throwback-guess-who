import { fail, ok, sameOrigin } from "@/lib/game/auth";
import { sendEmail, signInEmail } from "@/lib/game/email";
import { isAdminEmail, maskEmail, normalizeEmail } from "@/lib/game/rules";
import { gameEnv, getRepo, publicOrigin } from "@/lib/game/server";
import { loginLinkFor, sign } from "@/lib/game/session";
import { newToken } from "@/lib/game/tokens";

// Always answers the same way so the form never reveals who is an admin.
// Mail only ever goes to an allowlisted admin address, at most once a minute
// and five times an hour.
export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail("Request refused.", 403);
  let email = "";
  try {
    email = normalizeEmail(((await req.json()) as { email?: unknown }).email);
  } catch {
    return fail("Enter your email.", 400);
  }
  if (!email) return fail("Enter your email.", 400);

  const env = gameEnv();
  const now = Date.now();
  try {
    if (!isAdminEmail(email, env.admins)) {
      // Nothing is sent. Logged masked so a leader typing the wrong address shows up.
      console.info(`[game] sign-in asked for a non-admin address: ${maskEmail(email)}`);
    } else if (!(await getRepo().allowSignInEmail(email, now))) {
      console.info(`[game] sign-in throttled: ${maskEmail(email)}`);
    } else {
      const token = sign(loginLinkFor(email, newToken(), now), env.secret);
      const link = `${publicOrigin(req)}/admin/signin?k=${encodeURIComponent(token)}`;
      const result = await sendEmail(signInEmail(email, link));
      if (!result.ok) console.error(`[game] sign-in email failed: ${result.error}`);
    }
  } catch (err) {
    console.error("[game] login failed", err);
  }
  return ok({ sent: true });
}

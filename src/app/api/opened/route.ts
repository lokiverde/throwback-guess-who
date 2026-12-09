import { fail, ok } from "@/lib/game/auth";
import { getRepo } from "@/lib/game/server";
import { isTokenShape } from "@/lib/game/tokens";

// Recorded from the browser (not on page render) so email link scanners that
// prefetch the invite link don't mark a member as "Opened".
export async function POST(req: Request) {
  let token: unknown;
  try {
    ({ token } = (await req.json()) as { token?: unknown });
  } catch {
    return fail("Bad request.", 400);
  }
  if (!isTokenShape(token)) return fail("Link not found.", 404);
  try {
    const repo = getRepo();
    const member = await repo.byToken(token);
    if (!member) return fail("Link not found.", 404);
    const entry = await repo.entry(member.id);
    if (!entry.openedAt) await repo.saveEntry(member.id, { ...entry, openedAt: new Date().toISOString() });
    return ok({ opened: true });
  } catch (err) {
    console.error("[game] opened failed", err);
    return fail("Something went wrong.", 500);
  }
}

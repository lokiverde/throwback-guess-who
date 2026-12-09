import { fail, ok, requireAdmin } from "@/lib/game/auth";
import { getRepo } from "@/lib/game/server";

const CLOSE_OUT_WORD = "DELETE";

// End of the event: lock uploads for good and delete every photo file.
// The admin has to type the word, so a stray click can't wipe the photos.
export async function POST(req: Request) {
  const admin = await requireAdmin(req);
  if (typeof admin !== "string") return admin;

  let confirm = "";
  try {
    confirm = String(((await req.json()) as { confirm?: unknown }).confirm ?? "").trim().toUpperCase();
  } catch {
    return fail("Bad request.", 400);
  }
  if (confirm !== CLOSE_OUT_WORD) return fail(`Type ${CLOSE_OUT_WORD} to close out the game.`, 400);

  try {
    const result = await getRepo().closeOut(new Date().toISOString());
    console.info(`[game] ${admin} closed out the game: ${result.deleted} photo files deleted, ${result.left} left`);
    if (result.left > 0) return fail(`Deleted ${result.deleted}, but ${result.left} photo files are still there. Try again.`, 500);
    return ok(result);
  } catch (err) {
    console.error("[game] close-out failed", err);
    return fail("Close-out didn't finish. Try again: it picks up where it stopped.", 500);
  }
}

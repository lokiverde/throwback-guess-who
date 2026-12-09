import { fail, ok, requireAdmin } from "@/lib/game/auth";
import { mergeRoster, rowsFromDirectoryCsv } from "@/lib/game/roster";
import { getRepo } from "@/lib/game/server";
import { newId, newToken } from "@/lib/game/tokens";

const MAX_CSV = 1024 * 1024;

// Import the member directory CSV. Re-importing keeps everyone's link.
export async function POST(req: Request) {
  const admin = await requireAdmin(req);
  if (typeof admin !== "string") return admin;

  let csv = "";
  try {
    csv = String(((await req.json()) as { csv?: unknown }).csv ?? "");
  } catch {
    return fail("Bad request.", 400);
  }
  if (!csv.trim()) return fail("Choose the roster CSV first.", 400);
  if (csv.length > MAX_CSV) return fail("That file is too big for a roster.", 400);

  try {
    const { rows, skipped } = rowsFromDirectoryCsv(csv);
    if (rows.length === 0) return fail("No members with an email were found in that file.", 400);
    const repo = getRepo();
    const existing = await repo.roster();
    const next = mergeRoster(existing, rows, { id: newId, token: newToken });
    await repo.saveRoster(next);
    const kept = next.filter((m) => existing.some((e) => e.id === m.id)).length;
    return ok({ count: next.length, added: next.length - kept, kept, removed: existing.length - kept, skipped });
  } catch (err) {
    if (err instanceof Error && err.message.startsWith("Couldn't find")) return fail(err.message, 400);
    console.error("[game] roster import failed", err);
    return fail("Something went wrong importing the roster.", 500);
  }
}

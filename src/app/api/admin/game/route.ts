import { fail, ok, requireAdmin } from "@/lib/game/auth";
import { getRepo } from "@/lib/game/server";
import { shuffled } from "@/lib/game/tokens";

type Action = "lock" | "unlock" | "shuffle" | "autoRemindOn" | "autoRemindOff";
const ACTIONS: readonly Action[] = ["lock", "unlock", "shuffle", "autoRemindOn", "autoRemindOff"];

export async function POST(req: Request) {
  const admin = await requireAdmin(req);
  if (typeof admin !== "string") return admin;

  let action: Action;
  try {
    action = ((await req.json()) as { action?: Action }).action as Action;
  } catch {
    return fail("Bad request.", 400);
  }
  if (!ACTIONS.includes(action)) return fail("Bad request.", 400);

  try {
    const repo = getRepo();
    const game = await repo.game();
    if (game.closedAt && action === "unlock") return fail("This game is closed out, so uploads stay shut.", 409);
    if (action === "shuffle") {
      const withPhoto = (await repo.rows()).filter((r) => r.entry.photo).map((r) => r.member.id);
      await repo.saveGame({ ...game, order: shuffled(withPhoto) });
    } else if (action === "autoRemindOn" || action === "autoRemindOff") {
      await repo.saveGame({ ...game, autoRemind: action === "autoRemindOn" });
    } else {
      await repo.saveGame({ ...game, locked: action === "lock" });
    }
    return ok({ action });
  } catch (err) {
    console.error(`[game] game ${action} failed`, err);
    return fail("Something went wrong.", 500);
  }
}

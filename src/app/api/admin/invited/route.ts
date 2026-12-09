import { fail, ok, requireAdmin } from "@/lib/game/auth";
import { getRepo } from "@/lib/game/server";
import { isIdShape } from "@/lib/game/tokens";

// A leader sent this member's invite from their own email. Marking them
// invited means the one automatic reminder still reaches them if no photo comes.
export async function POST(req: Request) {
  const admin = await requireAdmin(req);
  if (typeof admin !== "string") return admin;

  let id: unknown;
  try {
    ({ id } = (await req.json()) as { id?: unknown });
  } catch {
    return fail("Bad request.", 400);
  }
  if (!isIdShape(id)) return fail("Bad request.", 400);

  try {
    const repo = getRepo();
    if (!(await repo.byId(id))) return fail("No member with that id.", 404);
    const staff = await repo.staff(id);
    if (!staff.invitedAt) await repo.saveStaff(id, { ...staff, invitedAt: new Date().toISOString(), invitedVia: "own email" });
    return ok({ invited: true });
  } catch (err) {
    console.error("[game] mark invited failed", err);
    return fail("Something went wrong.", 500);
  }
}

import { fail, ok, requireAdmin } from "@/lib/game/auth";
import { getRepo } from "@/lib/game/server";
import { isIdShape } from "@/lib/game/tokens";

type Action = "rotate" | "remove";

// Rotation is stored next to the photo path, so a new upload starts upright.
export async function POST(req: Request) {
  const admin = await requireAdmin(req);
  if (typeof admin !== "string") return admin;

  let id: unknown;
  let action: Action;
  try {
    ({ id, action } = (await req.json()) as { id?: unknown; action: Action });
  } catch {
    return fail("Bad request.", 400);
  }
  if (!isIdShape(id) || !["rotate", "remove"].includes(action)) return fail("Bad request.", 400);

  try {
    const repo = getRepo();
    const entry = await repo.entry(id);
    if (!entry.photo) return fail("No photo for that member.", 404);
    const staff = await repo.staff(id);
    if (action === "rotate") {
      const prior = staff.rotation?.path === entry.photo.path ? staff.rotation.deg : 0;
      const deg = (prior + 90) % 360;
      await repo.saveStaff(id, { ...staff, rotation: { path: entry.photo.path, deg } });
      return ok({ deg });
    }
    await repo.saveEntry(id, { ...entry, photo: undefined });
    await repo.removePhoto(entry.photo.path);
    return ok({ removed: true });
  } catch (err) {
    console.error(`[game] photo ${action} failed`, err);
    return fail("Something went wrong.", 500);
  }
}

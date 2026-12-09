import { fail, ok, requireAdmin } from "@/lib/game/auth";
import { addMember } from "@/lib/game/roster";
import { getRepo, publicOrigin } from "@/lib/game/server";
import { newId, newToken } from "@/lib/game/tokens";

const field = (v: unknown) => String(v ?? "").slice(0, 200);

// Add one late member without re-importing the roster. Nobody else's link changes.
export async function POST(req: Request) {
  const admin = await requireAdmin(req);
  if (typeof admin !== "string") return admin;

  let row;
  try {
    const b = (await req.json()) as Record<string, unknown>;
    row = { name: field(b.name), email: field(b.email), company: field(b.company), profession: field(b.profession), focus: field(b.focus) };
  } catch {
    return fail("Bad request.", 400);
  }

  try {
    const repo = getRepo();
    const { roster, member, added } = addMember(await repo.roster(), row, { id: newId, token: newToken });
    if (added) {
      await repo.saveRoster(roster);
      console.info(`[game] ${admin} added ${member.name} to the roster`);
    }
    return ok({ added, name: member.name, link: `${publicOrigin(req)}/u/${member.token}`, count: roster.length });
  } catch (err) {
    if (err instanceof Error && /name|email/.test(err.message)) return fail(err.message, 400);
    console.error("[game] add member failed", err);
    return fail("Couldn't add that member. Try again.", 500);
  }
}

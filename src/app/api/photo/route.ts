import { currentAdmin, fail } from "@/lib/game/auth";
import { getRepo } from "@/lib/game/server";
import { isIdShape, isTokenShape } from "@/lib/game/tokens";

// Photos live in a private zone and are only ever streamed through here:
// ?t=<token> gives a member their own photo, ?id=<id> needs an admin session.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const token = url.searchParams.get("t");
  const id = url.searchParams.get("id");
  try {
    const repo = getRepo();
    let memberId: string | null = null;
    if (isTokenShape(token)) {
      memberId = (await repo.byToken(token))?.id ?? null;
    } else if (isIdShape(id) && (await currentAdmin())) {
      memberId = id;
    }
    if (!memberId) return fail("Not found.", 404);
    const entry = await repo.entry(memberId);
    const bytes = entry.photo ? await repo.photo(entry.photo.path) : null;
    if (!bytes) return fail("Not found.", 404);
    return new Response(bytes as unknown as BodyInit, {
      headers: {
        "Content-Type": "image/jpeg",
        "Cache-Control": "private, no-store",
        "X-Robots-Tag": "noindex, nofollow",
      },
    });
  } catch (err) {
    console.error("[game] photo failed", err);
    return fail("Something went wrong.", 500);
  }
}

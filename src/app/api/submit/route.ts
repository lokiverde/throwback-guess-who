import { fail, ok } from "@/lib/game/auth";
import { GAME } from "@/lib/game/config";
import { cleanText, isUploadOpen, photoProblem } from "@/lib/game/rules";
import { stripJpegMetadata } from "@/lib/game/jpeg-clean";
import { getRepo } from "@/lib/game/server";
import { isTokenShape } from "@/lib/game/tokens";

/**
 * Member upload. Gated by the personal token from the invite, so it is not a
 * public form and sends no email. The browser has already shrunk the photo to
 * a JPEG; the server checks it again and strips any EXIF or location data
 * that a direct upload could still carry.
 */

const WINDOW_MS = 10 * 60_000;
const MAX_PER_WINDOW = 20;
const hits = new Map<string, number[]>();

function rateLimited(token: string, now: number): boolean {
  const recent = (hits.get(token) ?? []).filter((t) => now - t < WINDOW_MS);
  hits.set(token, [...recent, now]);
  return recent.length >= MAX_PER_WINDOW;
}

export async function POST(req: Request) {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return fail("That upload didn't come through. Try again.", 400);
  }
  const token = form.get("token");
  if (!isTokenShape(token)) return fail("This link isn't valid. Check your invite email.", 404);
  const now = Date.now();

  try {
    const repo = getRepo();
    const member = await repo.byToken(token);
    if (!member) return fail("This link isn't valid. Check your invite email.", 404);
    // Counted per real member only, so made-up links can't grow this map.
    if (rateLimited(member.id, now)) return fail("Too many tries. Wait a few minutes.", 429);
    const game = await repo.game();
    if (!isUploadOpen(now, GAME.deadlineAt, game.locked)) return fail("Uploads are closed.", 403);

    const entry = await repo.entry(member.id);
    const file = form.get("photo");
    let photo = entry.photo;
    if (file instanceof File && file.size > 0) {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const problem = photoProblem(bytes);
      if (problem) return fail(problem, 400);
      const clean = stripJpegMetadata(bytes);
      if (!clean) return fail("We couldn't read that photo. Try a JPG or a screenshot of it.", 400);
      photo = { path: await repo.putPhoto(member.id, clean), uploadedAt: new Date(now).toISOString() };
    }
    if (!photo) return fail("Choose a photo first.", 400);

    await repo.saveEntry(member.id, {
      ...entry,
      photo,
      wantedToBe: cleanText(form.get("wantedToBe")),
      clue: cleanText(form.get("clue")),
    });
    // A close-out that started while this upload was in flight must still
    // leave no photo behind: it marks the game closed before deleting.
    if ((await repo.game()).closedAt) {
      await repo.removePhoto(photo.path).catch((err) => console.error("[game] late photo cleanup", err));
      await repo.saveEntry(member.id, { ...(await repo.entry(member.id)), photo: undefined });
      return fail("Uploads are closed.", 403);
    }
    if (entry.photo && entry.photo.path !== photo.path) {
      await repo.removePhoto(entry.photo.path).catch((err) => console.error("[game] old photo cleanup", err));
    }
    return ok({ saved: true });
  } catch (err) {
    console.error("[game] submit failed", err);
    return fail("Something went wrong saving your photo. Try again.", 500);
  }
}

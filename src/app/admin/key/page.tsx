/* eslint-disable @next/next/no-img-element -- photos stream from a private API route */
import { redirect } from "next/navigation";
import { slides } from "@/lib/game/admin-view";
import { currentAdmin } from "@/lib/game/auth";
import { GAME } from "@/lib/game/config";
import { getRepo } from "@/lib/game/server";

export const dynamic = "force-dynamic";

export default async function AnswerKeyPage() {
  if (!(await currentAdmin())) redirect("/admin");
  const repo = getRepo();
  const [rows, game] = await Promise.all([repo.rows(), repo.game()]);
  const list = slides(rows, game);

  return (
    <main className="mx-auto max-w-3xl px-5 py-8 print:py-0">
      <h1 className="font-display text-2xl font-bold">Answer key</h1>
      <p className="text-sm text-muted">
        {GAME.groupName}, {GAME.meetingLabel}. {list.length} photos.
        {game.order.length === 0 && " Not shuffled yet, so these numbers will change when you shuffle."}
      </p>
      <ol className="mt-5 divide-y divide-slate-200 rounded-xl bg-white ring-1 ring-slate-200">
        {list.map((s) => (
          <li key={s.id} className="flex items-center gap-4 px-4 py-2.5 break-inside-avoid">
            <span className="w-8 text-right font-display text-lg font-bold text-gold">{s.n}</span>
            <img
              src={`/api/photo?id=${s.id}`}
              alt=""
              style={{ transform: `rotate(${s.deg}deg)` }}
              className="h-14 w-14 rounded object-cover"
            />
            <div className="min-w-0">
              <p className="font-medium">{s.name}</p>
              <p className="text-xs text-muted">
                {[s.role, s.company].filter(Boolean).join(", ")}
                {s.wantedToBe && ` · Wanted to be ${s.wantedToBe}`}
                {s.clue && ` · Clue: ${s.clue}`}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </main>
  );
}

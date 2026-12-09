import { GAME } from "@/lib/game/config";

/** Plain header for every page. Swap in your group's logo here if you like. */
export default function GameHeader() {
  return (
    <header className="mx-auto flex max-w-3xl items-center justify-center gap-3 rounded-2xl bg-ink px-5 py-4 text-white">
      <span aria-hidden className="text-3xl">🧒</span>
      <div className="text-left">
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-gold">{GAME.groupName}</p>
        <p className="font-display text-xl font-bold">Throwback guess who</p>
      </div>
    </header>
  );
}

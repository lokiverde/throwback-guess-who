"use client";

/* eslint-disable @next/next/no-img-element -- photos stream from a private API route */
import { useCallback, useEffect, useMemo, useState } from "react";
import type { Slide } from "@/lib/game/admin-view";

interface SlideshowProps {
  slides: Slide[];
  groupName: string;
  meetingLabel: string;
}

// One person at a time: guess, a blank (so a double click doesn't give the
// answer away), then the reveal. Same order as the offline PDF.
type Step =
  | { kind: "title" }
  | { kind: "guess" | "blank" | "reveal"; s: Slide }
  | { kind: "end" };

function Photo({ s }: { s: Slide }) {
  const sideways = s.deg % 180 !== 0;
  return (
    <img
      src={`/api/photo?id=${s.id}`}
      alt={`Number ${s.n}`}
      style={{
        transform: `rotate(${s.deg}deg)`,
        maxHeight: sideways ? "58vw" : "92vh",
        maxWidth: sideways ? "92vh" : "58vw",
      }}
      className="object-contain shadow-2xl"
    />
  );
}

export default function Slideshow({ slides, groupName, meetingLabel }: SlideshowProps) {
  const steps = useMemo<Step[]>(
    () => [
      { kind: "title" },
      ...slides.flatMap((s): Step[] => [{ kind: "guess", s }, { kind: "blank", s }, { kind: "reveal", s }]),
      { kind: "end" },
    ],
    [slides],
  );
  const [i, setI] = useState(0);
  const go = useCallback((d: number) => setI((x) => Math.max(0, Math.min(steps.length - 1, x + d))), [steps.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (["ArrowRight", "PageDown", " ", "Enter"].includes(e.key)) { e.preventDefault(); go(1); }
      else if (["ArrowLeft", "PageUp", "Backspace"].includes(e.key)) { e.preventDefault(); go(-1); }
      else if (e.key === "f" || e.key === "F") {
        if (document.fullscreenElement) void document.exitFullscreen();
        else void document.documentElement.requestFullscreen().catch(() => undefined);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  const step = steps[i];
  const s = step.kind === "guess" || step.kind === "reveal" ? step.s : null;
  const upcoming = steps.slice(i + 1).find((x) => x.kind === "guess");
  const total = slides.length;

  return (
    <div className="fixed inset-0 z-50 flex select-none flex-col bg-[#0B1220] text-white">
      <div className="relative flex flex-1 items-center justify-center overflow-hidden">
        {step.kind === "title" && (
          <div className="px-6 text-center">
            <p className="text-sm font-semibold uppercase tracking-[0.3em] text-gold">{groupName} · {meetingLabel}</p>
            <h1 className="mt-4 font-display text-6xl font-bold">Guess who?</h1>
            <p className="mt-4 text-xl text-slate-300">{total} kids. Call out who you think each one is.</p>
          </div>
        )}
        {s && (
          <>
            <div className="absolute left-6 top-8 w-[17vw] min-w-44 text-left">
              {step.kind === "guess" ? (
                <>
                  <p className="font-display text-3xl font-bold text-gold">Number</p>
                  <p className="font-display text-9xl font-bold leading-none text-gold">{s.n}</p>
                  {s.clue && (
                    <>
                      <p className="mt-8 text-sm font-semibold uppercase tracking-widest text-slate-500">Clue</p>
                      <p className="mt-1 text-2xl text-white">{s.clue}</p>
                    </>
                  )}
                </>
              ) : (
                <>
                  <p className="font-display text-3xl font-bold text-gold">Number {s.n}</p>
                  <p className="mt-4 font-display text-4xl font-bold">{s.name}</p>
                  {s.wantedToBe && <p className="mt-4 text-xl text-gold">Wanted to be {s.wantedToBe}</p>}
                  <p className="mt-3 text-lg text-slate-300">
                    {s.wantedToBe ? "Now: " : ""}
                    {[s.role, s.company].filter(Boolean).join(", ")}
                  </p>
                </>
              )}
            </div>
            {/* keyed so a new person never shows the last photo while theirs loads */}
            <Photo key={s.id} s={s} />
          </>
        )}
        {step.kind === "end" && (
          <div className="px-6 text-center">
            <h2 className="font-display text-5xl font-bold">Thanks for playing</h2>
            <p className="mt-4 text-xl text-slate-300">{groupName}</p>
          </div>
        )}
      </div>
      <div className="flex items-center justify-between px-5 py-2 text-xs text-slate-500">
        <span>{s ? `${s.n} of ${total}` : ""}</span>
        <span className="hidden sm:inline">Arrows or clicker to move · F full screen</span>
        <span className="flex gap-2">
          <button onClick={() => go(-1)} className="rounded border border-slate-700 px-3 py-1 hover:bg-slate-800">Back</button>
          <button onClick={() => go(1)} className="rounded border border-slate-700 px-3 py-1 hover:bg-slate-800">Next</button>
        </span>
      </div>
      {upcoming && upcoming.kind === "guess" && <img src={`/api/photo?id=${upcoming.s.id}`} alt="" className="hidden" />}
    </div>
  );
}

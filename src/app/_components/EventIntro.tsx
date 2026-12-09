import { GAME } from "@/lib/game/config";

const STEPS = [
  {
    title: "Send a kid photo",
    body: "One picture of you somewhere around age 3 to 10. A phone shot of an old print works fine.",
  },
  {
    title: "Add a comment",
    body: "If you like: what you wanted to be back then, and one clue for the group.",
  },
  {
    title: "Guess who",
    body: "We show the kids one at a time and everyone guesses. Then the reveal: who it was, what they wanted to be, and what they do now.",
  },
] as const;

/** What the throwback is, for the public page and the admin sign-in. */
export default function EventIntro() {
  return (
    <section className="mx-auto max-w-3xl text-center">
      <p className="text-xs font-semibold uppercase tracking-widest text-gold">
        <span className="block sm:inline">{GAME.groupName}</span>
        <span className="hidden sm:inline"> · </span>
        <span className="block sm:inline">{GAME.meetingLabel}</span>
      </p>
      <h1 className="mt-2 font-display text-3xl font-bold">{GAME.month} throwback</h1>
      <p className="mx-auto mt-3 max-w-xl leading-relaxed text-muted">
        Our {GAME.month} meeting is a guess who game. Everyone shares a picture of themselves as a kid, and the group tries
        to match each kid to the member they grew up to be.
      </p>
      <ol className="mt-6 grid gap-3 text-left sm:grid-cols-3">
        {STEPS.map((step, i) => (
          <li key={step.title} className="rounded-xl bg-white p-4 ring-1 ring-slate-200">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-ink text-sm font-bold text-white">
              {i + 1}
            </span>
            <p className="mt-2 font-semibold">{step.title}</p>
            <p className="mt-1 text-sm leading-relaxed text-muted">{step.body}</p>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-sm text-muted">
        Photos are due {GAME.deadlineLabel}. Only {GAME.leaders} see them before the meeting.
      </p>
    </section>
  );
}

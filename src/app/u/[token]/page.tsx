import { GAME } from "@/lib/game/config";
import { isUploadOpen } from "@/lib/game/rules";
import { getRepo } from "@/lib/game/server";
import { isTokenShape } from "@/lib/game/tokens";
import UploadForm from "../../_components/UploadForm";

export const dynamic = "force-dynamic";

function Missing() {
  return (
    <main className="mx-auto max-w-md px-5 py-16 text-center">
      <h1 className="font-display text-2xl font-bold">That link didn&apos;t work</h1>
      <p className="mt-3 text-muted">Open the link from your invite email again, or ask {GAME.helpContact} to resend it.</p>
    </main>
  );
}

export default async function UploadPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!isTokenShape(token)) return <Missing />;
  const repo = getRepo();
  const member = await repo.byToken(token);
  if (!member) return <Missing />;
  const [entry, game] = await Promise.all([repo.entry(member.id), repo.game()]);

  return (
    <main className="mx-auto max-w-md px-5 pb-10 pt-8">
      <p className="text-xs font-semibold uppercase tracking-widest text-gold">
        <span className="block">{GAME.groupName}</span>
        <span className="block">{GAME.meetingLabel}</span>
      </p>
      <h1 className="mt-2 font-display text-3xl font-bold leading-tight">
        Hi {member.name.split(/\s+/)[0]}, guess who?
      </h1>
      <p className="mt-3 text-[15px] leading-relaxed text-muted">
        Send one photo of you between about ages 3 and 10. A phone shot of an old print works.
        Only {GAME.leaders} see it before the meeting.
      </p>
      {game.closedAt ? (
        <p className="mt-6 rounded-xl bg-slate-50 px-4 py-4 text-[15px] leading-relaxed ring-1 ring-slate-200">
          The game is over, and every photo has been deleted. Thanks for playing.
        </p>
      ) : (
      <UploadForm
        token={token}
        hasPhoto={Boolean(entry.photo)}
        wantedToBe={entry.wantedToBe}
        clue={entry.clue}
        open={isUploadOpen(Date.now(), GAME.deadlineAt, game.locked)}
        deadlineLabel={GAME.deadlineLabel}
        meetingLabel={GAME.meetingLabel}
        helpContact={GAME.helpContact}
      />
      )}
    </main>
  );
}

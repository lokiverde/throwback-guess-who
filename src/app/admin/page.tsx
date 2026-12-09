import { headers } from "next/headers";
import { adminRows, adminStats, autoRemindNote, slides } from "@/lib/game/admin-view";
import { currentAdmin } from "@/lib/game/auth";
import { GAME } from "@/lib/game/config";
import { normalizeEmail } from "@/lib/game/rules";
import { gameEnv, getRepo, publicOrigin } from "@/lib/game/server";
import AdminActions from "../_components/AdminActions";
import GameHeader from "../_components/GameHeader";
import ExportPdf from "../_components/ExportPdf";
import LeaderLinks from "../_components/LeaderLinks";
import RosterImport from "../_components/RosterImport";
import RosterTable from "../_components/RosterTable";
import SignInForm from "../_components/SignInForm";

export const dynamic = "force-dynamic";

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-white p-4 ring-1 ring-slate-200">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 font-display text-2xl font-bold">{value}</p>
    </div>
  );
}

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ signin?: string }> }) {
  const admin = await currentAdmin();
  if (!admin) {
    const { signin } = await searchParams;
    return <SignInForm expired={signin === "expired"} sender={gameEnv().from} />;
  }

  const repo = getRepo();
  const [rows, game] = await Promise.all([repo.rows(), repo.game()]);
  const origin = publicOrigin(await headers());
  const stats = adminStats(rows, game, Date.now());
  const nameOf = new Map(rows.map((r) => [normalizeEmail(r.member.email), r.member.name.trim().split(/\s+/)[0] ?? r.member.name]));
  const leaders = gameEnv()
    .admins.filter((e) => e !== admin)
    .map((e) => ({ email: e, name: nameOf.get(e) ?? e }));

  return (
    <main className="mx-auto max-w-5xl px-5 py-8">
      <GameHeader />
      <div className="mt-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-gold">{GAME.groupName}</p>
          <h1 className="font-display text-2xl font-bold">{GAME.month} throwback</h1>
          <p className="text-sm text-muted">
            Meeting {GAME.meetingLabel}. Photos due {GAME.deadlineLabel}.
          </p>
        </div>
        <form action="/api/admin/logout" method="post" className="text-sm text-muted">
          Signed in as {admin} ·{" "}
          <button type="submit" className="underline">
            Sign out
          </button>
        </form>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tile label="Uploaded" value={`${stats.uploaded} of ${stats.total}`} />
        <Tile label="Opened, no photo" value={String(stats.openedNoPhoto)} />
        <Tile label="Not invited yet" value={String(stats.notInvited)} />
        <Tile label="Days left" value={stats.open ? String(stats.daysLeft) : "Closed"} />
      </div>

      {rows.length > 0 && (
        <AdminActions
          stats={stats}
          invitesLive={gameEnv().invitesLive}
          autoRemindNote={autoRemindNote(stats.autoRemind, game, gameEnv().invitesLive)}
        />
      )}
      <LeaderLinks leaders={leaders} until={GAME.adminLinkLabel} />
      {rows.length > 0 && (
        <ExportPdf
          slides={slides(rows, game)}
          groupName={GAME.groupName}
          meetingLabel={GAME.meetingLabel}
          shuffled={stats.shuffled}
        />
      )}
      <RosterImport hasRoster={rows.length > 0} />
      {rows.length > 0 && <RosterTable rows={adminRows(rows, origin)} />}
    </main>
  );
}

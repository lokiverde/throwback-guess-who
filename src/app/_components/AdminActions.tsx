"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { AdminStats } from "@/lib/game/admin-view";
import { btn, postJson } from "./admin-api";

interface SendResult {
  sent: number;
  failed: string[];
  held?: number;
  /** Invites only: whether the leaders' summary email went out. */
  summary?: boolean;
}

interface AdminActionsProps {
  stats: AdminStats;
  /** False = test mode: invites and reminders are counted, never sent. */
  invitesLive: boolean;
  /** Server-built line about the automatic reminder. */
  autoRemindNote: string;
}

export default function AdminActions({ stats, invitesLive, autoRemindNote }: AdminActionsProps) {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null);

  async function run<T>(key: string, url: string, body: unknown, done: (d: T | null) => string) {
    setBusy(key);
    setNote(null);
    const r = await postJson<T>(url, body);
    setBusy("");
    setNote(r.ok ? { text: done(r.data) } : { text: r.error ?? "Failed.", bad: true });
    router.refresh();
  }

  const sendSummary = (d: SendResult | null) => {
    if (!d) return "Done.";
    if (d.held !== undefined) return `Test mode: nothing sent. ${d.held} would have gone out, and nobody was marked invited.`;
    const base = `Sent ${d.sent}.${d.failed.length ? ` Failed: ${d.failed.join(", ")}.` : ""}`;
    if (d.summary === undefined) return base;
    return `${base} ${d.summary ? "The leaders got one email listing who it went to." : "The summary email to the leaders didn't go out."}`;
  };

  const autoOff = stats.autoRemind === "off";
  const canToggle = autoOff || stats.autoRemind === "waiting" || stats.autoRemind === "due";

  const send = (kind: "invite" | "remind", count: number) => {
    const what = kind === "invite" ? "invite" : "reminder";
    if (count === 0) return setNote({ text: `Nobody needs a ${what} right now.` });
    const who = `${count} member${count === 1 ? "" : "s"}`;
    const ask = invitesLive ? `Email the ${what} to ${who} now?` : `Test mode: count the ${what}s for ${who}? Nothing will be sent.`;
    if (!window.confirm(ask)) return;
    void run<SendResult>(kind, "/api/admin/send", { kind }, sendSummary);
  };

  return (
    <section className="mt-6 rounded-xl bg-white p-4 ring-1 ring-slate-200">
      {!invitesLive && (
        <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-amber-200">
          <strong>Test mode.</strong>{" "}
          Invites and reminders are held: the buttons only count who would get one, and no email
          goes to members. Send test to me goes to you only. Send preview to leaders goes to the other leaders only.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button className={btn} disabled={!!busy} onClick={() => run<SendResult>("test", "/api/admin/send", { kind: "test" }, () => "Sent to you only: the invite and the leader note. Check your inbox.")}>
          {busy === "test" ? "Sending..." : "Send test to me"}
        </button>
        <button
          className={btn}
          disabled={!!busy}
          onClick={() => {
            if (!window.confirm("Email a review copy of the invite to the other group leaders? It includes their own upload link and the admin page link. It doesn't count as their invite.")) return;
            void run<SendResult>("preview", "/api/admin/send", { kind: "preview" }, sendSummary);
          }}
        >
          {busy === "preview" ? "Sending..." : "Send preview to leaders"}
        </button>
        <button className={btn} disabled={!!busy || !stats.open} onClick={() => send("invite", stats.notInvited)}>
          {busy === "invite" ? "Working..." : `${invitesLive ? "Send" : "Count"} invites (${stats.notInvited})`}
        </button>
        <button className={btn} disabled={!!busy || !stats.open} onClick={() => send("remind", stats.toRemind)}>
          {busy === "remind" ? "Working..." : `${invitesLive ? "Remind" : "Count"} no-photo (${stats.toRemind})`}
        </button>
        {!stats.closedAt && (
          <button className={btn} disabled={!!busy} onClick={() => run("lock", "/api/admin/game", { action: stats.locked ? "unlock" : "lock" }, () => (stats.locked ? "Uploads reopened." : "Uploads locked."))}>
            {stats.locked ? "Reopen uploads" : "Lock uploads"}
          </button>
        )}
        <button className={btn} disabled={!!busy} onClick={() => run("shuffle", "/api/admin/game", { action: "shuffle" }, () => "Order shuffled. Numbers are set.")}>
          {stats.shuffled ? "Reshuffle order" : "Shuffle order"}
        </button>
        <a className={btn} href="/admin/present" target="_blank" rel="noopener">
          Present
        </a>
        <a className={btn} href="/admin/key" target="_blank" rel="noopener">
          Answer key
        </a>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 ring-1 ring-slate-200">
        <p className="text-sm">
          <strong>Automatic reminder.</strong> {autoRemindNote}
        </p>
        {canToggle && (
          <button
            className={btn}
            disabled={!!busy}
            onClick={() =>
              run("auto", "/api/admin/game", { action: autoOff ? "autoRemindOn" : "autoRemindOff" }, () =>
                autoOff ? "Automatic reminder is on." : "Automatic reminder is off.",
              )
            }
          >
            {busy === "auto" ? "Saving..." : autoOff ? "Turn on" : "Turn off"}
          </button>
        )}
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-red-50 px-3 py-2 ring-1 ring-red-200">
        {stats.closedAt ? (
          <p className="text-sm text-red-900">
            <strong>Closed out</strong>{" "}
            {`on ${new Date(stats.closedAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}. Uploads are shut and every photo is deleted. Names and answers are kept.`}
          </p>
        ) : (
          <p className="text-sm text-red-900">
            <strong>After the meeting: close out the game.</strong>{" "}
            {`Locks uploads for good and permanently deletes every photo (${stats.uploaded} on file). Names, emails and answers stay. This can't be undone.`}
          </p>
        )}
        <button
          className={btn}
          disabled={!!busy}
          onClick={() => {
            const typed = window.prompt(
              `Close out the game? This locks uploads and permanently deletes every photo. It can't be undone.\n\nType DELETE to confirm.`,
            );
            if (typed === null) return;
            void run<{ deleted: number }>("closeout", "/api/admin/closeout", { confirm: typed }, (d) =>
              `Closed out. ${d?.deleted ?? 0} photo file${d?.deleted === 1 ? "" : "s"} deleted, none left. Uploads are shut.`,
            );
          }}
        >
          {busy === "closeout" ? "Closing out..." : stats.closedAt ? "Run close-out again" : "Close out and delete photos"}
        </button>
      </div>
      {note && <p className={`mt-3 text-sm ${note.bad ? "text-red-700" : "text-emerald-700"}`}>{note.text}</p>}
      <p className="mt-2 text-xs text-muted">
        Order: send a test to yourself, then a preview to the other leaders for their input, then invites. Invites go only to
        members not invited yet, each to that member alone. Right after, the leaders on the summary list get one email listing who it went to. Reminders go only to invited members without a photo, at most once a day, and the automatic one goes out by itself unless you turn it off.
        Shuffle after the deadline so the slide numbers match the answer key.
      </p>
    </section>
  );
}

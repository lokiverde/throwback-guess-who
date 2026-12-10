"use client";

/* eslint-disable @next/next/no-img-element -- photos stream from a private API route */
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { AdminRow } from "@/lib/game/admin-view";
import { mailtoHref } from "@/lib/game/invite-text";
import type { Status } from "@/lib/game/rules";
import { postJson } from "./admin-api";

const BADGE: Record<Status, string> = {
  uploaded: "bg-emerald-100 text-emerald-800",
  opened: "bg-amber-100 text-amber-800",
  invited: "bg-slate-100 text-slate-700",
  "not invited": "bg-white text-slate-500 ring-1 ring-slate-200",
};

const link = "text-xs font-medium text-ink underline-offset-2 hover:underline";

export default function RosterTable({ rows }: { rows: AdminRow[] }) {
  const router = useRouter();
  const [copied, setCopied] = useState("");
  const [error, setError] = useState("");

  async function copy(r: AdminRow) {
    try {
      await navigator.clipboard.writeText(r.link);
      setCopied(r.id);
      setTimeout(() => setCopied(""), 2000);
    } catch {
      window.prompt(`Copy ${r.name}'s link:`, r.link);
    }
  }

  /** Sending from your own email: mark them invited so the automatic reminder still reaches them. */
  function sentFromMe(r: AdminRow) {
    void postJson("/api/admin/invited", { id: r.id }).then(() => router.refresh());
  }

  async function copyInvite(r: AdminRow) {
    const text = `To: ${r.email}\nSubject: ${r.inviteSubject}\n\n${r.inviteBody}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(`invite-${r.id}`);
      setTimeout(() => setCopied(""), 2000);
    } catch {
      window.prompt(`Copy ${r.name}'s invite:`, text);
      return;
    }
    sentFromMe(r);
  }

  async function photo(r: AdminRow, action: "rotate" | "remove") {
    if (action === "remove" && !window.confirm(`Remove ${r.name}'s photo? They can upload a new one with their link.`)) return;
    setError("");
    const res = await postJson("/api/admin/photo", { id: r.id, action });
    if (!res.ok) setError(res.error ?? "Failed.");
    router.refresh();
  }

  return (
    <section className="mt-6 overflow-hidden rounded-xl bg-white ring-1 ring-slate-200">
      <p className="border-b border-slate-100 px-4 py-3 text-sm text-muted">
        <strong className="text-ink">Rather send from your own email?</strong>{" "}
        Email from me opens your mail app with that
        member&apos;s invite and link filled in. Copy invite puts the same thing on your clipboard for Gmail or Outlook on
        the web. Either one marks them invited, so the automatic reminder still reaches them if no photo comes.
      </p>
      {error && <p className="px-4 pt-3 text-sm text-red-700">{error}</p>}
      <ul className="divide-y divide-slate-100">
        {rows.map((r) => (
          <li key={r.id} className="flex items-center gap-3 px-4 py-3">
            {r.hasPhoto ? (
              <a href={`/api/photo?id=${r.id}&v=${r.photoKey}`} target="_blank" rel="noopener" className="shrink-0">
                <img
                  src={`/api/photo?id=${r.id}&v=${r.photoKey}`}
                  alt={`${r.name} as a kid`}
                  style={{ transform: `rotate(${r.deg}deg)` }}
                  className="h-12 w-12 rounded-md object-cover"
                />
              </a>
            ) : (
              <div className="h-12 w-12 shrink-0 rounded-md border border-dashed border-slate-300" />
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{r.name}</p>
              <p className="truncate text-xs text-muted">
                {[r.role, r.company].filter(Boolean).join(", ")}
              </p>
              {(r.wantedToBe || r.clue) && (
                <p className="truncate text-xs text-muted">
                  {r.wantedToBe && `Wanted to be: ${r.wantedToBe}. `}
                  {r.clue && `Clue: ${r.clue}`}
                </p>
              )}
            </div>
            <span className={`shrink-0 rounded px-2 py-0.5 text-xs font-medium ${BADGE[r.status]}`}>{r.status}</span>
            <div className="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:gap-3">
              <a className={link} href={mailtoHref(r.email, r.inviteSubject, r.inviteBody)} onClick={() => sentFromMe(r)}>
                Email from me
              </a>
              <button className={link} onClick={() => copyInvite(r)}>
                {copied === `invite-${r.id}` ? "Copied" : "Copy invite"}
              </button>
              <button className={link} onClick={() => copy(r)}>
                {copied === r.id ? "Copied" : "Copy link"}
              </button>
              {r.hasPhoto && (
                <>
                  <button className={link} onClick={() => photo(r, "rotate")}>Rotate</button>
                  <button className={`${link} text-red-700`} onClick={() => photo(r, "remove")}>Remove</button>
                </>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

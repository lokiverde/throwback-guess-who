"use client";

import { useRouter } from "next/navigation";
import { useState, type ChangeEvent } from "react";
import { btn, postJson } from "./admin-api";

interface ImportResult {
  count: number;
  added: number;
  kept: number;
  removed: number;
  skipped: string[];
}

export default function RosterImport({ hasRoster }: { hasRoster: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null);

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (hasRoster && !window.confirm("Replace the roster with this file? Members not in the file are removed. Everyone else keeps their link.")) return;
    setBusy(true);
    setNote(null);
    const r = await postJson<ImportResult>("/api/admin/roster", { csv: await file.text() });
    setBusy(false);
    if (!r.ok || !r.data) return setNote({ text: r.error ?? "Import failed.", bad: true });
    const d = r.data;
    const skipped = d.skipped.length ? ` Skipped (no email or duplicate): ${d.skipped.join(", ")}.` : "";
    setNote({ text: `${d.count} members. ${d.added} new, ${d.kept} kept, ${d.removed} removed.${skipped}` });
    router.refresh();
  }

  return (
    <details open={!hasRoster} className="mt-6 rounded-xl bg-white p-4 ring-1 ring-slate-200">
      <summary className="cursor-pointer text-sm font-semibold">{hasRoster ? "Update roster" : "Import the roster to start"}</summary>
      <p className="mt-2 text-sm text-muted">
        Use your member directory export (CSV) with Name and Email columns. Only name, email, company, profession and focus are kept.
      </p>
      <label className={`${btn} mt-3 cursor-pointer`}>
        {busy ? "Importing..." : "Choose CSV file"}
        <input type="file" accept=".csv,text/csv" onChange={onFile} disabled={busy} className="sr-only" />
      </label>
      {note && <p className={`mt-3 text-sm ${note.bad ? "text-red-700" : "text-emerald-700"}`}>{note.text}</p>}
    </details>
  );
}

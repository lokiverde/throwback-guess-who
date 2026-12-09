"use client";

import { useState } from "react";
import { btn, postJson } from "./admin-api";

export interface Leader {
  email: string;
  name: string;
}

interface Result {
  text: string;
  link: string;
}

/** Each leader's own login link: copy it into your email, or have the site email it. */
export default function LeaderLinks({ leaders, until }: { leaders: Leader[]; until: string }) {
  const [busy, setBusy] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  if (leaders.length === 0) return null;

  async function go(l: Leader, send: boolean) {
    if (send && !window.confirm(`Email ${l.name} their login link now?`)) return;
    setBusy(`${l.email}:${send}`);
    setError("");
    setResult(null);
    const r = await postJson<{ link: string; sent: boolean }>("/api/admin/link", { email: l.email, send });
    setBusy("");
    if (!r.ok || !r.data) return setError(r.error ?? "Couldn't make the link.");
    const { link } = r.data;
    if (send) return setResult({ text: `Emailed ${l.name} their login link.`, link });
    const copied = await navigator.clipboard.writeText(link).then(() => true, () => false);
    setResult({ text: copied ? `Copied ${l.name}'s login link. Paste it into an email to them.` : `${l.name}'s login link:`, link });
  }

  return (
    <section className="mt-6 rounded-xl bg-white p-4 ring-1 ring-slate-200">
      <h2 className="font-semibold">Login links for leaders</h2>
      <p className="mt-1 text-sm text-muted">
        Each leader&apos;s own link signs them straight in, no password, on any device until {until}. Email it from here, or
        copy it into your own email.
      </p>
      <div className="mt-3 flex flex-col gap-2">
        {leaders.map((l) => (
          <div key={l.email} className="flex flex-wrap items-center gap-2">
            <span className="w-24 text-sm font-medium">{l.name}</span>
            <button className={btn} disabled={!!busy} onClick={() => void go(l, true)}>
              {busy === `${l.email}:true` ? "Sending..." : `Email it to ${l.name}`}
            </button>
            <button className={btn} disabled={!!busy} onClick={() => void go(l, false)}>
              {busy === `${l.email}:false` ? "Making..." : "Copy link"}
            </button>
          </div>
        ))}
      </div>
      {error && <p className="mt-3 text-sm text-red-700">{error}</p>}
      {result && (
        <div className="mt-3">
          <p className="text-sm text-emerald-700">{result.text}</p>
          <input
            readOnly
            value={result.link}
            onFocus={(e) => e.currentTarget.select()}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs"
          />
        </div>
      )}
    </section>
  );
}

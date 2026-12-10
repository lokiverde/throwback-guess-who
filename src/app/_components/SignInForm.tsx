"use client";

import { useState, type FormEvent } from "react";
import GameHeader from "./GameHeader";
import EventIntro from "./EventIntro";

interface SignInFormProps {
  expired: boolean;
  /** The sender, like "Alex Rivera <alex@yourdomain.com>", so people know what to look for. */
  sender: string;
}

export default function SignInForm({ expired, sender }: SignInFormProps) {
  const fromAddress = sender.match(/<([^>]+)>/)?.[1] ?? sender;
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState(
    expired
      ? "That sign-in link expired or was already used. Get a new one below."
      : "",
  );

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!email.trim()) return setError("Enter your email.");
    setState("sending");
    setError("");
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setState("sent");
    } catch {
      setError("Couldn't send the link. Try again.");
      setState("idle");
    }
  }

  return (
    <main className="px-5 py-10">
      <GameHeader />
      <div className="mt-8">
        <EventIntro />
      </div>
      <div className="mx-auto mt-8 max-w-sm">
        <h2 className="text-center font-display text-xl font-bold">Admin sign-in</h2>
        <p className="mt-1 text-center text-sm text-muted">
          For group leaders: see who has sent a photo, send reminders and run the slideshow.
        </p>
        <p className="mt-2 text-center text-sm text-muted">
          There&apos;s no password. Enter your email and we&apos;ll send you a one-time sign-in link.
        </p>
        {state === "sent" ? (
          <p className="mt-6 rounded-xl bg-white p-5 text-center text-sm ring-1 ring-slate-200">
            If <strong>{email.trim()}</strong>{" "}
            {`is on the admin list, a sign-in link is on its way from ${fromAddress}. Check your inbox and spam folder. Nothing after a few minutes? Ask whoever set up the game for your own login link.`}
          </p>
        ) : (
          <form
            onSubmit={onSubmit}
            className="mt-6 rounded-xl bg-white p-5 ring-1 ring-slate-200"
          >
            <label className="block text-sm font-medium">
              Your email
              <input
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError("");
                }}
                autoComplete="email"
                placeholder="name@company.com"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-ink"
              />
            </label>
            {error && (
              <p role="alert" className="mt-3 text-sm text-red-700">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={state === "sending"}
              className="mt-4 w-full rounded-lg bg-ink py-2.5 font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {state === "sending" ? "Sending..." : "Email me a sign-in link"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}

"use client";

/* eslint-disable @next/next/no-img-element -- photos stream from a private API route */
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { loadImage, renderJpeg, type Source } from "./photo-prep";

interface UploadFormProps {
  token: string;
  hasPhoto: boolean;
  wantedToBe: string;
  clue: string;
  open: boolean;
  deadlineLabel: string;
  meetingLabel: string;
  /** Who to ask for help, from the game config. */
  helpContact: string;
}

type Phase = "edit" | "sending" | "done";
const UNREADABLE = "We couldn't read that photo. Try a JPG, or take a screenshot of it and send that.";
const input =
  "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-[15px] outline-none focus:border-ink focus:ring-2 focus:ring-ink/15";

export default function UploadForm(props: UploadFormProps) {
  const [source, setSource] = useState<Source | null>(null);
  const [deg, setDeg] = useState(0);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [wanted, setWanted] = useState(props.wantedToBe);
  const [clue, setClue] = useState(props.clue);
  const [error, setError] = useState("");
  const [phase, setPhase] = useState<Phase>(props.hasPhoto ? "done" : "edit");
  const [hasPhoto, setHasPhoto] = useState(props.hasPhoto);
  const [version, setVersion] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch("/api/opened", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: props.token }),
    }).catch(() => undefined);
  }, [props.token]);

  useEffect(() => {
    if (!source) return;
    let cancelled = false;
    setPreparing(true);
    renderJpeg(source, deg)
      .then((b) => {
        if (cancelled) return;
        setBlob(b);
        setPreviewUrl((old) => {
          if (old) URL.revokeObjectURL(old);
          return URL.createObjectURL(b);
        });
      })
      .catch(() => !cancelled && setError(UNREADABLE))
      .finally(() => !cancelled && setPreparing(false));
    return () => {
      cancelled = true;
    };
  }, [source, deg]);

  async function onPick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    try {
      setDeg(0);
      setSource(await loadImage(file));
    } catch {
      setError(UNREADABLE);
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!blob && !hasPhoto) return setError("Choose a photo first.");
    setPhase("sending");
    setError("");
    const fd = new FormData();
    fd.set("token", props.token);
    fd.set("wantedToBe", wanted);
    fd.set("clue", clue);
    if (blob) fd.set("photo", blob, "photo.jpg");
    try {
      const res = await fetch("/api/submit", { method: "POST", body: fd });
      const json = (await res.json().catch(() => null)) as { success?: boolean; error?: string } | null;
      if (!res.ok || !json?.success) {
        setError(json?.error ?? "Something went wrong. Try again.");
        return setPhase("edit");
      }
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setHasPhoto(true);
      setSource(null);
      setBlob(null);
      setPreviewUrl(null);
      setVersion((v) => v + 1);
      setPhase("done");
    } catch {
      setError("Couldn't reach the server. Check your connection and try again.");
      setPhase("edit");
    }
  }

  const saved = hasPhoto ? `/api/photo?t=${props.token}&v=${version}` : null;

  if (!props.open) {
    return (
      <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-5 text-center">
        {saved && <img src={saved} alt="Your photo" className="mx-auto mb-4 max-h-64 rounded-lg" />}
        <p className="font-semibold">Uploads are closed.</p>
        <p className="mt-1 text-sm text-muted">
          {hasPhoto ? `See you ${props.meetingLabel}.` : `Ask ${props.helpContact} if you still want to play.`}
        </p>
      </div>
    );
  }

  if (phase === "done" && saved) {
    return (
      <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-5 text-center">
        <img src={saved} alt="Your photo" className="mx-auto max-h-72 rounded-lg" />
        <p className="mt-4 font-display text-lg font-bold">Got it. Your secret is safe.</p>
        <p className="mt-1 text-sm text-muted">See you {props.meetingLabel}. You can swap it until {props.deadlineLabel}.</p>
        <button
          type="button"
          onClick={() => setPhase("edit")}
          className="mt-4 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50"
        >
          Change my photo or answers
        </button>
      </div>
    );
  }

  const shown = previewUrl ?? saved;
  return (
    <form onSubmit={onSubmit} className="mt-7 rounded-2xl border border-slate-200 bg-white p-5">
      <input ref={fileRef} type="file" accept="image/*" onChange={onPick} className="sr-only" aria-label="Choose photo" />
      {shown ? (
        <div className="text-center">
          <img src={shown} alt="Your photo" className="mx-auto max-h-80 rounded-lg" />
          <div className="mt-3 flex justify-center gap-2">
            {previewUrl && (
              <button type="button" onClick={() => setDeg((d) => (d + 90) % 360)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-50">
                Rotate
              </button>
            )}
            <button type="button" onClick={() => fileRef.current?.click()} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-50">
              {previewUrl ? "Pick a different one" : "Swap photo"}
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="flex h-44 w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 text-muted hover:border-ink hover:text-ink"
        >
          <span className="text-3xl" aria-hidden="true">+</span>
          <span className="font-semibold">{preparing ? "Getting your photo ready..." : "Choose photo or take one"}</span>
        </button>
      )}

      <label className="mt-5 block text-sm font-medium">
        At that age I wanted to be <span className="font-normal text-muted">(optional)</span>
        <input value={wanted} onChange={(e) => setWanted(e.target.value)} maxLength={120} placeholder="an astronaut" className={input} />
      </label>
      <label className="mt-4 block text-sm font-medium">
        One clue for the group <span className="font-normal text-muted">(optional)</span>
        <input value={clue} onChange={(e) => setClue(e.target.value)} maxLength={120} placeholder="grew up on a dairy farm" className={input} />
      </label>

      {error && (
        <p role="alert" className="mt-4 text-sm font-medium text-red-700">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={phase === "sending" || preparing}
        className="mt-5 w-full rounded-lg bg-ink py-3 text-[15px] font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
      >
        {phase === "sending" ? "Sending..." : hasPhoto && !blob ? "Save changes" : "Send my photo"}
      </button>
      <p className="mt-3 text-center text-xs text-muted">Due {props.deadlineLabel}. You can swap it until then.</p>
    </form>
  );
}

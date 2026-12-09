"use client";

import { useEffect, useState } from "react";
import type { Slide } from "@/lib/game/admin-view";
import { btn } from "./admin-api";
import { renderJpeg } from "./photo-prep";

interface ExportPdfProps {
  slides: Slide[];
  groupName: string;
  meetingLabel: string;
  shuffled: boolean;
}

interface Saved {
  url: string;
  pages: number;
  mb: string;
}

const FILE_NAME = "throwback-guess-who.pdf";

/** Fetch a photo through the admin session and bake in its rotation. */
async function loadJpeg(slide: Slide): Promise<Uint8Array> {
  const res = await fetch(`/api/photo?id=${slide.id}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`Couldn't load photo ${slide.n} (${res.status}). Sign in again and retry.`);
  const bitmap = await createImageBitmap(await res.blob());
  return new Uint8Array(await (await renderJpeg(bitmap, slide.deg)).arrayBuffer());
}

export default function ExportPdf({ slides, groupName, meetingLabel, shuffled }: ExportPdfProps) {
  const [progress, setProgress] = useState("");
  const [saved, setSaved] = useState<Saved | null>(null);
  const [error, setError] = useState("");

  useEffect(() => () => { if (saved) URL.revokeObjectURL(saved.url); }, [saved]);

  async function build() {
    if (slides.length === 0) return setError("No photos yet, so there's nothing to export.");
    setError("");
    setSaved(null);
    setProgress("Starting...");
    try {
      const { buildDeckPdf } = await import("@/lib/game/pdf-deck");
      const { bytes, pages } = await buildDeckPdf(slides, { groupName, meetingLabel }, loadJpeg, (done, total) =>
        setProgress(`Adding photos: ${done} of ${total}`),
      );
      const url = URL.createObjectURL(new Blob([bytes as unknown as BlobPart], { type: "application/pdf" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = FILE_NAME;
      a.click();
      setSaved({ url, pages, mb: (bytes.length / 1_048_576).toFixed(1) });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't build the PDF. Try again.");
    } finally {
      setProgress("");
    }
  }

  return (
    <section className="mt-6 rounded-xl bg-white p-4 ring-1 ring-slate-200">
      <div className="flex flex-wrap items-center gap-3">
        <button className={btn} disabled={!!progress} onClick={build}>
          {progress || "Download slideshow PDF"}
        </button>
        {saved && (
          <span className="text-sm text-emerald-700">
            Saved {FILE_NAME}: {saved.pages} pages, {saved.mb} MB.{" "}
            <a href={saved.url} target="_blank" rel="noopener" className="underline">
              Open it
            </a>
          </span>
        )}
      </div>
      {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
      <p className="mt-2 text-xs text-muted">
        Backup in case the room has no internet. Same slides as Present: each guess, a blank, then the reveal. Copy the file to a
        thumb drive and open it in full screen (Preview: View, then Slideshow. Acrobat: Cmd or Ctrl + L).
        {!shuffled && " Shuffle the order first so the numbers match the answer key."}
      </p>
    </section>
  );
}

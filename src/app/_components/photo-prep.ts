"use client";

/**
 * Browser-side photo prep. Re-drawing on a canvas and exporting JPEG strips
 * EXIF (including phone GPS), turns iPhone HEIC into JPEG where the browser
 * can decode it, and keeps the upload under Vercel's 4.5 MB request limit.
 */

const MAX_EDGE = 1600;
const TARGET_BYTES = 2_800_000;

export type Source = ImageBitmap | HTMLImageElement;

export async function loadImage(file: File): Promise<Source> {
  try {
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

function size(src: Source): { w: number; h: number } {
  return src instanceof HTMLImageElement ? { w: src.naturalWidth, h: src.naturalHeight } : { w: src.width, h: src.height };
}

function toBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("encode failed"))), "image/jpeg", quality),
  );
}

export async function renderJpeg(src: Source, deg: number): Promise<Blob> {
  const { w, h } = size(src);
  const scale = Math.min(1, MAX_EDGE / Math.max(w, h));
  const dw = Math.round(w * scale);
  const dh = Math.round(h * scale);
  const sideways = deg % 180 !== 0;
  const canvas = document.createElement("canvas");
  canvas.width = sideways ? dh : dw;
  canvas.height = sideways ? dw : dh;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((deg * Math.PI) / 180);
  ctx.drawImage(src, -dw / 2, -dh / 2, dw, dh);
  const first = await toBlob(canvas, 0.86);
  return first.size <= TARGET_BYTES ? first : toBlob(canvas, 0.7);
}

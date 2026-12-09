import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFImage, type PDFPage, type RGB } from "pdf-lib";
import type { Slide } from "./admin-view.ts";
import { toWinAnsi, wrapText } from "./pdf-text.ts";

/**
 * Offline copy of the slideshow, built entirely in the admin's browser so it
 * can run from a thumb drive with no internet. Photo loading is passed in,
 * so the same builder runs in Node for tests. 16:9 pages, one person at a
 * time: their guess page, a blank page (so a stray click doesn't give the
 * answer away), then their reveal. Photos fill the page height, with the
 * words in a column on the left. Each photo is embedded once and reused.
 */

const W = 960;
const H = 540;
const M = 12; // page edge around photos
const TEXT_X = 32;
const TEXT_W = 200;
const PHOTO_LEFT = TEXT_X + TEXT_W + 16; // photos never reach into the text column
const hex = (h: number): RGB => rgb(((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255);
const NAVY = hex(0x0b1220);
const GOLD = hex(0xc8a96b);
const WHITE = hex(0xffffff);
const LIGHT = hex(0xcbd5e1);
const MUTED = hex(0x64748b);

export interface DeckMeta {
  groupName: string;
  meetingLabel: string;
}

export interface DeckResult {
  bytes: Uint8Array;
  pages: number;
}

interface Fonts {
  regular: PDFFont;
  bold: PDFFont;
}

function page(doc: PDFDocument): PDFPage {
  const p = doc.addPage([W, H]);
  p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: NAVY });
  return p;
}

function centered(p: PDFPage, text: string, y: number, size: number, font: PDFFont, color: RGB): void {
  const t = toWinAnsi(text);
  p.drawText(t, { x: (W - font.widthOfTextAtSize(t, size)) / 2, y, size, font, color });
}

function centeredLines(p: PDFPage, text: string, y: number, size: number, font: PDFFont, color: RGB, maxLines: number): void {
  const lines = wrapText(toWinAnsi(text), (s) => font.widthOfTextAtSize(s, size), W * 0.84, maxLines);
  lines.forEach((line, i) => centered(p, line, y - i * size * 1.3, size, font, color));
}

/** Left-column text, wrapped to the column. Returns the y below the last line. */
function leftLines(p: PDFPage, text: string, top: number, size: number, font: PDFFont, color: RGB, maxLines: number): number {
  const lines = wrapText(toWinAnsi(text), (s) => font.widthOfTextAtSize(s, size), TEXT_W, maxLines);
  lines.forEach((line, i) => p.drawText(line, { x: TEXT_X, y: top - i * size * 1.25, size, font, color }));
  return top - lines.length * size * 1.25;
}

function footer(p: PDFPage, fonts: Fonts, text: string): void {
  p.drawText(toWinAnsi(text), { x: TEXT_X, y: 16, size: 10, font: fonts.regular, color: MUTED });
}

/** As big as the page allows: full height, centered unless that would cover the text column. */
function photo(p: PDFPage, img: PDFImage): void {
  const scale = Math.min((H - 2 * M) / img.height, (W - M - PHOTO_LEFT) / img.width);
  const w = img.width * scale;
  const h = img.height * scale;
  const mid = (W - w) / 2;
  const x = mid >= PHOTO_LEFT ? mid : PHOTO_LEFT + (W - M - PHOTO_LEFT - w) / 2;
  p.drawImage(img, { x, y: (H - h) / 2, width: w, height: h });
}

function titlePage(doc: PDFDocument, fonts: Fonts, kicker: string, title: string, sub: string): void {
  const p = page(doc);
  centered(p, kicker.toUpperCase(), 330, 14, fonts.bold, GOLD);
  centered(p, title, 258, 64, fonts.bold, WHITE);
  centeredLines(p, sub, 205, 20, fonts.regular, LIGHT, 2);
}

function guessPage(doc: PDFDocument, fonts: Fonts, s: Slide, img: PDFImage, total: number): void {
  const p = page(doc);
  photo(p, img);
  p.drawText("Number", { x: TEXT_X, y: H - 72, size: 24, font: fonts.bold, color: GOLD });
  p.drawText(String(s.n), { x: TEXT_X - 4, y: H - 170, size: 96, font: fonts.bold, color: GOLD });
  if (s.clue) {
    p.drawText("Clue", { x: TEXT_X, y: H - 222, size: 16, font: fonts.bold, color: MUTED });
    leftLines(p, s.clue, H - 252, 22, fonts.regular, WHITE, 9);
  }
  footer(p, fonts, `${s.n} of ${total}`);
}

function revealPage(doc: PDFDocument, fonts: Fonts, s: Slide, img: PDFImage, total: number): void {
  const p = page(doc);
  photo(p, img);
  p.drawText(`Number ${s.n}`, { x: TEXT_X, y: H - 72, size: 24, font: fonts.bold, color: GOLD });
  let y = leftLines(p, s.name, H - 122, 34, fonts.bold, WHITE, 3);
  const now = [s.role, s.company].filter(Boolean).join(", ");
  if (s.wantedToBe) y = leftLines(p, `Wanted to be ${s.wantedToBe}`, y - 14, 19, fonts.regular, GOLD, 4);
  if (now) leftLines(p, s.wantedToBe ? `Now: ${now}` : now, y - 12, 16, fonts.regular, LIGHT, 7);
  footer(p, fonts, `${s.n} of ${total}`);
}

export type LoadJpeg = (slide: Slide) => Promise<Uint8Array>;

export async function buildDeckPdf(
  slides: Slide[],
  meta: DeckMeta,
  loadJpeg: LoadJpeg,
  onProgress: (done: number, total: number) => void = () => undefined,
): Promise<DeckResult> {
  const doc = await PDFDocument.create();
  doc.setTitle(`${meta.groupName} throwback`);
  const fonts: Fonts = {
    regular: await doc.embedFont(StandardFonts.Helvetica),
    bold: await doc.embedFont(StandardFonts.HelveticaBold),
  };
  const images = new Map<string, PDFImage>();
  for (const [i, s] of slides.entries()) {
    images.set(s.id, await doc.embedJpg(await loadJpeg(s)));
    onProgress(i + 1, slides.length);
  }
  const total = slides.length;
  const kicker = `${meta.groupName} · ${meta.meetingLabel}`;
  titlePage(doc, fonts, kicker, "Guess who?", `${total} kids. Call out who you think each one is.`);
  for (const s of slides) {
    const img = images.get(s.id) as PDFImage;
    guessPage(doc, fonts, s, img, total);
    page(doc); // blank on purpose: a double click lands here, not on the answer
    revealPage(doc, fonts, s, img, total);
  }
  titlePage(doc, fonts, kicker, "Thanks for playing", meta.groupName);
  return { bytes: await doc.save(), pages: doc.getPageCount() };
}

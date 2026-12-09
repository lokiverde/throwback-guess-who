// Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PDFDocument } from "pdf-lib";
import type { Slide } from "./admin-view.ts";
import { buildDeckPdf } from "./pdf-deck.ts";

const jpeg = new Uint8Array(readFileSync(new URL("./__fixtures__/tiny.jpg", import.meta.url)));
const slide = (n: number, extra: Partial<Slide> = {}): Slide => ({
  n, id: `id${n}`, name: `Member ${n}`, role: "Estate Planning", company: "Co", wantedToBe: "", clue: "", deg: 0, ...extra,
});

test("deck has a title, then guess, blank and reveal for each person, then an end card", async () => {
  const slides = [slide(1, { clue: "Grew up in Zúñiga’s town 🚀" }), slide(2, { wantedToBe: "an astronaut" }), slide(3)];
  const seen: number[] = [];
  const { bytes, pages } = await buildDeckPdf(slides, { groupName: "Downtown Networking Group", meetingLabel: "Wednesday, January 13" }, async () => jpeg, (d) => seen.push(d));
  assert.equal(pages, 3 * slides.length + 2);
  assert.deepEqual(seen, [1, 2, 3]);
  const doc = await PDFDocument.load(bytes);
  assert.equal(doc.getPageCount(), 11);
  assert.deepEqual(doc.getPage(0).getSize(), { width: 960, height: 540 });
  assert.equal(doc.getTitle(), "Downtown Networking Group throwback");
});

test("each photo is fetched once even though it shows on its guess and reveal pages", async () => {
  let calls = 0;
  await buildDeckPdf([slide(1), slide(2)], { groupName: "G", meetingLabel: "M" }, async () => { calls++; return jpeg; });
  assert.equal(calls, 2);
});

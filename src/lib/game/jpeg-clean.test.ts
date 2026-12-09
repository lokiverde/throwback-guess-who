import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { stripJpegMetadata } from "./jpeg-clean.ts";

const tiny = new Uint8Array(await readFile(join(import.meta.dirname, "__fixtures__", "tiny.jpg")));

function segment(marker: number, payload: number[]): number[] {
  const len = payload.length + 2;
  return [0xff, marker, len >> 8, len & 0xff, ...payload];
}

const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));

function withSegments(...segs: number[][]): Uint8Array {
  return new Uint8Array([...tiny.subarray(0, 2), ...segs.flat(), ...tiny.subarray(2)]);
}

test("drops EXIF, XMP and comments and leaves the rest byte for byte", () => {
  const dirty = withSegments(
    segment(0xe1, [...ascii("Exif"), 0, 0, ...ascii("GPS 33.8N 118.3W")]),
    segment(0xe1, ascii("http://ns.adobe.com/xap/1.0/ <x:xmpmeta/>")),
    segment(0xfe, ascii("taken at home")),
  );
  const clean = stripJpegMetadata(dirty);
  assert.ok(clean);
  assert.deepEqual([...clean], [...tiny]);
  assert.equal(Buffer.from(clean).includes("GPS"), false);
});

test("keeps the color profile", () => {
  const icc = segment(0xe2, [...ascii("ICC_PROFILE"), 0, 1, 1, 9, 9]);
  const clean = stripJpegMetadata(withSegments(icc));
  assert.ok(clean);
  assert.equal(clean.length, tiny.length + icc.length);
});

test("a clean photo comes back unchanged", () => {
  assert.deepEqual([...(stripJpegMetadata(tiny) ?? [])], [...tiny]);
});

test("refuses what it can't walk", () => {
  assert.equal(stripJpegMetadata(new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0xff, 0xff])), null);
  assert.equal(stripJpegMetadata(new Uint8Array([0x89, 0x50, 0x4e, 0x47])), null);
});

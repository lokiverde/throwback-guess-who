// Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { toWinAnsi, wrapText } from "./pdf-text.ts";
import { invitesLiveFrom, isHeld } from "./rules.ts";

test("pdf text keeps Latin accents and swaps characters the PDF font can't draw", () => {
  assert.equal(toWinAnsi("Zúñiga “Ed” – O’Neil"), 'Zúñiga "Ed" - O\'Neil');
  assert.equal(toWinAnsi("rocket 🚀 pilot"), "rocket  pilot");
  assert.equal(toWinAnsi("line\nbreak"), "line break");
});

test("wrap splits on words to fit the width, at most the given lines", () => {
  const width = (s: string) => s.length; // 1 unit per character
  assert.deepEqual(wrapText("one two three four", width, 9, 3), ["one two", "three", "four"]);
  assert.deepEqual(wrapText("one two three four", width, 9, 2), ["one two", "three..."]);
  assert.deepEqual(wrapText("", width, 9, 2), []);
});

test("invites and reminders are held until GAME_INVITES_LIVE is on", () => {
  assert.equal(isHeld("invite", false), true);
  assert.equal(isHeld("remind", false), true);
  assert.equal(isHeld("invite", true), false);
  assert.equal(isHeld("remind", true), false);
  assert.equal(isHeld("test", false), false);
  assert.equal(isHeld("preview", false), false);
});

test("only the exact value 1 turns invites on", () => {
  assert.equal(invitesLiveFrom("1"), true);
  for (const v of [undefined, "", "0", "true", "yes", " 1"]) assert.equal(invitesLiveFrom(v), false);
});

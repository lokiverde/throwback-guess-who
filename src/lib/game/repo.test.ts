// Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { makeRepo } from "./repo.ts";
import { localStore } from "./store.ts";

const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);

test("close-out locks uploads and deletes every photo, strays included, but keeps names and answers", async () => {
  const dir = await mkdtemp(join(tmpdir(), "game-closeout-"));
  try {
    const store = localStore(dir);
    const repo = makeRepo(store, "ev1");
    await repo.saveRoster([{ id: "a1", token: "t1", name: "Pat Example", email: "pat@example.com", company: "", profession: "", focus: "" }]);
    const path = await repo.putPhoto("a1", jpeg);
    await repo.saveEntry("a1", { photo: { path, uploadedAt: "2026-12-01T00:00:00Z" }, wantedToBe: "a pilot", clue: "tall" });
    await repo.saveStaff("a1", { invitedAt: "2026-11-20T00:00:00Z", rotation: { path, deg: 90 } });
    // An old member id from a re-import, and a stray file a failed replace left behind.
    await repo.saveEntry("old9", { photo: { path: "photos/old9-x.jpg", uploadedAt: "2026-11-01T00:00:00Z" }, wantedToBe: "", clue: "" });
    await store.putBytes("ev1/photos/old9-x.jpg", jpeg, "image/jpeg");
    await store.putBytes("ev1/photos/stray-y.jpg", jpeg, "image/jpeg");
    await repo.saveGame({ locked: false, order: ["a1"] });

    const result = await repo.closeOut("2026-12-09T21:00:00Z");

    assert.deepEqual(result, { deleted: 3, left: 0 });
    assert.deepEqual(await store.list("ev1/photos"), []);
    const game = await repo.game();
    assert.equal(game.locked, true);
    assert.equal(game.closedAt, "2026-12-09T21:00:00Z");
    assert.deepEqual(game.order, []);
    const entry = await repo.entry("a1");
    assert.equal(entry.photo, undefined);
    assert.equal(entry.wantedToBe, "a pilot");
    assert.equal(entry.clue, "tall");
    assert.equal((await repo.entry("old9")).photo, undefined);
    const staff = await repo.staff("a1");
    assert.equal(staff.rotation, undefined);
    assert.equal(staff.invitedAt, "2026-11-20T00:00:00Z");
    assert.equal((await repo.roster()).length, 1);
    assert.deepEqual(await repo.closeOut("2026-12-09T22:00:00Z"), { deleted: 0, left: 0 });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

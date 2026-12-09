// Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { bunnyStore, localStore } from "./store.ts";

test("local store reads back json and bytes, lists files, and removes", async () => {
  const dir = mkdtempSync(join(tmpdir(), "game-store-"));
  try {
    const store = localStore(dir);
    assert.equal(await store.getJson("ev/roster.json"), null);
    await store.putJson("ev/roster.json", [{ a: 1 }]);
    assert.deepEqual(await store.getJson("ev/roster.json"), [{ a: 1 }]);
    await store.putBytes("ev/photos/p1.jpg", new Uint8Array([1, 2, 3]), "image/jpeg");
    assert.deepEqual([...((await store.getBytes("ev/photos/p1.jpg")) ?? [])], [1, 2, 3]);
    assert.deepEqual(await store.list("ev/photos"), ["p1.jpg"]);
    assert.deepEqual(await store.list("ev/missing"), []);
    await store.remove("ev/photos/p1.jpg");
    assert.equal(await store.getBytes("ev/photos/p1.jpg"), null);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("paths that try to escape the folder are refused", async () => {
  const store = localStore(tmpdir());
  await assert.rejects(() => store.getJson("../etc/passwd"));
  await assert.rejects(() => store.putJson("a/../../b.json", {}));
  await assert.rejects(() => store.getJson("/abs.json"));
});

test("bunny store sends the access key and maps 404 to null", async () => {
  const calls: { url: string; method: string; key: string | null }[] = [];
  const fake = (async (url: string, init: RequestInit = {}) => {
    const headers = new Headers(init.headers);
    calls.push({ url, method: init.method ?? "GET", key: headers.get("AccessKey") });
    if (url.endsWith("/missing.json")) return new Response("", { status: 404 });
    if (url.endsWith("/dir/")) {
      return Response.json([
        { ObjectName: "a.json", IsDirectory: false },
        { ObjectName: "sub", IsDirectory: true },
      ]);
    }
    if ((init.method ?? "GET") === "PUT") return new Response("", { status: 201 });
    return Response.json({ ok: true });
  }) as typeof fetch;
  const store = bunnyStore("https://la.storage.bunnycdn.com/zone", "secret-key", fake);
  assert.equal(await store.getJson("ev/missing.json"), null);
  assert.deepEqual(await store.getJson("ev/x.json"), { ok: true });
  await store.putJson("ev/x.json", { a: 1 });
  assert.deepEqual(await store.list("ev/dir"), ["a.json"]);
  assert.ok(calls.every((c) => c.key === "secret-key"));
  assert.equal(calls[2].url, "https://la.storage.bunnycdn.com/zone/ev/x.json");
  assert.equal(calls[2].method, "PUT");
});

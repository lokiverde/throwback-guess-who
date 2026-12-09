// Run: npm test
import { mock, test } from "node:test";
import assert from "node:assert/strict";
import { sendBatch } from "./mailer.ts";
import type { Repo, Row } from "./repo.ts";

const row = (id: string, name: string, email: string): Row => ({
  member: { id, name, email, token: `tok-${id}` } as Row["member"],
  entry: { wantedToBe: "", clue: "" },
  staff: {},
});

test("an invite batch copies no one and reports who it went to", async () => {
  const saved: string[] = [];
  const repo = { saveStaff: async (id: string) => { saved.push(id); } } as unknown as Repo;
  const logs: string[] = [];
  const info = mock.method(console, "info", (msg: string) => { logs.push(msg); });
  try {
    const result = await sendBatch("invite", [row("1", "Ann Lee", "ann@example.com"), row("2", "Bo Diaz", "bo@example.com")], repo, "https://game.example.com");
    assert.equal(result.sent, 2);
    assert.deepEqual(result.names, ["Ann Lee", "Bo Diaz"]);
    assert.deepEqual(saved, ["1", "2"]);
    assert.equal(logs.length, 2);
    for (const line of logs) assert.match(line, /cc=none/);
  } finally {
    info.mock.restore();
  }
});

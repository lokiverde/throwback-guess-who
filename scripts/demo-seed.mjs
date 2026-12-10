// Seeds a sample game into the local dev server so you can click through
// everything: admin, member upload, slideshow, close-out. Run it while
// `npm run dev` is up: `npm run demo`. Safe to re-run; it starts over.
//
// Optional: DEMO_NAME="Your Name" DEMO_NOW="What you do" npm run demo
// puts your own name on the one member without a photo.

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { ADMIN_COOKIE, GAME } from "../src/lib/game/config.ts";
import { adminLinkFor, sessionFor, sign } from "../src/lib/game/session.ts";

const root = join(import.meta.dirname, "..");
const base = (process.env.DEMO_URL ?? "http://localhost:3217").replace(/\/+$/, "");
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(base)) {
  throw new Error("The demo only seeds a local dev server (http://localhost:<port>).");
}

function envFile(text) {
  const out = {};
  for (const line of text.split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^"(.*)"$/, "$1");
  }
  return out;
}

const env = { ...envFile(await readFile(join(root, ".env.local"), "utf8").catch(() => "")), ...process.env };
const secret = env.GAME_SESSION_SECRET ?? "";
const admin = (env.GAME_ADMIN_EMAILS ?? "").split(",")[0]?.trim().toLowerCase();
if (!secret || !admin) throw new Error("Set GAME_SESSION_SECRET and GAME_ADMIN_EMAILS in .env.local first.");

const members = JSON.parse(await readFile(join(root, "demo", "members.json"), "utf8"));
const last = members.at(-1);
if (process.env.DEMO_NAME) last.name = process.env.DEMO_NAME;
if (process.env.DEMO_NOW) last.profession = process.env.DEMO_NOW;
if (process.env.DEMO_COMPANY) last.company = process.env.DEMO_COMPANY;

const slug = (name) => name.toLowerCase().replace(/[^a-z]+/g, ".").replace(/^\.|\.$/g, "");
const emailOf = (m) => `${slug(m.name)}@example.com`;

// Reopen the game: a close-out locks it for good, and the demo should start fresh.
const dir = join(root, ".game-data", GAME.eventId);
await mkdir(dir, { recursive: true });
await writeFile(join(dir, "game.json"), JSON.stringify({ locked: false, order: [] }));

const cookie = `${ADMIN_COOKIE}=${sign(sessionFor(admin, Date.now()), secret)}`;
const adminHeaders = { cookie, origin: base, "content-type": "application/json" };

const csv = ["Name,Email,Company,Profession", ...members.map((m) => [m.name, emailOf(m), m.company, m.profession].map((v) => `"${v}"`).join(","))].join("\n");
const imported = await fetch(`${base}/api/admin/roster`, { method: "POST", headers: adminHeaders, body: JSON.stringify({ csv }) });
if (!imported.ok) throw new Error(`Roster import failed (${imported.status}): ${await imported.text()}. Is \`npm run dev\` running at ${base}?`);

const roster = JSON.parse(await readFile(join(dir, "roster.json"), "utf8"));
const byEmail = new Map(roster.map((r) => [r.email, r]));

for (const m of members) {
  const row = byEmail.get(emailOf(m));
  if (!row || !m.photo) continue;
  const form = new FormData();
  form.set("token", row.token);
  form.set("photo", new Blob([await readFile(join(root, "demo", m.photo))], { type: "image/jpeg" }), m.photo);
  form.set("wantedToBe", m.wantedToBe);
  form.set("clue", m.clue);
  const res = await fetch(`${base}/api/submit`, { method: "POST", body: form });
  if (!res.ok) throw new Error(`Upload for ${m.name} failed (${res.status}): ${await res.text()}`);
}

const newcomer = byEmail.get(emailOf(last));
const leader = sign(adminLinkFor(admin, Date.parse(GAME.adminLinkUntil)), secret);
console.log(`Demo game ready: ${members.filter((m) => m.photo).length} photos in, ${last.name} still to upload.\n`);
console.log(`Admin (signs you in):   ${base}/admin/k/${leader}`);
console.log(`${last.name}'s upload link: ${base}/u/${newcomer.token}`);

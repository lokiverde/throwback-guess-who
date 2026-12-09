// Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { addMember, mergeRoster, parseCsv, rowsFromDirectoryCsv, shortFocus } from "./roster.ts";

// Same header and quoting as a typical member directory export.
const CSV = [
  "﻿Section,Name,Codes,Company,Profession,Professional Focus,Phone,Email,Street Address",
  'Member,Jordan Sample,,Sample Lending,Financial Service,Mortgage / Real Estate Financing,555-0101,jordan@example.com,',
  'Member,Riley Placeholder,,"Placeholder Law Office, A Professional Corporation",Attorney,Business - Transactional; Real Estate - Transactional,555-0102,RILEY@example.net,"100 Main St. Suite 220"',
  'Member,Casey Example,,Example Injury Law,Attorney,"""Remarkably personal"" lawyer",555-0103,casey@example.org,',
  "Member,No Email Person,,Co,Attorney,Focus,,,",
  "Member,Jordan Again,,Dup,Dup,Dup,,jordan@example.com,",
].join("\r\n");

test("csv parser handles quoted commas, escaped quotes, CRLF, and a BOM", () => {
  const rows = parseCsv(CSV);
  assert.equal(rows[0][0], "Section");
  assert.equal(rows[2][3], "Placeholder Law Office, A Professional Corporation");
  assert.equal(rows[3][5], '"Remarkably personal" lawyer');
  assert.equal(rows.length, 6);
});

test("directory export maps to roster rows, skipping no-email and duplicate rows", () => {
  const { rows, skipped } = rowsFromDirectoryCsv(CSV);
  assert.equal(rows.length, 3);
  assert.deepEqual(rows[1], {
    name: "Riley Placeholder",
    email: "riley@example.net",
    company: "Placeholder Law Office, A Professional Corporation",
    profession: "Attorney",
    focus: "Business - Transactional; Real Estate - Transactional",
  });
  assert.deepEqual(skipped, ["No Email Person", "Jordan Again"]);
});

test("a csv without Name and Email columns is refused", () => {
  assert.throws(() => rowsFromDirectoryCsv("Foo,Bar\n1,2"), /Name and Email/);
});

test("re-importing keeps each member's id and link, adds new people, drops removed ones", () => {
  let n = 0;
  const mint = { id: () => `id${++n}`, token: () => `tok${n}` };
  const first = mergeRoster([], rowsFromDirectoryCsv(CSV).rows, mint);
  assert.equal(first.length, 3);
  const jordan = first[0];
  const second = mergeRoster(
    first,
    [
      { name: "Jordan Sample", email: "JORDAN@example.com", company: "New Co", profession: "x", focus: "y" },
      { name: "New Person", email: "new@example.com", company: "", profession: "", focus: "" },
    ],
    mint,
  );
  assert.equal(second.length, 2);
  assert.equal(second[0].id, jordan.id);
  assert.equal(second[0].token, jordan.token);
  assert.equal(second[0].company, "New Co");
  assert.notEqual(second[1].id, jordan.id);
});

test("adding one member leaves everyone else's link alone", () => {
  let n = 0;
  const mint = { id: () => `id${++n}`, token: () => `tok${n}` };
  const first = mergeRoster([], rowsFromDirectoryCsv(CSV).rows, mint);
  const row = { name: " Late Person ", email: "Late@Example.com", company: "Co", profession: "CPA", focus: "Tax" };
  const { roster, member, added } = addMember(first, row, mint);
  assert.equal(added, true);
  assert.equal(roster.length, first.length + 1);
  assert.deepEqual(roster.slice(0, first.length), first);
  assert.equal(member.name, "Late Person");
  assert.equal(member.email, "late@example.com");
  assert.ok(first.every((m) => m.token !== member.token));

  const again = addMember(roster, { ...row, email: "LATE@example.com", company: "Other" }, mint);
  assert.equal(again.added, false);
  assert.equal(again.member.token, member.token);
  assert.deepEqual(again.roster, roster);

  assert.throws(() => addMember(first, { ...row, email: "not-an-email" }, mint), /email/);
  assert.throws(() => addMember(first, { ...row, name: "  " }, mint), /name/);
});

test("short focus keeps the first item only", () => {
  assert.equal(shortFocus("Audit; Mergers & Acquisitions"), "Audit");
  assert.equal(shortFocus(""), "");
  assert.equal(shortFocus("Other"), "");
  assert.equal(shortFocus("Other; Family Law"), "Family Law");
});

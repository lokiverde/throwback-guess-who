// Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { inviteEmail, inviteSummaryEmail, leaderLinkEmail, reminderEmail } from "./email.ts";

const LINK = "https://game.example.com/u/AbCdEfGhIjKlMnOpQrStUv";
const visible = (html: string, link: string) => html.includes(`>${link}</a>`);

test("member emails show the personal link as text under the button, not only behind it", () => {
  assert.ok(visible(inviteEmail("a@example.com", "Ann Lee", LINK).html, LINK));
  assert.ok(visible(reminderEmail("a@example.com", "Ann Lee", LINK).html, LINK));
  assert.ok(inviteEmail("a@example.com", "Ann Lee", LINK).text.includes(LINK));
});

test("a leader's login link email shows the link as text too", () => {
  const admin = "https://game.example.com/admin/k/abc.def";
  assert.ok(visible(leaderLinkEmail("m@example.com", "Morgan Leader", admin).html, admin));
});

test("a member invite goes to that member only, with no leaders copied", () => {
  assert.equal(inviteEmail("a@example.com", "Ann Lee", LINK).cc, undefined);
});

const SUMMARY = { sent: ["Ann Lee", "Bo Diaz"], failed: [], adminUrl: "https://game.example.com/admin", autoRemind: true };

test("the leaders' summary goes to the summary list with the copy list copied, and lists everyone invited", () => {
  process.env.GAME_SUMMARY_TO = "lead1@example.com, Lead2@example.com";
  process.env.GAME_SUMMARY_CC = "host@example.com";
  const e = inviteSummaryEmail(SUMMARY);
  assert.deepEqual(e.to, ["lead1@example.com", "lead2@example.com"]);
  assert.deepEqual(e.cc, ["host@example.com"]);
  assert.match(e.subject, /2 members/);
  for (const name of SUMMARY.sent) {
    assert.ok(e.text.includes(name));
    assert.ok(e.html.includes(name));
  }
  assert.match(e.text, /resent from the admin page/);
  assert.ok(visible(e.html, SUMMARY.adminUrl));
  assert.doesNotMatch(e.text, /didn't go through/);
});

test("the summary names anyone whose invite failed", () => {
  const e = inviteSummaryEmail({ ...SUMMARY, failed: ["Cy Park"] });
  assert.match(e.text, /didn't go through[^\n]*Cy Park/);
});

test("the summary mentions the automatic reminder only while it is on", () => {
  assert.match(inviteSummaryEmail(SUMMARY).text, /reminder/);
  assert.doesNotMatch(inviteSummaryEmail({ ...SUMMARY, autoRemind: false }).text, /reminder/);
});

test("summary names are escaped in the HTML", () => {
  const e = inviteSummaryEmail({ ...SUMMARY, sent: ["<b>Al</b>"] });
  assert.ok(!e.html.includes("<b>Al</b>"));
});

test("a leader's own-email invite carries the member's link and no signature, and the mail link encodes it", async () => {
  const { personalInvite, mailtoHref } = await import("./invite-text.ts");
  const { subject, body } = personalInvite("Ann Lee", LINK);
  assert.match(body, /^Hi Ann,/);
  assert.ok(body.includes(`Your link: ${LINK}`));
  assert.ok(!body.trim().endsWith("Alex"));
  const href = mailtoHref("ann@example.com", subject, body);
  assert.ok(href.startsWith("mailto:ann@example.com?subject="));
  assert.ok(!href.includes(" "));
  assert.equal(decodeURIComponent(href.split("&body=")[1] ?? ""), body);
});


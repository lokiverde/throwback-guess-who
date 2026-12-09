import { GAME } from "./config.ts";
import { first, INVITE_SUBJECT, inviteParts } from "./invite-text.ts";
import { gameEnv } from "./server.ts";

export function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

/**
 * Emails for the kid photo game. Invites and reminders go only to roster
 * members, each to that member alone, when a signed-in admin clicks send,
 * plus the one automatic reminder (cron, same no-photo list, admins can
 * switch it off). The leaders get one summary after an invite batch.
 * Sign-in links go only to allowlisted admin addresses. No address typed by
 * a visitor ever gets mail.
 */

export interface Email {
  to: string | readonly string[];
  cc?: string[];
  subject: string;
  html: string;
  text: string;
}

function button(href: string, label: string): string {
  return `<a href="${escapeHtml(href)}" style="display:inline-block;background:#0F172A;color:#ffffff;text-decoration:none;font-weight:bold;padding:13px 24px;border-radius:8px">${escapeHtml(label)}</a>`;
}

/**
 * The button plus the same link written out underneath, so it still works
 * when a mail app hides buttons or the reader wants to copy it.
 */
function cta(href: string, label: string): string {
  const url = escapeHtml(href);
  return `${button(href, label)}<p style="margin:12px 0 0;font-size:13px;line-height:1.5;color:#475569">Or open your link: <a href="${url}" style="color:#0F172A;word-break:break-all">${url}</a></p>`;
}

function wrap(paragraphs: string[], action: string): string {
  const body = paragraphs.map((p) => `<p style="margin:0 0 16px;line-height:1.6">${p}</p>`);
  return `<div style="font-family:Arial,Helvetica,sans-serif;color:#0F172A;font-size:15px;max-width:540px;margin:0 auto">${body[0]}${body[1] ?? ""}<div style="margin:22px 0">${action}</div>${body.slice(2).join("")}</div>`;
}

export interface InviteOptions {
  test?: boolean;
}

/** One member's invite, to that member only. */
export function inviteEmail(to: string, name: string, link: string, opts: InviteOptions = {}): Email {
  const { hi, paragraphs: [p1, p2, p3] } = inviteParts(name);
  return {
    to,
    subject: `${opts.test ? "[TEST] " : ""}${INVITE_SUBJECT}`,
    html: wrap([escapeHtml(hi), escapeHtml(p1), escapeHtml(p2), escapeHtml(p3), GAME.signer], cta(link, "Send my photo")),
    text: [hi, p1, `Send my photo: ${link}`, p2, p3, GAME.signer].join("\n\n"),
  };
}

/**
 * Review copy for the other group leaders before the real invites go out.
 * The button is the leader's own real link so they can try the upload page.
 */
export function leaderPreviewEmail(to: string, name: string, link: string, adminLink: string): Email {
  const hi = `Hi ${first(name)},`;
  const p1 = `Before this goes to the whole group, here's the invite each member will get for the ${GAME.meetingDay} guess who game. Instead of a copy of every invite, you'll get one email listing everyone it went to. Read it over and reply with anything you'd change.`;
  const p2 = "The button below is your own real link, so you can try the upload page yourself.";
  const p3 = `Below is your own login link for the admin page. Click it and you're in, no password, on any device until ${GAME.adminLinkLabel}. That page shows who has sent a photo, sends reminders, and runs the slideshow at the meeting. It can also download the whole slideshow as a PDF in case the room has no internet.`;
  const invite = inviteParts(name);
  const box = `<div style="border:1px solid #e2e8f0;border-radius:10px;padding:18px 20px;margin:8px 0 18px;background:#f8fafc">
    <p style="margin:0 0 6px;font-size:12px;color:#475569">Subject: ${escapeHtml(INVITE_SUBJECT)}</p>
    ${[invite.hi, ...invite.paragraphs, GAME.signer].map((t) => `<p style="margin:0 0 12px;line-height:1.6">${escapeHtml(t)}</p>`).join("")}
  </div>`;
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;color:#0F172A;font-size:15px;max-width:560px;margin:0 auto">
    ${[hi, p1, p2].map((t) => `<p style="margin:0 0 16px;line-height:1.6">${escapeHtml(t)}</p>`).join("")}
    <div style="margin:22px 0">${cta(link, "Send my photo")}</div>
    <p style="margin:0 0 16px;line-height:1.6">${escapeHtml(p3)}</p>
    <div style="margin:0 0 22px">${cta(adminLink, "Open the admin page")}</div>
    <p style="margin:0 0 6px;line-height:1.6">Here's the invite as members will see it:</p>
    ${box}
    <p style="margin:0;line-height:1.6">${escapeHtml(GAME.signer)}</p>
  </div>`;
  const text = [
    hi, p1, p2, `Your link: ${link}`, p3, `Your login link: ${adminLink}`,
    "Here's the invite as members will see it:",
    "----", `Subject: ${INVITE_SUBJECT}`, invite.hi, ...invite.paragraphs, GAME.signer, "----",
    GAME.signer,
  ].join("\n\n");
  return { to, subject: "Before it goes out: the kid photo invite", html, text };
}

export function reminderEmail(to: string, name: string, link: string): Email {
  const hi = `Hi ${first(name)},`;
  const p1 = `We still need your kid photo for the guess who game at our ${GAME.meetingDay} meeting. Photos are due ${GAME.deadlineLabel}.`;
  const p2 = "It takes about a minute from your phone. A picture of an old print is fine.";
  return {
    to,
    subject: `Reminder: your kid photo for ${GAME.meetingDay}`,
    html: wrap([escapeHtml(hi), escapeHtml(p1), escapeHtml(p2), GAME.signer], cta(link, "Send my photo")),
    text: [hi, p1, `Send my photo: ${link}`, p2, GAME.signer].join("\n\n"),
  };
}

/** A leader's own login link, sent from the admin page when asked. Admin addresses only. */
export function leaderLinkEmail(to: string, name: string, link: string): Email {
  const hi = `Hi ${first(name)},`;
  const p1 = "Here's your own login link for the kid photo game admin page. Click it and you're in. There's no password.";
  const p2 = `It works on your phone or computer until ${GAME.adminLinkLabel}, so it's worth bookmarking. Please don't forward it, since it opens the admin page.`;
  return {
    to,
    subject: "Your login link for the kid photo game",
    html: wrap([escapeHtml(hi), escapeHtml(p1), escapeHtml(p2), GAME.signer], cta(link, "Open the admin page")),
    text: [hi, p1, link, p2, GAME.signer].join("\n\n"),
  };
}

export interface InviteSummary {
  sent: readonly string[];
  failed: readonly string[];
  adminUrl: string;
  /** Mention the automatic reminder only while it is switched on. */
  autoRemind: boolean;
}

const members = (n: number) => `${n} member${n === 1 ? "" : "s"}`;

function summaryParts(s: InviteSummary) {
  const intro = s.sent.length
    ? `The kid photo invites for our ${GAME.meetingDay} meeting just went out. These ${members(s.sent.length)} each got their own link:`
    : `I tried to send the kid photo invites for our ${GAME.meetingDay} meeting, but none went through.`;
  const failed = s.failed.length ? `These didn't go through, so I'll get them resent: ${s.failed.join(", ")}.` : "";
  const help =
    "If anyone tells you they didn't get it, or has trouble with their link or the upload, let me know. Their link can be resent from the admin page.";
  const reminder = s.autoRemind
    ? ` Photos are due ${GAME.deadlineLabel}, and on ${GAME.autoRemindLabel}, the site sends one reminder to anyone who hasn't sent one yet.`
    : ` Photos are due ${GAME.deadlineLabel}.`;
  const track = `You can see who has sent a photo anytime on the admin page.${reminder}`;
  return { hi: "Hi all,", intro, failed, help, track };
}

/** One email to the leaders after an invite batch, instead of a copy of every invite. */
export function inviteSummaryEmail(s: InviteSummary): Email {
  const { hi, intro, failed, help, track } = summaryParts(s);
  const para = (t: string) => `<p style="margin:0 0 16px;line-height:1.6">${t}</p>`;
  const names = s.sent.length ? para(s.sent.map(escapeHtml).join("<br>")) : "";
  const blocks = [hi, intro].map((t) => para(escapeHtml(t))).join("") + names
    + [failed, help, track].filter(Boolean).map((t) => para(escapeHtml(t))).join("");
  return {
    to: gameEnv().summaryTo,
    cc: [...gameEnv().summaryCc],
    subject: s.sent.length ? `Kid photo invites are out: ${members(s.sent.length)}` : "Kid photo invites didn't go out",
    html: `<div style="font-family:Arial,Helvetica,sans-serif;color:#0F172A;font-size:15px;max-width:540px;margin:0 auto">${blocks}<div style="margin:22px 0">${cta(s.adminUrl, "Open the admin page")}</div>${para(GAME.signer)}</div>`,
    text: [hi, intro, s.sent.join("\n"), failed, help, track, `Open the admin page: ${s.adminUrl}`, GAME.signer].filter(Boolean).join("\n\n"),
  };
}

export function signInEmail(to: string, link: string): Email {
  const p1 = `Use this link to sign in to the ${GAME.groupName} kid photo game. It works once and expires in 15 minutes.`;
  const p2 = "If you didn't ask for this, ignore this email.";
  return {
    to,
    subject: "Your sign-in link for the kid photo game",
    html: wrap([escapeHtml(p1), escapeHtml(p2)], cta(link, "Sign in")),
    text: [p1, link, p2].join("\n\n"),
  };
}

export interface SendResult {
  ok: boolean;
  error?: string;
}

export async function sendEmail(email: Email): Promise<SendResult> {
  const env = gameEnv();
  if (env.emailDryRun) {
    console.info(`[game dry run] to=${[email.to].flat().join(",")} cc=${(email.cc ?? []).join(",") || "none"} subject="${email.subject}"\n${email.text}`);
    return { ok: true };
  }
  if (!env.resendKey) return { ok: false, error: "RESEND_API_KEY is not set" };
  if (!env.from) return { ok: false, error: "GAME_FROM is not set" };
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.resendKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: env.from,
        to: [email.to].flat(),
        ...(email.cc?.length ? { cc: email.cc } : {}),
        ...(env.replyTo ? { reply_to: env.replyTo } : {}),
        subject: email.subject,
        html: email.html,
        text: email.text,
      }),
    });
    if (!res.ok) {
      const detail = await res.text();
      console.error(`[game] Resend ${res.status} for ${email.to}: ${detail.slice(0, 300)}`);
      return { ok: false, error: `Resend ${res.status}` };
    }
    return { ok: true };
  } catch (err) {
    console.error("[game] Resend request failed", err);
    return { ok: false, error: "Email service unreachable" };
  }
}

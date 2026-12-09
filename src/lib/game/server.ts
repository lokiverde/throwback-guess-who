import { join } from "node:path";
import { GAME } from "./config.ts";
import { makeRepo, type Repo } from "./repo.ts";
import { invitesLiveFrom, parseAdminList } from "./rules.ts";
import { bunnyStore, localStore } from "./store.ts";

/** Server-only wiring: env, storage choice, public origin. */

const onVercel = Boolean(process.env.VERCEL);

export function gameEnv() {
  return {
    secret: process.env.GAME_SESSION_SECRET ?? "",
    /** Group leaders who can sign in. Nobody else ever gets a sign-in email. */
    admins: parseAdminList(process.env.GAME_ADMIN_EMAILS, []),
    /** Who gets the one summary email after an invite batch, and who is copied. */
    summaryTo: parseAdminList(process.env.GAME_SUMMARY_TO, []),
    summaryCc: parseAdminList(process.env.GAME_SUMMARY_CC, []),
    resendKey: process.env.RESEND_API_KEY ?? "",
    /** "Alex Rivera <alex@yourdomain.com>", a sender your Resend account has verified. */
    from: process.env.GAME_FROM ?? "",
    /** Replies land here. Use the group leader's own inbox. */
    replyTo: process.env.GAME_REPLY_TO ?? "",
    /** Off Vercel, email is logged instead of sent unless GAME_EMAIL_LIVE=1. */
    emailDryRun: !onVercel && process.env.GAME_EMAIL_LIVE !== "1",
    /** Invites and reminders to members are held (counted, not sent) until GAME_INVITES_LIVE=1. */
    invitesLive: invitesLiveFrom(process.env.GAME_INVITES_LIVE),
  };
}

let cached: Repo | null = null;

export function getRepo(): Repo {
  if (cached) return cached;
  const base = process.env.GAME_STORAGE_BASE ?? "";
  const key = process.env.GAME_STORAGE_KEY ?? "";
  if (base && key) {
    cached = makeRepo(bunnyStore(base, key), GAME.eventId);
  } else if (!onVercel) {
    cached = makeRepo(localStore(join(process.cwd(), ".game-data")), GAME.eventId);
  } else {
    throw new Error("GAME_STORAGE_BASE and GAME_STORAGE_KEY must be set on Vercel");
  }
  return cached;
}

/** Your site's address from GAME_PUBLIC_URL, else the Vercel production domain. */
function configuredOrigin(): string {
  const prod = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return (process.env.GAME_PUBLIC_URL || (prod ? `https://${prod}` : "")).replace(/\/+$/, "");
}

/** Origin for links in emails. Never trusts the Host header in production. */
export function publicOrigin(source: Request | Headers): string {
  const headers = source instanceof Headers ? source : source.headers;
  const host = headers.get("x-forwarded-host") ?? headers.get("host") ?? "";
  if (!onVercel && /^localhost(:\d+)?$/.test(host)) return `http://${host}`;
  return configuredOrigin() || "http://localhost:3000";
}

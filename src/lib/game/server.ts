import { join } from "node:path";
import { GAME } from "./config.ts";
import { makeRepo, type Repo } from "./repo.ts";
import { invitesLiveFrom, parseAdminList } from "./rules.ts";
import { bunnyStore, localStore } from "./store.ts";

/** Server-only wiring: env, storage choice, public origin. */

/** `npm run dev` on your own computer. Any real deploy runs in production mode. */
const localDev = process.env.NODE_ENV !== "production";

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
    /**
     * Under `npm run dev`, email is printed to the terminal instead of sent
     * unless GAME_EMAIL_LIVE=1. A production deploy always sends for real, and
     * fails loudly (nobody gets marked invited) when Resend isn't set up.
     */
    emailDryRun: localDev && process.env.GAME_EMAIL_LIVE !== "1",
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
  } else if (localDev) {
    cached = makeRepo(localStore(join(process.cwd(), ".game-data")), GAME.eventId);
  } else {
    // No silent fallback to local files in production: many hosts wipe them on every restart.
    throw new Error("GAME_STORAGE_BASE and GAME_STORAGE_KEY must be set");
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
  if (localDev && /^localhost(:\d+)?$/.test(host)) return `http://${host}`;
  const origin = configuredOrigin();
  if (origin) return origin;
  if (localDev) return "http://localhost:3000";
  // Off Vercel there's no production domain to fall back on, and a localhost link in an invite is useless.
  throw new Error("Set GAME_PUBLIC_URL to your site's address, like https://game.yourdomain.com");
}

import type { NextResponse } from "next/server";
import { ADMIN_COOKIE, GAME } from "./config.ts";
import { gameEnv } from "./server.ts";
import { SESSION_MS, adminLinkFor, sessionFor, sign } from "./session.ts";

/** A leader's own login link: one click signs them in, any device, until GAME.adminLinkUntil. */
export function leaderLink(origin: string, email: string): string {
  const token = sign(adminLinkFor(email, Date.parse(GAME.adminLinkUntil)), gameEnv().secret);
  return `${origin}/admin/k/${token}`;
}

/** Puts the 30 day admin session cookie on a redirect. */
export function withAdminSession<T extends NextResponse>(res: T, email: string): T {
  res.cookies.set(ADMIN_COOKIE, sign(sessionFor(email, Date.now()), gameEnv().secret), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MS / 1000,
  });
  return res;
}

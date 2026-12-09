import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ADMIN_COOKIE } from "./config.ts";
import { isAdminEmail } from "./rules.ts";
import { gameEnv } from "./server.ts";
import { verifySession } from "./session.ts";

/** Signed-in admin email, or null. Re-checks the allowlist on every call. */
export async function currentAdmin(): Promise<string | null> {
  const { secret, admins } = gameEnv();
  const jar = await cookies();
  const session = verifySession(jar.get(ADMIN_COOKIE)?.value, secret);
  return session && isAdminEmail(session.e, admins) ? session.e : null;
}

/** Cross-site POSTs are refused: the Origin host must match the request host. */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export interface Envelope<T> {
  success: boolean;
  data: T | null;
  error: string | null;
}

export function ok<T>(data: T): NextResponse<Envelope<T>> {
  return NextResponse.json({ success: true, data, error: null }, { headers: { "Cache-Control": "no-store" } });
}

export function fail(error: string, status: number): NextResponse<Envelope<null>> {
  return NextResponse.json({ success: false, data: null, error }, { status, headers: { "Cache-Control": "no-store" } });
}

/** For admin JSON routes: returns the admin email or a ready error response. */
export async function requireAdmin(req: Request): Promise<string | NextResponse<Envelope<null>>> {
  if (!sameOrigin(req)) return fail("Request refused.", 403);
  const admin = await currentAdmin();
  return admin ?? fail("Your session expired. Sign in again.", 401);
}

"use client";

export interface ApiResult<T> {
  ok: boolean;
  data: T | null;
  error: string | null;
}

/** POST JSON to an admin route and unwrap the { success, data, error } envelope. */
export async function postJson<T>(url: string, body: unknown): Promise<ApiResult<T>> {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = (await res.json().catch(() => null)) as { success?: boolean; data?: T; error?: string } | null;
    if (!res.ok || !json?.success) return { ok: false, data: null, error: json?.error ?? `Request failed (${res.status}).` };
    return { ok: true, data: json.data ?? null, error: null };
  } catch {
    return { ok: false, data: null, error: "Couldn't reach the server. Check your connection." };
  }
}

export const btn =
  "inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-60";

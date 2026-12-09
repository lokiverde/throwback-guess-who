import { randomBytes, randomInt } from "node:crypto";

/** 128-bit personal upload token, URL safe, 22 characters. */
export function newToken(): string {
  return randomBytes(16).toString("base64url");
}

/** Short opaque member id used in storage paths. */
export function newId(): string {
  return randomBytes(5).toString("hex");
}

export function isTokenShape(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{22}$/.test(value);
}

export function isIdShape(value: unknown): value is string {
  return typeof value === "string" && /^[a-f0-9]{10}$/.test(value);
}

/** Fisher-Yates with a crypto source. Returns a new array. */
export function shuffled<T>(items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

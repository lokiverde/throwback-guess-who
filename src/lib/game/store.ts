import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

/**
 * Key/value storage behind one interface. Production uses a private Bunny
 * storage zone (no pull zone, so nothing is reachable by URL). Local dev uses
 * a folder on disk so the flow can be tested without touching Bunny.
 */
export interface Store {
  getJson<T>(path: string): Promise<T | null>;
  putJson(path: string, data: unknown): Promise<void>;
  getBytes(path: string): Promise<Uint8Array | null>;
  putBytes(path: string, bytes: Uint8Array, contentType: string): Promise<void>;
  /** File names directly inside a folder. */
  list(dir: string): Promise<string[]>;
  remove(path: string): Promise<void>;
}

const SEGMENT = /^[A-Za-z0-9._-]+$/;

function safePath(path: string): string {
  const parts = path.split("/");
  const ok = parts.length > 0 && parts.every((p) => SEGMENT.test(p) && p !== "." && p !== "..");
  if (!ok) throw new Error(`Unsafe storage path: ${path}`);
  return parts.join("/");
}

export function bunnyStore(base: string, key: string, fetchImpl: typeof fetch = fetch): Store {
  const root = base.replace(/\/+$/, "");
  const call = (path: string, init: RequestInit = {}) =>
    fetchImpl(`${root}/${path}`, {
      ...init,
      cache: "no-store",
      headers: { AccessKey: key, ...(init.headers as Record<string, string> | undefined) },
    });

  async function read(path: string): Promise<Response | null> {
    const res = await call(safePath(path));
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`Bunny GET ${path} failed: ${res.status}`);
    return res;
  }

  async function write(path: string, body: BodyInit, contentType: string): Promise<void> {
    const res = await call(safePath(path), { method: "PUT", body, headers: { "Content-Type": contentType } });
    if (!res.ok) throw new Error(`Bunny PUT ${path} failed: ${res.status}`);
  }

  return {
    async getJson<T>(path: string) {
      const res = await read(path);
      return res ? ((await res.json()) as T) : null;
    },
    putJson: (path, data) => write(path, JSON.stringify(data), "application/json"),
    async getBytes(path) {
      const res = await read(path);
      return res ? new Uint8Array(await res.arrayBuffer()) : null;
    },
    putBytes: (path, bytes, contentType) => write(path, bytes as unknown as BodyInit, contentType),
    async list(dir) {
      const res = await call(`${safePath(dir)}/`, { headers: { Accept: "application/json" } });
      if (res.status === 404) return [];
      if (!res.ok) throw new Error(`Bunny LIST ${dir} failed: ${res.status}`);
      const items = (await res.json()) as { ObjectName: string; IsDirectory: boolean }[];
      return items.filter((i) => !i.IsDirectory).map((i) => i.ObjectName);
    },
    async remove(path) {
      const res = await call(safePath(path), { method: "DELETE" });
      if (!res.ok && res.status !== 404) throw new Error(`Bunny DELETE ${path} failed: ${res.status}`);
    },
  };
}

function isMissing(err: unknown): boolean {
  return (err as NodeJS.ErrnoException)?.code === "ENOENT";
}

export function localStore(root: string): Store {
  const full = (path: string) => join(root, safePath(path));
  async function readOrNull(path: string): Promise<Buffer | null> {
    try {
      return await readFile(full(path));
    } catch (err) {
      if (isMissing(err)) return null;
      throw err;
    }
  }
  async function write(path: string, data: string | Uint8Array): Promise<void> {
    const target = full(path);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, data);
  }
  return {
    async getJson<T>(path: string) {
      const buf = await readOrNull(path);
      return buf ? (JSON.parse(buf.toString("utf8")) as T) : null;
    },
    putJson: (path, data) => write(path, JSON.stringify(data)),
    async getBytes(path) {
      const buf = await readOrNull(path);
      return buf ? new Uint8Array(buf) : null;
    },
    putBytes: (path, bytes) => write(path, bytes),
    async list(dir) {
      try {
        const entries = await readdir(full(dir), { withFileTypes: true });
        return entries.filter((e) => e.isFile()).map((e) => e.name).sort();
      } catch (err) {
        if (isMissing(err)) return [];
        throw err;
      }
    },
    async remove(path) {
      await rm(full(path), { force: true });
    },
  };
}

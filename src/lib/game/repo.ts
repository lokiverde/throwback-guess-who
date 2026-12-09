import { createHash } from "node:crypto";
import type { Member } from "./roster.ts";
import type { Store } from "./store.ts";
import { newToken } from "./tokens.ts";

/**
 * Storage layout under <eventId>/:
 *   roster.json          admin-written
 *   member/<id>.json     member-written (photo, answers, openedAt)
 *   staff/<id>.json      admin-written (invitedAt, remindedAt, rotation)
 *   photos/<id>-<r>.jpg
 *   game.json            lock flag + shuffled order
 * Member and staff fields live in separate files so an upload and an invite
 * send can never overwrite each other.
 */

export interface PhotoRef {
  path: string;
  uploadedAt: string;
}

export interface MemberEntry {
  photo?: PhotoRef;
  wantedToBe: string;
  clue: string;
  openedAt?: string;
}

export interface StaffEntry {
  invitedAt?: string;
  /** How the invite went out: the game's email, or a leader's own account. */
  invitedVia?: "game" | "own email";
  remindedAt?: string;
  rotation?: { path: string; deg: number };
}

export interface GameState {
  locked: boolean;
  order: string[];
  /** Automatic reminder switch. Unset means on. */
  autoRemind?: boolean;
  autoRemindSentAt?: string;
  autoRemindCount?: number;
  /** Set by close-out: uploads stay shut and every photo is gone. */
  closedAt?: string;
}

export interface Row {
  member: Member;
  entry: MemberEntry;
  staff: StaffEntry;
}

const EMPTY_ENTRY: MemberEntry = { wantedToBe: "", clue: "" };
const EMPTY_GAME: GameState = { locked: false, order: [] };
const THROTTLE_MS = 60_000;
const HOUR_MS = 3_600_000;
/** Sign-in emails per admin address per hour, on top of the once-a-minute limit. */
const SIGN_INS_PER_HOUR = 5;

const hash = (s: string) => createHash("sha256").update(s).digest("hex").slice(0, 24);

export function makeRepo(store: Store, eventId: string) {
  const p = (s: string) => `${eventId}/${s}`;

  const roster = async (): Promise<Member[]> => (await store.getJson<Member[]>(p("roster.json"))) ?? [];
  const entry = async (id: string): Promise<MemberEntry> =>
    (await store.getJson<MemberEntry>(p(`member/${id}.json`))) ?? EMPTY_ENTRY;
  const staff = async (id: string): Promise<StaffEntry> =>
    (await store.getJson<StaffEntry>(p(`staff/${id}.json`))) ?? {};
  const game = async (): Promise<GameState> => (await store.getJson<GameState>(p("game.json"))) ?? EMPTY_GAME;

  return {
    roster,
    saveRoster: (members: Member[]) => store.putJson(p("roster.json"), members),
    async byToken(token: string): Promise<Member | null> {
      return (await roster()).find((m) => m.token === token) ?? null;
    },
    async byId(id: string): Promise<Member | null> {
      return (await roster()).find((m) => m.id === id) ?? null;
    },
    entry,
    saveEntry: (id: string, e: MemberEntry) => store.putJson(p(`member/${id}.json`), e),
    staff,
    saveStaff: (id: string, s: StaffEntry) => store.putJson(p(`staff/${id}.json`), s),
    game,
    saveGame: (g: GameState) => store.putJson(p("game.json"), g),
    async rows(): Promise<Row[]> {
      const members = await roster();
      return Promise.all(
        members.map(async (member) => {
          const [e, s] = await Promise.all([entry(member.id), staff(member.id)]);
          return { member, entry: e, staff: s };
        }),
      );
    },
    photo: (path: string) => store.getBytes(p(path)),
    async putPhoto(id: string, bytes: Uint8Array): Promise<string> {
      const path = `photos/${id}-${newToken().slice(0, 8)}.jpg`;
      await store.putBytes(p(path), bytes, "image/jpeg");
      return path;
    },
    removePhoto: (path: string) => store.remove(p(path)),
    /**
     * End of the event. Locks uploads first so nothing new lands, clears every
     * photo reference (old member ids included), then deletes every file in
     * the photos folder, strays from a failed replace too. Names, emails and
     * answers stay. Returns how many files were deleted and how many are left.
     */
    async closeOut(at: string): Promise<{ deleted: number; left: number }> {
      await store.putJson(p("game.json"), { ...(await game()), locked: true, order: [], closedAt: (await game()).closedAt ?? at });
      for (const file of await store.list(p("member"))) {
        const e = await store.getJson<MemberEntry>(p(`member/${file}`));
        if (e?.photo) await store.putJson(p(`member/${file}`), { ...e, photo: undefined });
      }
      for (const file of await store.list(p("staff"))) {
        const st = await store.getJson<StaffEntry>(p(`staff/${file}`));
        if (st?.rotation) await store.putJson(p(`staff/${file}`), { ...st, rotation: undefined });
      }
      const files = await store.list(p("photos"));
      for (const file of files) await store.remove(p(`photos/${file}`));
      return { deleted: files.length, left: (await store.list(p("photos"))).length };
    },
    /** True the first time a sign-in nonce is seen, false on any reuse. */
    async claimNonce(nonce: string): Promise<boolean> {
      const key = p(`auth/used/${hash(nonce)}.json`);
      if (await store.getJson(key)) return false;
      await store.putJson(key, { at: new Date().toISOString() });
      return true;
    },
    /** One sign-in email per address per minute. */
    async allowSignInEmail(email: string, now: number): Promise<boolean> {
      const key = p(`auth/throttle/${hash(email)}.json`);
      const last = await store.getJson<{ at: number; recent?: number[] }>(key);
      if (last && now - last.at < THROTTLE_MS) return false;
      const recent = (last?.recent ?? []).filter((t) => now - t < HOUR_MS);
      if (recent.length >= SIGN_INS_PER_HOUR) return false;
      await store.putJson(key, { at: now, recent: [...recent, now] });
      return true;
    },
  };
}

export type Repo = ReturnType<typeof makeRepo>;

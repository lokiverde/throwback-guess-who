import { GAME } from "./config.ts";
import { personalInvite } from "./invite-text.ts";
import type { GameState, Row } from "./repo.ts";
import { lastName, shortFocus } from "./roster.ts";
import { autoRemindState, daysLeft, isUploadOpen, orderedIds, statusOf, type AutoRemindState, type Status } from "./rules.ts";

/** Plain view models handed from server pages to client components. */

export interface AdminRow {
  id: string;
  name: string;
  company: string;
  role: string;
  link: string;
  status: Status;
  hasPhoto: boolean;
  photoKey: string;
  deg: number;
  wantedToBe: string;
  clue: string;
  email: string;
  /** The invite for a leader to send from their own email. */
  inviteSubject: string;
  inviteBody: string;
}

export interface Slide {
  n: number;
  id: string;
  name: string;
  role: string;
  company: string;
  wantedToBe: string;
  clue: string;
  deg: number;
}

export interface AdminStats {
  total: number;
  uploaded: number;
  openedNoPhoto: number;
  notInvited: number;
  toRemind: number;
  daysLeft: number;
  open: boolean;
  locked: boolean;
  shuffled: boolean;
  autoRemind: AutoRemindState;
  /** When the game was closed out, if it has been. */
  closedAt?: string;
}

const roleOf = (r: Row) => shortFocus(r.member.focus) || r.member.profession;
const degOf = (r: Row) =>
  r.entry.photo && r.staff.rotation?.path === r.entry.photo.path ? r.staff.rotation.deg : 0;

export function adminRows(rows: Row[], origin: string): AdminRow[] {
  return [...rows]
    .sort((a, b) => lastName(a.member.name).localeCompare(lastName(b.member.name)))
    .map((r) => {
      const link = `${origin}/u/${r.member.token}`;
      const invite = personalInvite(r.member.name, link);
      return {
      id: r.member.id,
      name: r.member.name,
      company: r.member.company,
      role: roleOf(r),
      link,
      email: r.member.email,
      inviteSubject: invite.subject,
      inviteBody: invite.body,
      status: statusOf({ hasPhoto: Boolean(r.entry.photo), openedAt: r.entry.openedAt, invitedAt: r.staff.invitedAt }),
      hasPhoto: Boolean(r.entry.photo),
      photoKey: r.entry.photo?.path.split("/").pop() ?? "",
      deg: degOf(r),
      wantedToBe: r.entry.wantedToBe,
      clue: r.entry.clue,
      };
    });
}

export function adminStats(rows: Row[], game: GameState, now: number): AdminStats {
  const uploaded = rows.filter((r) => r.entry.photo).length;
  return {
    total: rows.length,
    uploaded,
    openedNoPhoto: rows.filter((r) => !r.entry.photo && r.entry.openedAt).length,
    notInvited: rows.filter((r) => !r.staff.invitedAt).length,
    toRemind: rows.filter((r) => r.staff.invitedAt && !r.entry.photo).length,
    daysLeft: daysLeft(now, GAME.deadlineAt),
    open: isUploadOpen(now, GAME.deadlineAt, game.locked),
    locked: game.locked,
    closedAt: game.closedAt,
    shuffled: game.order.length > 0,
    autoRemind: autoRemindState(now, game, GAME.autoRemindAt, GAME.deadlineAt),
  };
}

const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "America/Los_Angeles" });

/** One line for the admin page about the automatic reminder. */
export function autoRemindNote(state: AutoRemindState, game: GameState, invitesLive: boolean): string {
  const held = invitesLive ? "" : " Test mode: it is held like the other member emails until you go live.";
  const who = "everyone invited who hasn't sent a photo";
  switch (state) {
    case "waiting":
      return `On. Goes out ${GAME.autoRemindLabel} to ${who}.${held}`;
    case "due":
      return `On. Goes out at the next morning run, about 9 AM, to ${who}.${held}`;
    case "sent": {
      const n = game.autoRemindCount ?? 0;
      return `Sent ${shortDate(game.autoRemindSentAt ?? "")} to ${n} member${n === 1 ? "" : "s"}.`;
    }
    case "off":
      return `Off. Turn it on to email ${who} ${GAME.autoRemindLabel}.`;
    default:
      return "Not sent: uploads closed before it was due.";
  }
}

export function slides(rows: Row[], game: GameState): Slide[] {
  const withPhoto = rows.filter((r) => r.entry.photo);
  const byId = new Map(withPhoto.map((r) => [r.member.id, r]));
  return orderedIds(game.order, withPhoto.map((r) => r.member.id)).map((id, i) => {
    const r = byId.get(id) as Row;
    return {
      n: i + 1,
      id,
      name: r.member.name,
      role: roleOf(r),
      company: r.member.company,
      wantedToBe: r.entry.wantedToBe,
      clue: r.entry.clue,
      deg: degOf(r),
    };
  });
}

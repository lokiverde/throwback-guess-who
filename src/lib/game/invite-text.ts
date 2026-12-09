import { GAME } from "./config.ts";

/** Invite wording, shared by the emails the game sends and the ones leaders send themselves. */

export const first = (name: string) => name.trim().split(/\s+/)[0] ?? "";

export const INVITE_SUBJECT = `Your kid photo for our ${GAME.meetingDay} meeting`;

export interface InviteParts {
  hi: string;
  paragraphs: string[];
}

export function inviteParts(name: string): InviteParts {
  return {
    hi: `Hi ${first(name)},`,
    paragraphs: [
      `For our ${GAME.meetingDay} meeting we're playing guess who. Everyone sends one photo of themselves as a kid, somewhere around age 3 to 10, and the group tries to match each kid to a member.`,
      `A phone picture of an old print works fine. You can also add what you wanted to be at that age and one clue for the group. Only ${GAME.leaders} see the photos before the meeting.`,
      `Photos are due ${GAME.deadlineLabel}. This link is just for you, so don't forward it.`,
    ],
  };
}

/**
 * The invite as plain text for a leader to send from their own email
 * account. No signature line: their mail app adds their own.
 */
export function personalInvite(name: string, link: string): { subject: string; body: string } {
  const { hi, paragraphs: [p1, p2, p3] } = inviteParts(name);
  return { subject: INVITE_SUBJECT, body: [hi, p1, `Your link: ${link}`, p2, p3].join("\n\n") };
}

/** Opens the leader's own mail app with the invite filled in. */
export function mailtoHref(to: string, subject: string, body: string): string {
  return `mailto:${encodeURI(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

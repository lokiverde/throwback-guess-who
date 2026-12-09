/**
 * Your event. Edit these for each game, then redeploy. Member data never
 * lives here: the roster, photos and answers sit in your private storage.
 * Admin emails, the sender and secrets are environment variables (see the
 * README), so they stay out of the code.
 */
export const GAME = {
  /** Shown on pages, emails and slides. */
  groupName: "Downtown Networking Group",
  /** Storage folder for this game. Use a new one for each event. */
  eventId: "holiday-2027",
  month: "December",
  meetingDay: "December 8",
  meetingLabel: "Wednesday, December 8",
  meetingAt: "2027-12-08T07:30:00-08:00",
  /** Last moment members can upload. */
  deadlineLabel: "Monday, December 6",
  deadlineAt: "2027-12-06T23:59:59-08:00",
  /** The one automatic reminder to invited members without a photo (your daily cron sends it on or after this). */
  autoRemindLabel: "Wednesday morning, December 1",
  autoRemindAt: "2027-12-01T08:00:00-08:00",
  /** Leaders' own one-click login links work until this day. */
  adminLinkLabel: "December 9",
  adminLinkUntil: "2027-12-09T23:59:59-08:00",
  /** Who sees the photos before the meeting, the way members should read it. */
  leaders: "the group leaders",
  /** The name that signs the emails. */
  signer: "Alex",
  /** Who members should ask for help. */
  helpContact: "a group leader",
} as const;

export const ADMIN_COOKIE = "game_admin";

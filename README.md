# Throwback Guess Who

A kid-photo guess who game for networking groups and clubs. Every member sends in a photo of themselves as a kid, and at the meeting the room calls out who they think each kid grew up to be. Then the reveal: who it was, what they wanted to be back then, and what they do now.

Built by [Tony Self](https://techtony.co) for his own networking group's holiday meeting, then cleaned up so any group can run it.

**Not technical?** You don't need any of the setup below. Tony can run the game for your group: [book a quick call](https://tony.self.cc).

## What it does

- **Private upload links.** Import your member list (a CSV with Name and Email columns) and every member gets their own link. They upload a photo from their phone, rotate it if needed, and add what they wanted to be and one clue for the room.
- **Invites and reminders.** Send invites from the game, or from your own email account: each member's row has an "Email from me" button that opens your mail app with their invite and link filled in. One automatic reminder goes to anyone without a photo, and the leaders get one summary email instead of a copy of every invite.
- **Big-screen slideshow.** One person at a time: the kid photo, a blank slide (so a double click doesn't give it away), then the reveal. Photos fill the screen.
- **Offline PDF.** Download the whole slideshow as a PDF the day before, in case the room has no internet.
- **Answer key and shuffle.** Shuffle the order after the deadline so the numbers match the printed answer key.
- **Close out.** After the meeting, one button locks uploads for good and permanently deletes every photo. Names and answers stay; the photos don't.

## Privacy and safety

- Photos sit in a private storage zone with no public URL. They're shown only to the member who uploaded them or a signed-in leader, never cached, and kept out of search engines.
- Member links are long random codes, so nobody can guess another member's page.
- Nobody can use the site to send email to strangers. Sign-in links go only to addresses on your admin list, at most once a minute, and the form answers the same way either way. Invites and reminders go only to the members you imported.
- Member emails are held (counted, never sent) until you switch invites on, so you can test everything first.
- Keys and addresses live in environment variables, never in the code.

## Run it yourself

You'll need free accounts at [Vercel](https://vercel.com) (hosting), [Resend](https://resend.com) (email) and [Bunny](https://bunny.net) (private photo storage).

1. **Fork this repo** and import it into Vercel as a new project.
2. **Storage.** In Bunny, create a Storage Zone and don't connect a pull zone, so nothing in it is reachable by URL. Note its endpoint (like `https://storage.bunnycdn.com/your-zone`) and its password.
3. **Email.** In Resend, verify a domain you send from and create an API key with sending access for that domain only.
4. **Settings.** In Vercel, add the environment variables from [`.env.example`](.env.example): admin emails, summary list, a session secret, the Resend key and sender, the storage endpoint and password, and a cron secret.
5. **Your event.** Edit [`src/lib/game/config.ts`](src/lib/game/config.ts): group name, meeting date, photo deadline, reminder date and who signs the emails. Use a new `eventId` for each game.
6. **Deploy.** Vercel builds it. The daily reminder check is already set up in [`vercel.json`](vercel.json).

To try it on your own computer first: copy `.env.example` to `.env.local`, fill in the admin emails and a session secret, then run `npm install` and `npm run dev`. Without storage settings it keeps everything in a local `.game-data` folder, and email is printed to the terminal instead of sent.

## Game day checklist

1. Sign in at `/admin` (it emails you a one-time link) and import your member list.
2. **Send test to me**, then **Send preview to leaders** so the other leaders can try their own link.
3. Set `GAME_INVITES_LIVE=1`, redeploy, and send the invites (or use **Email from me** on each member).
4. After the deadline: **Shuffle order**, then **Download slideshow PDF** as a backup.
5. At the meeting: **Present**, press F for full screen, and use arrows or a clicker.
6. After the meeting: **Close out and delete photos**.

## Development

```bash
npm install
npm test          # unit tests for the rules, roster, emails, storage and PDF
npm run typecheck
npm run dev
```

Next.js, React, Tailwind and pdf-lib. No database: each game is a handful of small JSON files and the photos, in one storage folder.

## License

[PolyForm Small Business 1.0.0](LICENSE.md): free for groups, clubs and small businesses. A larger company that wants to use or resell it should reach out first.

Made by Tony Self, [techtony.co](https://techtony.co).

# Demo game

Sample members and six drawn kid portraits, so you can click through the whole game on your own computer before you set anything up.

```bash
cp .env.example .env.local   # then set GAME_SESSION_SECRET and GAME_ADMIN_EMAILS
npm run dev
npm run demo                 # in a second terminal, while the dev server runs
```

`npm run demo` prints two links: your admin sign-in, and an upload link for "Pat Newcomer", the one member without a photo, so you can try the member side. Run it again any time to start over, including after a close-out.

It only works against the local dev server (local storage in `.game-data`). The portraits are AI-generated drawings of made-up kids, free to use with this game.

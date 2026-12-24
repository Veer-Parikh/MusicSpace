# MusicSpace

One jukebox for the whole room. Put a space on the biggest screen you have, and people scan a code, add songs from their phones and vote for what plays next. The queue is a rack of records in a working 3D jukebox: votes move the records, and an arm changes them when a song ends. Friends who couldn't make it can listen along on their own device, in step with the room.

![The big screen: a video, a rack of records and the list of songs](docs/images/stage.webp)

<img src="docs/images/remote.webp" alt="The phone remote: search, vote and see what's playing" width="260">

## Run it

You need Node 24 or newer, and Docker for the database.

```bash
npm install
npm run dev
```

Open http://localhost:3000. The first start creates `apps/server/.env`. The demo at `/demo` works without an account or the server.

Songs play through YouTube. Without a key you can add them by pasting links. To turn on search, create a key for the **YouTube Data API v3** in Google Cloud and set `YOUTUBE_API_KEY` in `apps/server/.env`.

### Try it with phones on your Wi-Fi

Phones can't reach `localhost`, so use your computer's address in three places, then restart:

| File | Setting | Example |
|---|---|---|
| `apps/server/.env` | `WEB_URL` | `http://192.168.1.20:3000` |
| `apps/server/.env` | `SERVER_URL` | `http://192.168.1.20:4000` |
| `apps/web/.env.local` | `NEXT_PUBLIC_SERVER_URL` | `http://192.168.1.20:4000` |

### Run everything in Docker

```bash
cp .env.example .env   # then set AUTH_SECRET
docker compose up --build
```

Password reset emails are caught at http://localhost:8025 until you set `SMTP_URL`.

## How it fits together

| Folder | What it holds |
|---|---|
| `apps/web` | The Next.js app: front page, big screen, phone remote, accounts |
| `apps/server` | The Express server: accounts, spaces, the queue, search and live updates over Socket.IO |
| `packages/contracts` | What the two agree on: types, limits, request rules, queue order and playback time |
| `packages/jukebox` | The 3D jukebox. `logic/` holds its rules and motion with no 3D code, and `scene/` draws it |
| `e2e` | Browser tests against the real server and a production build |

**The server decides, screens follow.** It keeps the clock for each space: which song, since when, playing or paused. Every player works out where it should be and corrects itself. One player leads, and the room's screen leads before anyone's own device, so an advert on the big screen holds everyone else.

**Changes are numbered.** Each one goes to every screen as a small patch. A screen that misses a number asks for the whole space again.

**The page lays itself out, then the jukebox is drawn around it.** Titles, buttons and the video are ordinary HTML. The 3D scene measures where they are and builds the cabinet to fit. If the graphics card can't keep up, it steps down to a lighter scene, then to a drawing.

The full design, with the reasons behind it, is in [docs/superpowers/specs](docs/superpowers/specs/2026-12-24-musicspace-revamp-design.md).

## Check it

```bash
docker compose up -d --wait db-test   # a throwaway database in memory
npm run typecheck
npm run lint
npm test                              # rules, scene, components and server
npx playwright install chromium       # once
npm run e2e                           # a host and guests in real browsers, plus accessibility
npm run measure:stage                 # frame rate on this computer, with `npm run dev` running
```

Browser tests use made-up songs and a player that only keeps time, so they never contact YouTube.

## Put it online

- **Two addresses on one domain**, such as `example.com` for the web app and `api.example.com` for the server, both over HTTPS. Set `COOKIE_DOMAIN=example.com` so the login works on both.
- **One server, not several.** It keeps each space's clock in memory. After a restart, spaces carry on from the database.
- **Build-time settings.** Everything that starts with `NEXT_PUBLIC_` is built into the web app, so set it before building. See `apps/web/.env.example`.
- **Behind a proxy**, set `TRUST_PROXY` to how many there are, so limits count real visitors.
- **Before you share it**, fill in who runs it (`NEXT_PUBLIC_OPERATOR_NAME`, `_CONTACT`, `_COUNTRY`). The terms and privacy pages show it, and mark what is missing.
- **YouTube's free quota** covers about 100 searches a day for the whole site. The server keeps results and shares them, and you can ask Google for more.

`GET /health` answers 200 when the server can reach its database.

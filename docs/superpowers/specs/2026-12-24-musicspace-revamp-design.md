# MusicSpace revamp: design

Date: 2026-12-24. Status: approved 2026-12-24.

## 1. Why

MusicSpace lets a group share one music queue: someone opens a space, others join with a code, everyone adds YouTube songs, and votes decide what plays next. That idea stays.

The current build doesn't deliver it. It isn't live, voting restarts the song, and the queue stops or skips by mistake. It also looks like a template. This revamp turns it into something people can use at a real gathering, with a front end that is worth showing off in its own right.

**Decided by you**

- Keep the general idea.
- Revamp everything else: modular, production quality, proper conventions.
- A standout front end with animation or 3D, and something unique about it. It must not look like generic AI output.
- Support both a shared room and friends in different places. **The shared room comes first.**
- First users: people you know, and visitors seeing it as a portfolio piece.
- Start with an empty database. No accounts are carried over from the current site.
- The work goes in a private repository on your GitHub account. Your friend `varshaislur`, who owns the original, may pull it from there.

Everything else here is my proposal. Approving this document approves those calls. Section 13 lists the ones most worth checking.

## 2. Goals, non-goals and failure conditions

**Goals**

1. A host puts a space on a big screen, guests scan a code, and music runs all evening without anyone looking after it.
2. Every add, vote and arrival shows on every screen straight away.
3. The jukebox is what people remember, and it explains the queue without instructions.
4. Friends elsewhere can listen along, closely in step.
5. A visitor with no account and no friends present can see what makes it special within a minute.
6. The code is easy to change: small modules, typed boundaries, tests on the rules that matter.

**Not in this revamp**

- Spotify. Small apps are capped at five users, and going beyond that needs a registered business.
- Chat, public space listings, native apps, payments, or several sound systems playing in step in one room.
- Running more than one copy of the server.
- Bringing over data from the current database.

**It has failed if**

- the music stops for good while songs are waiting, unless the host paused it, the room screen is closed or hidden, or YouTube rejects our setup (error 153),
- the 3D gets in the way of adding or voting,
- a phone has to download the 3D scene,
- it breaks YouTube's rules and loses access.

## 3. Words used here

| Word | Meaning |
|---|---|
| Space | One shared queue, with a six-character code |
| Host | The account that created the space |
| Guest | Someone who joined with a code and a name, no account |
| Entry | One song in one space's queue |
| Stage | The big-screen view: jukebox, video, queue, join code |
| Remote | The phone view: add, vote, see the queue. Plays nothing |
| Room speaker | The stage, playing music for everyone in the room |
| Personal speaker | A remote playing music for one person who is somewhere else |
| Lead | The one speaker that sets the time. All other speakers follow it |

## 4. Approaches considered

### The visual idea

| | What it is | Trade-off |
|---|---|---|
| **A. Jukebox mechanism (chosen)** | The queue is a rack of records. Votes move records, and an arm changes them | Fits the product exactly, since a jukebox is a shared music queue. It can be modelled in code. It needs careful lighting and motion to look real |
| B. A small 3D room | Each space is a room that fills with figures as people join | Charming, but it needs many custom 3D characters and says little about the queue |
| C. Gig-poster wall, no 3D | Songs are posters that move up a wall | Cheapest and fastest, but not the standout front end you asked for |

### The build

| | What it is | Trade-off |
|---|---|---|
| **A. Same stack, rebuilt in TypeScript (chosen)** | Next.js, Express, Prisma and Postgres, plus a live connection | Keeps what the project already uses. A long-running server suits shared rooms and clocks. Two things to deploy |
| B. Everything inside Next.js functions | One deployment | Room state would have to be shared between short-lived functions, which is harder to get right |
| C. Repair the current code | Smallest change | The faults are in the structure: no live connection, one 640-line page, no tests |

You chose shared room first. The jukebox and build A were my recommendations, and you haven't objected to them. Approving this document confirms both.

## 5. What people see

### 5.1 Stage

```
+--------------------------------------------------------------------------+
|  FRIDAY NIGHT                                    JOIN  Q J W 7 U P  [QR]  |
|                                                                          |
|   +--------------------------------------+     +----------------------+  |
|   |                                      |     | UP NEXT              |  |
|   |         YouTube video, 16:9          |     | +------------------+ |  |
|   |         nothing drawn over it        |     | | Song title       | |  |
|   |                                      |     | | Channel    12  ^ | |  |
|   +--------------------------------------+     | +------------------+ |  |
|     Now playing: title, channel, who added it  | | Song title       | |  |
|                                                | | Channel     9  ^ | |  |
|   ( record )==arm==| | | | | | | | | | | | |  | +------------------+ |  |
|    turntable        the rack, next song first  |   ...                |  |
|                                                |                      |  |
|   lamps:  (VP) (AS) (RK) (MJ)  ...             |      [skip] [pause]  |  |
+--------------------------------------------------------------------------+
```

- The video is an ordinary page element. The 3D cabinet is drawn around an opening that matches its position.
- The camera is fixed, so the cabinet always lines up with the video.
- The queue on the right is real text, laid out as typed jukebox title strips. The 3D rack shows the same order but is never the only place to find anything.
- Host controls (skip, pause, play now, remove) appear only for the host.
- Before the first song, the join code and QR code fill the main area.
- Below 1024 px wide, the stage drops the rack and keeps the video, now playing and the queue. Below 640 px the stage isn't offered, because the video wouldn't fit at the size YouTube recommends.
- The stage asks the browser to keep the screen awake while music is playing.

### 5.2 Remote

```
+-------------------------+
| FRIDAY NIGHT      6 here |
| Now: Song title          |
|      added by Asha       |
|--------------------------|
| [ Search or paste link ] |
|--------------------------|
| +----------------------+ |
| | [img] Song title     | |
| |       Channel   (12^)| |
| +----------------------+ |
| | [img] Song title     | |
| |       Channel   ( 9^)| |
| +----------------------+ |
|--------------------------|
| Queue  |  Mine  | Played |
+-------------------------+
```

- Works one-handed. Every tap target is at least 44 px.
- "Mine" lists the songs this person added. "Played" lists the last 20 songs, each with a button to add it again.
- A vote shows instantly and is undone, with a message, if the server refuses it.
- "Listen on this device" turns the remote into a personal speaker for someone who isn't in the room. This adds a YouTube player to the page, at least 200 px in each direction.

### 5.3 Pages

| Page | Address | Notes |
|---|---|---|
| Landing | `/` | The try-it jukebox (5.4), "Start a space", and a box for a code. The old About page folds into this. Phones get the flat version, with no 3D download |
| Join | `/j/[code]` | Asks for a name, then opens the remote. The QR code points here |
| Space | `/s/[code]` | Stage or remote. The host on a wide screen gets the stage, everyone else gets the remote, and anyone on a wide enough screen can switch |
| My spaces | `/spaces` | The host's spaces: open, create, rename, clear the queue, delete |
| Account | `/login`, `/register`, `/reset-password` | Hosts only |
| Legal | `/privacy`, `/terms` | Required by YouTube |

Opening `/s/[code]` without having joined goes to `/j/[code]`.

### 5.4 Try it without an account

The landing page is a jukebox a visitor can use straight away, since many visitors will arrive alone from a portfolio link.

- It opens with a rack of sample songs and a few simulated guests, clearly labelled as a demo, who add and vote now and then.
- The visitor can vote, add from a short list of samples, and skip. The machine responds just as the real stage does.
- It runs entirely in the browser. It makes no YouTube searches and stores nothing, so visitors can't use up the daily allowance.
- It plays no sound and shows no video. The screen area shows the song's title strip instead.
- It uses the same scene and queue rules as the real product, not a separate copy.

## 6. The jukebox

**Model.** The working part of a 1950s jukebox, seen through its glass: 7-inch records standing in a straight rack, a carriage on a chrome rail, an arm, and an upright turntable. It is built from geometry in code, so no bought models are needed.

**One rule: nothing pretends to hear the music.** YouTube doesn't share the sound with the page, so there are no fake equaliser bars. Movement comes from real events:

| Event | What happens |
|---|---|
| Song added | A record drops into the end of the rack |
| Vote | That record lifts and settles, and the voter's lamp flashes |
| Order changes | The record rises, travels over its neighbours and drops into its new slot |
| Song changes | The carriage returns the old record and brings the next one, in under 4 seconds |
| Playing / paused | The turntable turns / stops |
| Someone joins or leaves | A lamp with their initials lights / goes dark |
| New artwork | The lighting shifts to two colours from the song's thumbnail over 2 seconds |

- Animation never delays the music. The song starts when the server says so, and the arm catches up.
- If events arrive faster than they can be shown, the rack goes straight to the latest order.
- The rack shows the first 24 records. The text queue shows them all.

**Look**

- Materials: enamel, chrome, glass, and paper lit by a warm bulb.
- Starting colours: enamel `#12383A`, chrome `#C9CED1`, strip paper `#F3EFE2`, strip red `#B3202A`, lamp `#FFC46B`, ink `#1B1A17`. The page background is enamel, not black.
- Type: a typewriter face on the title strips and a badge-style face for headings. Both are chosen in the look prototype and must be openly licensed.
- Not allowed: gradient text, blurred colour blobs, glass cards, purple-to-blue gradients, emoji as icons, rows of three icon cards, invented user numbers or quotes.

**Three levels**

| Level | When | What |
|---|---|---|
| Full | Default on capable devices | Shadows, reflections, all movement |
| Light | Frame rate stays under 45 for 3 seconds | No shadows, lower resolution |
| Flat | No WebGL, or chosen by the user | No 3D. A finished 2D version with title strips |

A device moves down a level automatically but never back up during a session. There is a manual switch. If the device asks for reduced motion, records fade between places and nothing travels or spins.

## 7. Rules

### 7.1 Who can do what

| Action | Host | Guest |
|---|---|---|
| Add a song | yes, no limit | yes, up to 5 waiting at once |
| Vote | yes | yes |
| Remove a song | any | their own, while waiting |
| Skip, pause, resume, play now | yes | no |
| Remove a person | yes | no |
| Rename, clear or delete the space | yes | no |
| Run the room speaker | yes | no |
| Use a personal speaker | yes | yes |
| Leave | no, delete instead | yes |

Today any member can skip or replace the song. That becomes host-only.

### 7.2 Queue

- Order: most votes first, then earliest added.
- One vote per person per song. Tapping again removes it. Only waiting songs can be voted on.
- Adding a song that is already waiting counts as a vote for it. If that person has already voted, nothing changes and they are told it's already queued.
- Guests can add songs up to 15 minutes long. Hosts can add any length. Live streams are refused.
- If nothing is playing and a lead is connected, the top song starts by itself.
- "Play now" ends the current song and starts the chosen one.
- When someone leaves or drops off, their songs and votes stay. Removing a person deletes their waiting songs and votes, and blocks that browser from the space.
- A space holds up to 50 connected people and 200 waiting songs. People who have gone home don't count.
- A space can be reused. If it has been quiet for 12 hours, the host is asked whether to keep the old queue or clear it before anything plays.

### 7.3 Playback

1. A device becomes a speaker when someone presses "Play music here" on the stage, or "Listen on this device" on a remote. Browsers need that press before they allow sound.
2. The room speaker is always the lead when there is one. If the host opens a second stage as the room speaker, it takes over from the first, which goes silent.
3. If no room speaker has been used since the queue was started or cleared, the group is fully remote. A personal speaker leads instead: the host's first, then the one connected longest.
4. The lead reports its song, position and state every 2 seconds. The server keeps the official position.
5. Other speakers follow, and jump into place when they are more than 1 second out. If the lead stalls, for example on an advert, they wait.

**When the lead disappears.** For the first 10 seconds the music carries on everywhere, including on the device that has lost its connection. If it comes back in that time, nobody hears a thing. It keeps its player, because a new one means silence and can't start in a hidden tab. After 10 seconds without it:

- *Room speaker:* playback pauses, and the host's phone says the room screen has dropped out. A friend listening elsewhere never plays through the queue while the room is silent. The host can choose "Carry on without the room", which makes the group fully remote.
- *Personal speaker:* the next personal speaker takes over. With none left, playback pauses.
- Playback resumes from the same point when a lead returns.

**Moving to the next song.** Every request to move on names the song it is ending. The server acts only if that song is still the current one, so two devices reporting the same ending can't skip twice. "Ended" is refused if it arrives more than 5 seconds before the song could have finished.

**When something goes wrong.** Only the lead's errors move the queue. If a video is blocked just for one follower, that follower sees a note and rejoins at the next song.

| Problem on the lead | Action |
|---|---|
| YouTube error 2, 5, 100, 101 or 150 | Mark the song unplayable, tell everyone, move on. The host can put it back |
| Three of those in a row | Probably a connection fault, not bad songs. Slow down to one attempt a minute, alert the host, and keep going until one plays |
| YouTube error 153 | A setup fault on our side that affects every song. Pause and tell the host, without using up the queue |
| The player can't be loaded at all | Pause, keep the queue, and tell the host to check the connection on that screen |
| No progress for 60 seconds | Reload the player. After another 60 seconds, move on |
| The stage's tab is hidden | The current song carries on. The next one waits until the stage is visible, as YouTube requires, and the host's phone says so |

A room speaker and a personal speaker in the same room will echo. The interface says so before a personal speaker starts.

### 7.4 Finding songs

- Search runs when submitted, not on every keystroke, and asks YouTube for embeddable videos only.
- YouTube allows 100 searches a day by default. That is for the whole site, not per space. Results are kept for 24 hours and shared between identical searches. Each space gets 30 searches a day and each person 5, both adjustable without a code change once Google grants more.
- When searches run out, the box says so and pasting a link still works, because that uses a separate, much larger allowance.
- Results, titles and thumbnails are shown exactly as YouTube gives them, with YouTube credited. This is a YouTube rule. It also means the old "custom title" field goes.

## 8. YouTube rules the build must follow

1. Nothing is drawn over the player, including by the 3D scene.
2. The player is never smaller than 200x200 px. On the stage it is at least 480x270 px.
3. One player per page, and it starts only when more than half of it is visible.
4. No feature that keeps video playing when the app is closed or minimised.
5. Titles, thumbnails and search results are not altered or mixed with other sources.
6. Stored song details are refreshed or deleted within 30 days. A daily job does this.
7. Terms and privacy pages link to YouTube's Terms and Google's Privacy Policy, and people agree to them before joining or registering.
8. Pages send the referrer header (`strict-origin-when-cross-origin`), or videos fail with error 153.

Sources: [required functionality](https://developers.google.com/youtube/terms/required-minimum-functionality), [developer policies](https://developers.google.com/youtube/terms/developer-policies), [policy guide](https://developers.google.com/youtube/terms/developer-policies-guide), [player reference](https://developers.google.com/youtube/iframe_api_reference), [quota](https://developers.google.com/youtube/v3/determine_quota_cost).

## 9. How it is built

```
apps/
  web/          Next.js: pages and features
  server/       Express and Socket.IO: rules, storage, live updates
packages/
  contracts/    One definition of every request, response and live event
  jukebox/      The 3D scene. Data in, clicks out, no network code
```

**Server modules:** `auth`, `spaces`, `queue`, `playback`, `catalog` (YouTube), `realtime`. Each has routes, a service and a repository.

**Web features:** `stage`, `remote`, `queue`, `player`, `join`, `account`, `landing`.

**Conventions**

- TypeScript in strict mode everywhere. Every input is checked against `contracts` at the edge.
- Routes hold no rules. Only repositories touch the database. Modules use each other only through services.
- Queue order, the playback clock and permissions are plain functions with no input or output, so they are easy to test.
- The YouTube player sits behind a small interface, so tests can swap in a fake one.
- One error shape everywhere: a code, a message a person can read, and a request id.

**Live updates**

- On connecting, a device gets the whole space with a revision number. Each later change carries the next number. A device that misses one asks for the whole space again.
- Each change locks its space in the database, applies, raises the revision and saves. It is sent out only after it is saved.
- One server process. Running several would need a shared message layer, which is out of scope.

**Data**

| Table | Main fields |
|---|---|
| User, Session, Account | Managed by the login library. Guests are users marked anonymous |
| Space | code, name, host, revision, current entry, state, position, position time, fully remote or not, last active |
| Member | space, user, display name, colour, joined, last seen, removed |
| Entry | space, video id, title, channel, thumbnail, duration, two colours, added by, status (waiting, playing, played, skipped, unplayable), added, details fetched |
| Vote | entry, member (one per pair) |
| SearchCache | query, results, fetched |

Which devices are connected, and which one leads, is kept in the server's memory. After a server restart, devices reconnect and the rules in 7.3 pick the lead again.

Deleting a space deletes everything in it. Guests not seen for 30 days are deleted, and any songs of theirs still listed show no name.

**Accounts and safety**

- Hosts use email and a password of at least 10 characters, with reset by email. Guests give a name of up to 24 characters.
- A guest who later registers keeps their songs and votes.
- Sessions live in secure cookies that page scripts can't read. This replaces the token in browser storage.
- Email addresses are never sent to other members.
- Login and wrong-code attempts are limited by network address. Adding, voting and searching are limited per person, because everyone at a party shares one address.
- The web app and server sit on two subdomains of one domain, so the cookies work in every browser.

**Versions**

| Package | Version | Why not newer |
|---|---|---|
| Node | 26, with 24 supported | |
| Next.js / React | 16.5 / 19.3 | |
| three / React Three Fiber | 0.188 / 9.8 | Fiber needs React below 19.4 |
| Express / Socket.IO | 5.3 / 4.8 | |
| Prisma | 7.10 | The login library supports up to 7 |
| Better Auth | 1.7 | |
| TypeScript | 6.0 | The lint tools need below 6.1 |
| Tailwind | 4.3 | |

## 10. Targets

| What | Target |
|---|---|
| Vote on a phone to change on the stage | under 300 ms on the same network |
| Scan the code to being in the space | under 15 seconds, typing a name included |
| Following speakers | within 1.5 seconds of the lead |
| Stage at Full, 1080p, laptop with built-in graphics | 60 frames a second, never under 45 for long |
| Remote, first load | under 200 KB of compressed script, with no 3D code |
| Stage refreshed mid-song | playing again within 5 seconds of pressing "Play music here" |
| Accessibility | WCAG 2.2 AA. All of it works by keyboard and screen reader |

## 11. Testing

- **Unit:** queue order, playback clock, permissions, link parsing.
- **Integration, on a real Postgres:** every endpoint and live event, including two devices ending the same song, a missed update, a lost room speaker, a stalled lead and three failures in a row.
- **Browser:** a host and two guests in separate browsers, using the fake player, from joining to the third song.
- **Look:** screenshots of the stage at all three levels and of the remote.
- **By hand, before launch:** a real evening's queue of at least 10 songs with real YouTube, one laptop and three phones.
- Checks run on every pull request: types, lint, unit, integration, build, browser.

Each fault found in the current app gets a test that would have caught it.

## 12. Order of work

Each step gets its own build plan and ends with something you can use.

1. **Look prototype.** The jukebox stage and the remote, with sample songs and no server. **You approve the look before anything else is built.**
2. **Foundation.** Project structure, database, accounts, spaces, joining, automated checks, and the first version of the terms and privacy pages, since joining requires agreeing to them. Emails go to a local test mailbox for now.
3. **Live queue.** Search, add, vote, remove and people, live on every screen.
4. **Playback.** Speakers, lead and followers, song changes, errors. The jukebox runs on real data, on a private test address that real phones can reach. The old `frontend` and `backend` folders are removed here.
5. **Launch.** Landing page with the try-it jukebox, final legal pages, accessibility, speed, deployment, and a README that explains the project to someone reading the code.

Work happens on a `revamp` branch in your private repository, so the original code stays on `main` until you merge. The original repository is not touched.

**Needed from you, and when**

| Step | What |
|---|---|
| 3 | A YouTube Data API key, and a request to Google for more daily searches. Google reviews the app first, so it is worth asking early |
| 4 | A domain and a hosting choice |
| 5 | Your friend's agreement to publishing this (section 13), an email-sending account, and the name, contact address and country to put on the privacy and terms pages |

Hosting can be Vercel for the web app plus a container host for the server, or everything on one machine with the included Docker setup.

## 13. Calls to check

1. **Only hosts can skip or choose what plays now.** Today anyone can.
2. **Spotify and custom song titles go.**
3. **If the room screen drops out, the music pauses** and the host is told. A remote friend's device doesn't carry on without the room unless the host says so.
4. **Limits:** 5 waiting songs per guest, 15 minutes per guest song, 50 connected people per space, 30 searches per space per day and 5 per person.
5. **Permission before going public.** The original has no licence, so its author keeps all rights. A private copy to show her is one thing. Before the site or the code is public, get her agreement in writing, agree how she is credited, and add a licence you both accept.

## 14. Left to the builder

Exact geometry, lighting and easing, within section 6 and the approved prototype. Component and file names inside each module. Log format. Wording of messages, kept plain and specific.

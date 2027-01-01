# Blobs

A multiplayer trick-calling card game for phones, built with Next.js and ready to host on Vercel.

Everyone says up front how many tricks they'll win. Then you play it out: follow suit, highest card wins, trumps beat everything. Hit your call exactly and you score it. Miss — over *or* under — and you're blobbed (−1).

## How it plays

- 2–8 players. Create a game, share the 4-letter code (or the invite link) and everyone joins from their own phone.
- Round one deals 7 cards each (fewer with 8 players, so the deck never runs out), then 6, 5 … down to 1. A card is turned up for trumps.
- The player after the dealer calls first; the dealer calls last and **can't make the total equal the number of tricks**.
- Optional, per game: **Blind last call**. In the one-card round everyone calls before seeing their card. The host switches it on in the lobby (or on the setup sheet for a CPU game); it is off by default.
- You must follow suit if you can. The trick winner leads the next one.
- Your device remembers who you are, so refreshing or reopening the link drops you back at the table.

## On a desktop or TV browser

A big screen is The Board and nothing else: whatever address it opens, it shows the shared table, and people play from their phones. Create a table on it (or put up one a phone created with **Show a table by code**), scan the QR code to join, then start, end and replay games from the board. All of it works with a controller, a mouse or the arrow keys. Xbox prompts show by default and PlayStation ones when that's the controller in use.

What counts as a desktop is decided in one place, `isDesktop()` in `lib/padkit/padkit.ts`, from the kind of device and never from a connected controller. Phones, tablets and the Android apps get exactly the pages they always had. The screens are in `components/desktop/` and their styles in `app/desktop.css`, every rule under `html[data-desktop]`.

## Playing against the computer

**Play vs CPU** on the home screen deals you in against three computer players, each set to Easy, Normal or Hard. The game runs entirely in your browser (no server or Redis involved), saves after every move, and can be resumed from the home screen.

The bots only know what a human at the table could: their own hand, the trump, the calls and the cards played so far.

| Level | How it plays |
| --- | --- |
| Easy | Calls from a rough high-card count with some noise, plays sensibly but not carefully, and occasionally throws a random card. |
| Normal | Counts cards and infers who is out of which suit. Estimates each card's chance of winning, calls the number of tricks it's most likely to hit exactly, then plays whichever card gives the best chance of finishing on that number. |
| Hard | For every call and card it considers, deals the unseen cards out at random (respecting known voids), plays the rest of the round against Normal opponents, and picks the option with the best average score. Runs in a Web Worker for about 0.4s per move. |

The AI lives in `lib/ai/` as pure functions and the local game controller is in `lib/solo/`. To check relative strength, run `TOURNAMENT=1 npx vitest run lib/ai/ai.test.ts` (set `GAMES`, `ROWS` and `BUDGET` to taste). In a 120-game run Hard hit its call 64% of the time against three Normal bots (Normal hits about 43%) and won the game 56% of the time, where 25% would be even.

## Running locally

```bash
npm install
npm run dev
```

Open <http://localhost:3000>. With no Redis configured, game state is held in memory, which is fine for one dev server. To test with friends on your network, open `http://<your-ip>:3000` on their phones.

```bash
npm test          # rules engine tests
npm run lint
npm run typecheck
npm run build
```

## Deploying to Vercel

1. Push the repo and import it in Vercel (no build settings needed).
2. Add an environment variable `WEBDIS_URL` pointing at your [Webdis](https://webd.is) instance, e.g. `https://webdis.example.com/`. If it uses HTTP basic auth, also set `WEBDIS_USERNAME` and `WEBDIS_PASSWORD` (sent as the `Authorization` header). Webdis must allow `GET` and `EVAL`.
   If Webdis is behind Cloudflare Access, create a service token and set `CF_ACCESS_CLIENT_ID` and `CF_ACCESS_CLIENT_SECRET`; they are sent as the `CF-Access-Client-Id` / `CF-Access-Client-Secret` headers. `WEBDIS_HEADERS` (a JSON object) can add any other headers.
3. Deploy.

Redis (via Webdis) is required in production: serverless functions don't share memory, so without it players would land on different instances and see different games. Rooms expire 24 hours after their last change.

## How it works

| Piece | Where |
| --- | --- |
| Rules engine: dealing, calling, trick winner, scoring, state machine. Pure functions, no I/O. | `lib/game/` |
| Room storage with optimistic concurrency (Redis Lua compare-and-set over Webdis, or in-memory) | `lib/server/store.ts` |
| API: create / join / poll / act | `app/api/rooms/` |
| Polling + actions hook | `lib/client/useRoom.ts` |
| UI | `components/`, `app/` |
| Sound effects and the mute setting | `lib/client/audio.ts`, `lib/client/settings.ts` |

The original version used Socket.IO and a single in-memory game. Vercel functions can't hold WebSocket connections or share memory, so this version instead stores each room in Redis and clients poll `GET /api/rooms/:code?v=<version>` about once a second. If nothing changed the server answers with a tiny `{ unchanged: true }`. Actions are `POST /api/rooms/:code/action`, validated by the engine, and each player only ever receives their own hand.

The "next round" timer and trick resolution are modelled as game state rather than server timeouts (which can't exist on serverless): a finished trick stays on the table until the winner leads, and the recap advances when everyone taps continue or when its countdown expires.

## Sound

Music and effects are MP3s in `public/audio`, generated with ElevenLabs, played through the Web Audio API (`lib/client/audio.ts`). The Board's own two (`boardTrick`, `boardRound`) are made by `node scripts/make-board-sounds.mjs`. If a file can't be loaded, a short synthesised version of the effect plays instead. Sound starts after the first tap (browsers require a gesture) and is off while the tab is hidden. Music and effects are muted separately in Settings; the choice is kept in local storage.

## Artwork

`public/art` and the app icons were generated locally with mflux (Z-Image Turbo). Blobs, cards, suits and icons are drawn in code (`Avatar`, `PlayingCard`, `Suit`, `Icon`).

## Progress and rewards

Levels, coins, daily gifts, quests and lifetime stats are pure functions in `lib/progress/progress.ts`, kept in the wallet (`lib/cosmetics/wallet.ts`). Signed-in players' wallets live in their Zonto cloud save. Guests' live on the device and are merged into the account when they first sign in.

## Android apps

There are two, built from this one codebase and bundled with Capacitor:

| App | For | What it does | Project |
| --- | --- | --- | --- |
| Blobs (`uk.co.nikorag.blobs`) | Phones and tablets | The whole game. CPU games work offline. | `android/`, `.build/android.yml` |
| Blobs Board (`uk.co.nikorag.blobsboard`) | TVs | Only The Board. Enter a game's code with the remote. Holds no game of its own. | `tv/` |

Both use the API at blobs.nikorag.co.uk, so API changes must stay compatible with released apps. `next.config.ts` lets the apps' origin (`https://localhost`) call it.

```bash
API_BASE_URL=https://blobs.nikorag.co.uk npm run build:android                # web bundle for Blobs, in out/
cd tv && API_BASE_URL=https://blobs.nikorag.co.uk npm run build:android       # web bundle for Blobs Board, in tv/www/
```

`scripts/build-android.mjs` moves the server-only and dynamic routes aside while it builds, then puts them back. The apps use `/room/?code=ABCD` instead of `/room/ABCD`.

Pushing a `v*` tag, or running the **Android release** workflow by hand, builds and signs both through [build-pipeline](https://github.com/Nikorag/build-pipeline). The signing and Amazon secrets are listed in `.env.example`. Store text and images are in `store/amazon/` and `tv/store/amazon/`.

## Playing offline

`public/sw.js` saves the home screen, CPU games, art and audio on the device (production builds only). Online play always uses the network. Bump `PAGES`/`FILES` in that file if the caching rules change.

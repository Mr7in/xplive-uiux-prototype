# xp.live web · developer handoff

Front-end for xp.live: viewer site, creator Studio and admin. React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui. All data is mock data.

# Build this

**Read this part first. It describes the design as it is now (28 Dec 2026).** The iteration notes further down are history. If they say something different, this part is right.

- Live: https://ui.xplive.site
- Design rules (colours, type, spacing, words): [DESIGN.md](DESIGN.md)
- Do **not** build `/glass/`. It is only an experiment and shares no code with this design.
- Studio (`/studio`), Admin (`/admin`) and the control deck (`/control/:handle`) did not change in the 25 Dec redesign.

## 1. Screens

Rule for phones: a list row has one thing to read and one number. Rule for desktop: use the width, with pictures and columns.

| Screen | Route | What it does | Files |
|---|---|---|---|
| Header and left menu | all viewer pages | Header: menu button, logo, search, balance, bell, avatar. No page links. Left menu is the same on every desktop page: Home, Streams, Open predictions, My predictions, then Following and Live now. The menu button collapses it, and the choice is remembered. On phones and tablets the button opens the menu | `layouts/SiteLayout.tsx` (`NAV`, `SideNav`) |
| Home | `/` | One big live stream with its prediction. Chat beside it from 1280 px. Then live streams, open predictions, and categories (from 768 px) | `pages/Home.tsx` |
| Stream | `/:handle` | Video, prediction dock on its bottom edge, creator row, tabs, chat | `pages/Channel.tsx`, `components/StreamChat.tsx` |
| Prediction dock | on Home and Stream | See section 2 | `components/predict.tsx` (`PredictionDock`) |
| Streams | `/browse` | Tabs Live now and Categories, one filter | `pages/Browse.tsx`, `components/LiveGrid.tsx` |
| Category | `/category/:slug` | Name, Follow, live streams, offline creators | `pages/Category.tsx` |
| Open predictions | `/markets` | All open predictions, first to close is first. Picture grid from 768 px, plain list on phones. A tap opens the stream. "Recent results" shows the public results | `pages/Markets.tsx`, `OpenPredictionsList` in `components/predict.tsx` |
| My predictions | `/my-predictions` | Active (groups: Open, Waiting for result, Result is in) and Finished | `components/myPredictions.tsx` |
| One prediction | `/predictions/:id` | Where the money is now, all steps with time, "Challenge this result" | `pages/PredictionDetail.tsx` |
| Wallet | `/wallet` | Balance, Withdraw, Add funds, Pending, History by day, payout address | `pages/Wallet.tsx` |
| Add funds, Withdraw | dialogs | See section 3 | `components/WalletDialogs.tsx` |
| Sign up, Log in | dialog, `/signup`, `/login` | Sign up is one step: username, email, password, 18+. After it, Add funds opens and can be skipped | `components/auth.tsx` |
| Following, Notifications, How it works | `/following`, `/notifications`, `/how-it-works` | Plain pages | `pages/*` |

## 2. How a prediction works

1. The streamer asks a yes or no question and picks how long it is open.
2. The dock shows the question, the time left, and Yes / No with what each side pays.
3. The viewer picks a side, then 5, 10, 25 or 50 USDC, then presses "Predict Yes, win X USDC". Logged out: sign-up opens. Not enough money: the button is "Add funds to predict".
4. The dock says "Prediction placed". **Show this only after the API accepts it.** The prototype shows it at once.
5. The prediction closes. The payout is locked.
6. The streamer or a mod posts Yes or No. No result in 60 minutes: everyone gets a refund.
7. 30 minutes to challenge the result. A challenge stops the payout until an admin decides.
8. Winners are paid.

More rules:

- What a side pays = all money in the pool × 0.96 ÷ money on that side. The fee is 4% (3% platform, 1% streamer).
- Many predictions can be open on one stream. The dock shows them one at a time, with a "Next" button.
- A viewer can predict more than once while it is open. Each one is a separate row.
- Nobody predicted: it just closes. No result and no challenge time.
- There is no AI check in this version, even if old notes and some code talk about it. The small AI badge in "Recent results" (`AiBadge` in `pages/Markets.tsx`) is a leftover. Leave it out.

**The closing line** (`ClosingLine` in `components/xp.tsx`) is the thin line under the video. It gets shorter while a prediction is open, is amber for the last 30 seconds, and turns lime after you predict. Use it only for an open prediction.

## 3. Money

- **Add funds:** first the amount in USDC (10, 25, 50, 100 or other). Then "Card or Apple Pay" or "Deposit in crypto". The user picks USDC, so the payment provider must tell us how many euros to charge.
- **Withdraw:** needs a payout address that the user has verified by signing. The first withdrawal also needs a 6 digit email code, one time only. Minimum 5 USDC. On phones the last step is a slide, on desktop a button.
- The email is **not** checked at sign-up. The backend must check it before the first withdrawal.

## 4. What the backend must give

The names are suggestions. Use what fits our API.

| Need | Used for |
|---|---|
| Live streams: handle, title, category, viewers, picture | Home, Streams, left menu |
| One featured stream (`GET /featured`) | Home |
| Predictions of a stream and all open ones: question, rule, money on each side, `opened_at`, `closes_at`, status | Dock, Open predictions, closing line |
| Place a prediction (`POST /predictions`): accepted or refused, with a reason | Dock |
| My predictions, list and one (`GET /me/positions`, `/me/positions/:id`): side, amount, status, times, payout | My predictions, One prediction |
| Challenge a result | One prediction |
| Recent results: result, who posted it, when it was paid | Open predictions |
| Balance and transactions with status | Header, Wallet |
| Payment provider session and exact price in EUR or USD | Add funds |
| Payout address: save, verify by signature, replace | Wallet |
| Email code: send, check, remember it is confirmed | Withdraw |
| Follow, and go-live alerts on or off for each channel. Following turns alerts on | Stream page bell |
| Sign up with username, email, password, 18+ | Sign up |

**Live events (WebSocket or SSE):** chat message, prediction opened, money on each side changed, prediction closed, result posted, paid, balance changed, stream live or offline.

`opened_at` is needed because the closing line shows how much of the time is left. The prototype guesses it.

## 5. Do not copy from the prototype

- `lib/store.tsx`: all mock data and timers. Its action names show which API calls we need. Demo streams open a new prediction after 20 seconds, and results come by themselves.
- `DEMO_CHALLENGE_MS` in `lib/ledger.ts`: the demo challenge time is 75 seconds. The real one is 30 minutes.
- YouTube videos (`components/LivePlayer.tsx`, `data/videos.ts`): use our own player.
- Email code `246810`, the euro rate, the card fee, the card form and the transaction pages: all fake.
- What is saved in the browser as `xplive.*`. Only the menu choice (`xplive.menu`) and the theme (`xplive.theme`) can stay there.
- Not used any more: `CategoriesMenu` in `SiteLayout.tsx`, `TrustStrip` and `AiCheckProgress` in `components/ai.tsx`, `TrackRecordGrid` in `components/trust.tsx`.

Search for `PLACEHOLDER` in `src` to find every fake part.

Keep `public/licenses/ui-moments.txt` on the live site. The licence of the code in `components/moments.tsx` needs it.

## 6. Not decided or not designed yet

Ask Martin before you build these.

- Which payment provider we use. The prototype says Circle, but this is not final.
- Can one user predict both Yes and No on the same question? Is there a maximum amount?
- A custom amount in the dock. Now there are only four buttons.
- What the user sees if the API refuses a prediction, for example because it closed one second ago.
- ID check and blocked countries. There are no screens for these.

## 7. Good order to build

1. Colours, fonts, header and left menu.
2. Stream page with chat, then the dock.
3. Home, Streams, Open predictions.
4. My predictions and One prediction.
5. Sign up, Wallet, Add funds, Withdraw.

## 8. Changelog

| Date | Commit | Change | Still true? |
|---|---|---|---|
| 28 Dec | this one | "Build this" page and DESIGN.md | Yes |
| 25 Dec | `8091cda` | Iteration 17: one left menu, Home with chat, desktop layouts | Yes |
| 25 Dec | `7fc72b6` | Iteration 16: less on every page | Phones yes. Desktop was changed by 17 |
| 25 Dec | `0aadfb6` | Iteration 15: rolling numbers, copy button, slide to withdraw, email code, alert bell | Yes |
| 25 Dec | `3e2efad` | The word is always "prediction", never "bet" | Yes |
| 25 Dec | `c4669fe` | Iteration 14: prediction dock on the video, closing line | Dock and line yes. Menu, Home and lists were changed by 16 and 17 |
| 23 Dec | `ddb7b72` | Iteration 13: stream first, one-step sign-up, new Add funds | Sign-up and Add funds yes. The rest was changed later |
| Before | | Iterations 2 to 12 | History. Only the control deck and Studio parts are still true |

# Setup and reference

## Run it

```bash
npm install
npm run dev            # http://localhost:5173
npm run build          # production build in dist/
npm run build:preview  # one self-contained HTML file in dist-preview/ (used for the hosted preview)
```

Test accounts (any password of 6+ characters works in the mock):

| Role    | Email                     |
|---------|---------------------------|
| Viewer  | test.viewer@xplive.com    |
| Creator | test.streamer@xplive.com (owns the channel Nordic Slots God) |
| Creator | test.marble@xplive.com (owns Marble Rally, has an open question) |
| Admin   | test.admin@xplive.com     |

## Brand (xp.live CVI · Midnight Contrast)

Tokens live in `src/index.css` (shadcn HSL variables) and `tailwind.config.js` (named brand colours).

| Token | Hex | Use |
|---|---|---|
| background | `#0a0a0a` | page (iteration 2: neutral ground) |
| surface / card | `#131313` | cards, panels |
| surface-2 | `#1c1c1c` | raised, inputs on cards |
| border | `#292929` | dividers |
| neon (primary) | `#c8ff00` | primary actions, focus ring, active nav |
| yes | `#34edc5` (CVI cyan) | YES side everywhere (text darkens to `#097c65` in light mode) |
| no | `#a78bfa` (CVI violet) | NO side everywhere (text `#6a44de` in light mode) |
| live | `#ff4d6d` (CVI coral) | LIVE badges, live dot |
| foreground | `#ffffff` | text |
| label / muted | `#b4b4b4` / `#949494` | secondary / meta text (AA on all surfaces) |

YES/NO are cyan and violet rather than green/red so they stay distinguishable for colour-blind viewers and never collide with the coral LIVE badge. They always carry a text label too.

Light and dark mode: tokens are CSS variables in `src/index.css` (`:root` = light, `.dark` = dark). `src/lib/theme.tsx` holds the toggle (Light / Dark / Match my device, saved per browser); the inline script in `index.html` applies it before first paint. Dark is the default. Brand text accents use `text-neon` (lime in dark, olive `#4a6600` in light for contrast); lime fills use `bg-lime` with `text-lime-ink`. The logo `p` switches to the CVI light-mode violet.

Fonts: Outfit for everything, Space Mono only for figures and hashes. Loaded from Google Fonts in `index.html`.

Logo: `src/components/brand/Logo.tsx` (`Logo` wordmark, `LogoMark` app icon). Favicons, app icons and the link-preview image are in `public/`. Source HTML for the icon and OG image is in `brand/`.

## Money and chain

- Predictions, tips, subscriptions and creator payouts are all in **USDC on Polygon**. Dev/staging uses **Polygon Amoy testnet** (chain 80002); production uses Polygon PoS (chain 137). Config: `src/lib/chain.ts`, switch with `VITE_CHAIN=polygon`.
- Every prediction is an on-chain transaction: it shows as *confirming* until the chain confirms, then the pool updates. Failed answers show as “Not placed, nothing left your balance”. Every row links to the transaction on Polygonscan.
- Wallet (`/wallet`): money only. USDC balance, Add funds, Withdraw, payout address, transactions, tips. The viewer's predictions live on the Predictions page (see "My predictions" below).
  - **Add funds** (`components/WalletDialogs.tsx`): *Connect wallet* (MetaMask, Coinbase Wallet, Rabby, WalletConnect → amount → confirm in wallet → confirmations progress) or *Send manually* (deposit address + QR, network warning, token contract, “I’ve sent it”, recent deposits). Testnet faucet: 10.00 test USDC once a day, hidden on mainnet.
  - **Payout address**: add or use the connected wallet, verify by signing a message, 72-hour hold on replacement.
  - **Withdraw**: verified address only, minimum 5.00 USDC, manual review above 1,000.00 USDC.
- Wire-up: replace the mocked `connectWallet` / `depositFromWallet` / `withdraw` / `predict` in `lib/store.tsx` with wagmi + viem (or your wallet SDK) and your settlement contract calls.

## Images

- Category box art and stream thumbnails load from the Twitch/IGDB image CDN (`static-cdn.jtvnw.net/ttv-boxart/<id>-<w>x<h>.jpg`), the same source xplive.dev uses today. Ids are in `data/categories.ts` (`boxArt`). Check the image licence terms for production use, or swap in your own art.
- Slots has no art on that CDN, so it uses the generated `CoverArt` fallback. Any image that fails to load falls back the same way.
- **Live video (mock):** every channel plays real footage for its category through a YouTube embed (`components/LivePlayer.tsx`, ids in `data/videos.ts`). It autoplays muted with YouTube's own UI hidden; our controls (play/pause, unmute) talk to it over the IFrame API `postMessage` protocol. The video fades in only once it is actually playing, so a blocked or failed embed simply leaves the still frame.
  - Used on: channel player, home featured stream, category page hero (background video), Studio stream preview, and hover previews on stream cards (after ~0.65 s dwell, desktop only).
  - All 40 ids were tested to play inside an embed. Gambling uploads are often age-restricted (embed error 150), so test any replacement.
  - Production: swap the iframe for your HLS player (hls.js / Video.js) and keep the `PlayerHandle` API.
- **Stream thumbnails** are auto-generated frames from those videos (`i.ytimg.com/vi/<id>/hq1|hq2|hq3.jpg`, 25 / 50 / 75 % in), so they look like live preview frames. Past broadcasts and clips use different frames. Falls back to box art, then generated art. Production: live preview frames from the media service.
- The mock footage is credited in the player bar (“Mock footage: <uploader> via YouTube”). It is for review only; remove before launch.
- Profile pictures are DiceBear “Notionists” (CC0), generated locally from the channel handle (`lib/avatar.ts`). Use uploaded profile images in production and keep these as the default.

# History

Old notes, oldest first. Read them only if you want to know why something was done. "Build this" at the top is the design to build.

## Iteration 2 (Userbrain revision 1 fixes)

What changed, mapped to the brief:

- **One dataset.** `data/markets.ts` (open, awaiting, settled history, voided) + positions and ledger in `lib/store.tsx`. Every repeated figure is computed in `lib/ledger.ts`: track record, public ledger, hero proof line, winners, payout times, card market status. The opening balance (82.00 USDC) is the sum of the wallet ledger; every "back to you" is stake × the pool multiplier.
- **Trust (P0):** receipt side sheet (`components/trust.tsx`, from the position card and every wallet row); status steps Submitting > Recorded > Confirmed on Polygon (testnet); header balance animates once; transaction links open an in-prototype explorer preview (`/tx/:hash`, `pages/TxRecord.tsx`) and never a "not found" page; resolution block on every settled question (result, resolved by the creator with time, evidence frame, dispute line, payout); creator track record (channel header + Past questions); public ledger and wall of numbers on `/markets`.
- **Player:** working fullscreen and theatre mode, quality menu shows "Auto" as the only option with the reason, every channel has distinct footage of 6+ minutes with the start point leaving 6 minutes before the end.
- **Comprehension (P1):** stream cards say "Question open · closes in m:ss" or "Next question soon" (or nothing); game filter row and "Open questions only" toggle (`components/LiveGrid.tsx`); channel rail tabs Live question / Past questions / Chat with a designed empty state; itemised ticket with flashing estimate and "was" value; a ticket whose question closes stays, read-only; `/how-it-works` page.
- **Demo loop:** other viewers keep joining open questions (pools and estimates move). A question that closes during the demo is resolved by its creator 40 s later and paid 5 s after that, so a tester can follow one prediction from ticket to "back to you". Iron Ines closes about 40 s after load: good for testing the closed-ticket state.
- **Design rules:** neutral black ground, Outfit everywhere (Space Mono for figures), lime only on the primary action, the user's own position and positive figures; no gradients, glass or uppercase eyebrows on viewer screens; header nav Browse / Predictions / How it works; outlined Log in beside filled Sign up; full-screen phone menu.

## Streamer companion app

Second-screen controls for the streamer who asked the question, so they can run it from a phone, tablet or second monitor while the game is full screen.

- **Link per channel:** `/control/:handle` (hosted: `ui.xplive.site/#/control/nordic-slots-god`). Only the channel owner's credentials unlock it; any other account gets "This account doesn't own <channel>". Production: `xp.live/control/<handle>` with BrowserRouter.
- **Screens** (`pages/companion/Companion.tsx`): login, Ask (saved quick questions, write a new one, 1/2/5/10 min), Live (big countdown, pools, +30s / +1m / +5m, hold to close, void), Results (big YES / NO hold buttons with pool and viewer counts, auto-clipped evidence, void with reason, auto-void countdown), Recent results, lock screen.
- **Safety:** settle, void and close need a press and hold (Short / Normal / Long, per device). When a question closes the phone vibrates and jumps to Results. Screen Wake Lock keeps the screen on. Desktop hotkeys: hold Y / N to settle the oldest question, C to close.
- **Phone:** tabs Ask/Live, Results, Recent. **Tablet / monitor (768 px and up):** Live and Results side by side.
- **Studio > Companion app** (`pages/studio/Companion.tsx`): link with copy and QR, logged-in devices with log out, quick question editor (feeds the companion), "Built for mid-game" notes. A promo strip links to it from the Live dashboard and Predictions.
- **Sync:** question actions (create, close, extend, settle, void, saved questions) go through `sync()` in `lib/store.tsx` and are mirrored to every open tab with `BroadcastChannel`, so Studio in one window and the companion in another stay in step. Swap for the realtime API.

## Auto-clipped evidence

The creator only says whether it happened. xp.live makes the evidence clip itself.

- **Flow:** hold YES or NO (companion Results, or Studio › Propose result → Confirm) → modal *"Please wait while the evidence clip is created"* (`components/EvidenceClip.tsx`): stream preview with scan line, progress bar with seconds left, steps *Scanning the stream (opened → tap) > Found the moment > Cutting the clip > Attaching it to your result*. When it's ready the result posts with the clip attached. *Stop, don't settle yet* (or X / Esc) cancels and leaves the question waiting; nothing is settled. Void never waits for a clip.
- **Tied to the question length** (`lib/autoclip.ts`, `clipPlan`). Extensions (+30s / +1m / +5m) count towards the length.

  | Open for | Clip | Wait (demo) |
  |---|---|---|
  | up to 1 min | 30 s | ~6 s |
  | up to 2 min | 45 s | ~9 s |
  | up to 5 min | 90 s | ~14 s |
  | up to 10 min | 2 min | ~20 s |
  | longer | 3 min | ~28 s |

- **Data:** `Market.durationSec`, `Market.openedAt`, `Market.clip` (`moment`, `start`, `end`, `sec`, `scannedFrom`, `scannedTo`). `proposeResult(id, result, note, clip)` stores the clip and sets `clipAt` to the moment; it syncs to other tabs like every other question action.
- **Viewers:** the resolution block shows *Watch 45 s clip at 1:10:38*; the evidence dialog says it was clipped automatically and shows the range. Demo auto-resolved questions get clips too. Older seed results keep their single frame.
- Manual evidence type and "Mark now" are gone from the companion and Studio.

## Placeholder register

Search the code for `PLACEHOLDER:` to find each one.

| Placeholder in the mock | Where | Real system it stands for |
|---|---|---|
| Mock dataset (channels, questions, positions, wallet) | `data/*`, `lib/store.tsx` | Platform API and database |
| Channel footage (YouTube embeds) | `data/videos.ts`, `components/LivePlayer.tsx` | Live stream ingest and player (Mux / HLS) |
| Market state per channel (open / soon / none) | `lib/ledger.ts` `channelState` | Creator question lifecycle |
| Pool movement and payout estimates | `lib/store.tsx` tick effect | Pool pricing engine, updated as stakes arrive |
| Submitting > Recorded > Confirmed | `lib/store.tsx` `predict` | Transaction submission and chain confirmation events |
| Tx hashes and explorer preview page | `pages/TxRecord.tsx`, `TxLink` | Real hashes on Polygon Amoy, linked to amoy.polygonscan.com (only hashes that exist) |
| Resolution block, evidence frame | `components/trust.tsx` | Creator resolution flow with evidence capture from the stream |
| Dispute line (2 h window, 5 USDC bond) | `lib/ledger.ts` `disputeLine` | Dispute rule and flow (rule still to be decided) |
| Creator track record | `lib/ledger.ts` `trackRecord` | Aggregates from settled questions |
| Public ledger, hero proof line | `lib/ledger.ts` `ledgerStats` | Aggregates from settled questions and payouts |
| Auto-resolution of questions closing in the demo | `lib/store.tsx` | Creator resolution in Studio |
| "How payouts work" copy | `pages/HowItWorks.tsx` | Final approved copy for custody, withdrawals, resolution |
| Notify me toast | `pages/Channel.tsx` | Notification service (push or email) |
| Wallet balance | `lib/store.tsx` | Balance from chain or custodial ledger |
| Cross-tab question sync (BroadcastChannel) | `lib/store.tsx` `sync` | Realtime channel (WebSocket / SSE) for creator actions |
| Companion quick questions, devices | `data/companion.ts` | Saved questions API, companion sessions from the auth service |
| Auto-clipper (scan, moment detection, clip render, wait times) | `lib/autoclip.ts`, `components/EvidenceClip.tsx` | Clip service on the stream DVR/VOD: progress events, detected moment, clip URL on the media CDN; failure/retry state still to design |
| Companion owner check | `pages/companion/Companion.tsx` | Auth scoped to the channel (owner, later mods) |

## Structure

```
src/
  components/ui/        shadcn/ui primitives (button, card, dialog, tabs, table, select…)
  components/brand/     Logo, CoverArt (generated placeholder art for categories/thumbnails)
  components/xp.tsx     product components: StreamCard, CategoryCard, MarketCard, SplitBar, Stat…
  components/PredictPanel.tsx   the YES/NO prediction slip (viewer)
  components/auth.tsx   login/sign-up dialog, useRequireAuth guard
  components/Inbox.tsx, SupportCenter.tsx   shared by viewer and creator
  layouts/              SiteLayout (viewer), ConsoleLayout (shared shell), StudioLayout, AdminLayout
  pages/                viewer pages
  pages/studio/         Creator Studio
  pages/admin/          Admin console
  data/                 mock data: 20 categories, 40 streamers, 30 markets, studio + admin fixtures
  lib/store.tsx         in-memory app state + actions (replace with API calls / React Query)
  lib/meta.ts           per-page title + link-preview tags
```

## Mock data

- 20 categories (`data/categories.ts`): 11 games, 3 casino, 4 IRL, 2 sports.
- 40 streamers (`data/streamers.ts`), exactly 2 per category, with bio, schedule, language, followers, live status.
- 30 markets (`data/markets.ts`), one per streamer for 30 of the 40:
  - 10 open (voting active, live countdown that closes them automatically),
  - 5 awaiting result (closed, creator must propose the outcome),
  - 10 settled (one has an open dispute for the admin review flow),
  - 5 voided (with reasons).

## Routes

Viewer: `/`, `/browse`, `/how-it-works`, `/tx/:hash` (explorer preview), `/category/:slug`, `/markets` (Predictions: My predictions + All questions), `/predictions/:id` (one of my predictions), `/:handle` (channel + predict + chat), `/following`, `/wallet`, `/notifications`, `/messages`, `/settings`, `/search`, `/support`, `/history`, `/legal/:doc`, `/login`, `/signup`.

Companion: `/control/:handle`.

Creator Studio (`/studio`): live dashboard, stream setup, predictions, companion app, My questions overview and propose result (`/studio/predictions/:id/result`, `?r=YES|NO|VOID` preselects), past streams, clips, analytics, activity feed, alerts, channel points, raids, hype trains, subscriptions, followers, moderators, bans, AutoMod, chat commands, chat triggers, emotes, badges, earnings & payouts, sponsorships, channel settings, messages, support.

Admin (`/admin`): overview, all questions, question review/dispute decision (`/admin/markets/:id`), disputes, platform controls, referral programme, reports, sanctions, appeals, emote review, badge review, users, user detail, channels, reserved handles, categories, payouts, deposit & withdrawal issues, revenue splits, limits & fees, treasury & on-chain, support queue, audit log, stream health.

## Product rules encoded in the UI

- Questions have exactly two outcomes, YES and NO. There is no outcome text field (`AskQuestion` in `pages/studio/Predictions.tsx`).
- Several questions can be open on a channel at once (iteration 7). Each is its own card.
- Creators post results in two taps on the control deck: Yes / No, then confirm. "Can't be answered" cancels the question and refunds everyone.
- Unresolved questions auto-void after 60 minutes (shown to creators and admins).
- After a result is posted there is a 30-minute challenge period. Winners are paid when it ends. A challenge holds payouts until an admin decides (uphold, overturn, void) with a mandatory reason.
- A question nobody answered is finished the moment answers close: no result is asked for and there is no challenge period.
- Every irreversible admin action asks for a reason that goes to the audit log (`ReasonDialog`).
- Predictions, tips, subscriptions and payouts use USDC on Polygon (Amoy testnet in dev). Predictions are 18+.
- Chat text is sanitised (`sanitizeChat` strips Zalgo marks and caps length) and clamped (`.chat-safe`) so it can’t break layout.

## Wiring to the backend

1. Replace `lib/store.tsx` actions with API calls (React Query or similar). The action names map 1:1 to endpoints: `predict`, `createMarket`, `closeMarket`, `extendMarket`, `proposeResult`, `adminDecide`, `toggleFollow`, `signIn`, `signOut`.
2. Replace `data/*` imports with queries. Types (`Market`, `Streamer`, `Category`) are the contract the components expect.
3. Swap `CoverArt` thumbnails for live thumbnails / box art from the media service; keep `CoverArt` as the fallback.
4. Swap `HashRouter` for `BrowserRouter` and serve `index.html` for unknown paths.
5. Link previews: `usePageMeta` updates tags client-side. Crawlers don’t run JS, so render `og:title`, `og:description` and `og:image` server-side per route (channel pages should use the channel name and live title). `public/og-image.png` is the default image.
6. Countdown timers are client-side for the mock; drive them from server `closesAt` timestamps in production.

## Iteration 3: streaming first, decluttered (Nov 2026)

- **Home:** the "Predict live streams" hero, its description and buttons are gone. Desktop shows a small "Live streams" heading with one line; phones open straight on the featured stream (heading kept for screen readers). Proof stats moved off the home page (they live on `/markets`).
- **Chat first:** the rail beside the stream (home and channel) opens on **Chat**. The open question is pinned at the top of chat (`components/StreamChat.tsx`, `PinnedQuestion`); tapping it opens the Question tab. Channel tabs: Chat / Live question / Past questions.
- **Phone header:** menu, logo, search, wallet balance, avatar. Notifications and messages moved into the menu; the theme picker lives in Settings > Profile > Appearance (a dot on the menu icon flags unread notifications). Header is 56 px on phones.
- **Phone home:** edge-to-edge video first, one-line open question under it, followed channels as an avatar row, 4 live channels, 3 predictions. Categories, Closing soon, Just settled, creator suggestions and offline follows are desktop only.
- **Phone channel:** edge-to-edge player that sticks under the header while you scroll chat; compact channel header (share moves into the "more" menu).
- **Live grid:** "Open questions only" is off by default and hidden on phones.

## Iteration 4: settled by creator, double-checked by AI + fiat top-ups (Nov 2026)

Synthetic-user feedback on iteration 3: viewers didn't trust a creator settling their own question alone, and crypto-only funding felt unreal. AI can't cover every category yet, so the model is: **the creator (or a channel mod) settles, AI always double-checks, the system pays.**

- **Flow:** creator or mod holds YES / NO > evidence clip attached > `aiCheck: "checking"` (payout held) > AI matches the clip to the rule > `aiCheck: "passed"` > xp.live pays winners. Demo: a question closing in the session is settled 25 s later, checked for 12 s, paid 3 s after. **AI flag:** if the AI can't match the result to the rule (`aiCheck: "flagged"`, `aiFlag.reason`), the payout is held. Viewers see "Held for review" with the AI's reason and what happens next; the creator gets a "Held for review" card in Studio > Predictions with an optional note for the reviewer (`noteOnFlag`), and a line in the companion's Recent results; admins see it in the overview queue, Disputes and AI flags, and the question page, where their decision clears the flag and pays out. Seed: `m-0950` on Nordic Slots God.
- **Trustmark** (`components/ai.tsx`): `AiBadge` ("Checked by AI" / "AI checking"), `TrustStrip` on the ticket above Confirm ("Settled by <creator> or a mod · Double-checked by AI before payout"), `AiCheckProgress` on fresh results. Also on market cards, pinned chat question, ledger ("Settled by" creator or mod + AI badge), footer.
- **Creator side:** Ask a question, Needs your result, Propose result and the companion app all say "You or a mod settle it, AI double-checks it" and show the AI check after settling. Seed data has two mod-settled results (`settledByMod`).
- **How it works** (`pages/HowItWorks.tsx`): 8 short steps, each with a picture built from real UI slices (ask, pick, settle, AI check with scan line, payout, dispute, add funds, withdraw).
- **Fiat top-ups through Circle** (`WalletDialogs.tsx`, `FiatTab`): Add funds opens on Card & Pay (Apple Pay, Google Pay, card), EUR/USD, quote, payment step, then Payment approved > Circle converts to USDC > credited. Store action `buyWithFiat`.

| Placeholder | Where | Real system |
|---|---|---|
| AI check (clip + rule > match / flag) | `components/ai.tsx`, `lib/store.tsx` tick | AI verification service; cost and scope still to agree |
| Fiat quote, fee (1.5%), rate, limits (5 to 1,000) | `WalletDialogs.tsx` `fiatQuote` | Circle on-ramp quote, session, KYC and settlement webhook |


## Iteration 5: My predictions (Dec 2026)

Viewers had to dig into Wallet > Predictions to find what happened to a prediction after it settled. Predictions now have their own home, modelled on the Kalshi and Polymarket portfolio pattern (money summary on top, positions grouped by state, one page per position).

- **Predictions page (`/markets`, `pages/Markets.tsx`).** Logged in, it opens on **My predictions**; the public questions and ledger moved to the **All questions** tab (`?view=all`). Logged out, it shows All questions only, as before. `/predictions` is an alias.
- **My predictions (`components/myPredictions.tsx`):**
  - Money strip: In your wallet · In open questions · Locked, waiting on a result · Net from finished.
  - Three groups (`groupOf`), deep-linkable with `?group=`:
    - **Active:** voting open.
    - **Waiting:** voting closed and money locked: waiting for the creator, AI checking, on hold (AI flag or dispute), or won and paying.
    - **Done:** money has moved: won and paid, lost, refunded (voided), not placed.
  - Done has filters All / Won / Lost / Refunded. Each row shows pick, stake, creator, a plain status line (`statusText`) and one money figure.
- **Prediction page (`/predictions/:id`, `pages/PredictionDetail.tsx`, id = position id):**
  - Headline status plus one sentence on where the money is right now (`whereIsMyMoney`), and the figures: pick, stake, back, profit.
  - Timeline "What happened": placed (stake tx) > voting closes > result posted > AI check > dispute (if any) > paid / refunded / no payout (payout or refund tx). Step states: done, now, next, on hold, stop.
  - Dispute action (moved here from Wallet) while the 2-hour window is open.
  - "How it was settled" resolution block.
- **Entry points:** the header "Predictions", the avatar menu "My predictions", the receipt sheet's "See full details", stake/payout/refund rows in Wallet > Transactions, and "View prediction" on the explorer preview.
- **Wallet** is now money only. Its "in open predictions" figure uses the same grouping as My predictions, so both pages show the same amount.

| Placeholder | Where | Real system |
|---|---|---|
| Positions with market state | `useMyRows` in `components/myPredictions.tsx` | `GET /me/positions` (position + market status, result, AI check, dispute, paid time) |
| Prediction timeline | `pages/PredictionDetail.tsx` | `GET /me/positions/:id` with lifecycle event times and related wallet transactions (stake, payout, refund hashes) |
| Money strip totals | `MyPredictions` | Aggregates from the same endpoint; wallet balance from the wallet ledger |

## Iteration 6: creator result tasks (Dec 2026)

Posting a result was hidden: the creator had to find the question on their channel or in Studio. Now a closed question is a **task**: "Your result is needed", with a countdown to the 60-minute auto-void, shown everywhere the creator is.

- **Task model (`components/creatorTasks.tsx`, `useCreatorTasks`, `taskGroup`):**
  - **To do:** voting closed (`awaiting`); the creator must post YES / NO / Void. Deadline = closed + 60 min (`resultDeadline`).
  - **Running:** voting open; turns into To do when it closes.
  - **In review:** result posted, xp.live is busy: AI checking, AI flag (held, optional note to the reviewer), dispute, or paying winners.
  - **Done:** winners paid, or voided and refunded.
- **"Do it now" card (`ResultTask`):** question, closed time, viewers and pool waiting, countdown, and three big buttons, YES / NO / Void. Each opens `/studio/predictions/:id/result?r=YES|NO|VOID` with that pick already selected, then continues to the existing evidence clip, confirm, AI check and payout. After posting, "Next result to post" jumps to the next task.
- **Where the creator sees it:**
  - **Banner** (`CreatorTaskBanner`): sticky under the site header, and at the top of Studio, while any result is due. It shows the countdown and a "Post result" button.
  - **Toast** (`CreatorTaskWatcher`): fires the moment one of their questions closes, with a "Post result" action.
  - **Bell + Notifications page:** an "Action needed" item per task (stays unread until done), plus AI flag, dispute and "winners paid" items. A "To do" filter on `/notifications`. The bell is now in the Studio header too.
  - **Channel page, owner view:** the rail tab becomes "Your question", opens automatically when a result is due, and shows the task cards and the running-question controls instead of the viewer ticket.
  - **Predictions page:** creators get a **My questions** tab (default for creators, `?view=questions&tab=todo|running|review|done`).
  - **Studio > My questions** (was Predictions): the same overview, with results-to-post above the Ask form when any are due. The AI-flag note form sits under In review.
- **Overview strip:** Results to post · Running · Your fees from paid questions · Your typical time to post (median, closed to result).
- **Demo:** log in as `test.streamer@xplive.com`. One result is due (`m-1011`), one question is running (`m-1031`, closes about 95 s after load and turns into a second task with a toast), one is held by an AI flag (`m-0950`), and two are paid.

| Placeholder | Where | Real system |
|---|---|---|
| Creator's questions by state | `useCreatorTasks` | `GET /creator/questions` with status, closedAt, result, AI check, dispute, paidAt |
| Toast + banner when a question closes | `CreatorTaskWatcher`, `CreatorTaskBanner` | Websocket / push event `question.closed` to the creator (and mods); also a mobile push via the companion app |
| Task notifications | `useCreatorNotifications` | Notification service; task items resolve when the result is posted or the question auto-voids |
| 60-min auto-void | `AUTO_VOID_MS` (display only in the mock) | Backend job that voids and refunds unresolved questions |


## Iteration 7: one timeline, one control deck (Dec 2026)

Source: the team test of 18 Dec 2026 on production (Martin streaming Battlefield 6, Roman and Igor as viewers), 24 feedback items. Two things came out of it:

- **Streamer:** with the game, xp.live and the phone companion open at once, it was never clear what to do next or where to click, least of all when a question closed.
- **Viewer:** questions were split over "Live question", "Past questions" and Chat, live ones sat under "Past questions", and the status of a prediction was hard to follow.

Iteration 7 answers both with the same idea: **a question has one life, shown the same way everywhere.**

`Open > Closed > Result > Paid` (plus cancelled). The stage comes from one function, `stageOf()` in `lib/ledger.ts`. Every screen uses it, so a question never has two statuses.

### Settlement now matches production

- Creator posts the result > **30-minute challenge period** > winners paid. No AI check, no evidence-clip wait.
- `CHALLENGE_MIN = 30` and `challengeEnds(m)` in `lib/ledger.ts`. Results posted during a demo session use a 75-second period (`DEMO_CHALLENGE_MS`) so a tester can follow one prediction to the payout.
- A question with no answers is finished when answers close (`closeNow` in `lib/store.tsx`, as XP-854).
- The AI trustmark is switched off in `components/ai.tsx` (the components stay, so it can come back). The auto-clip dialog, the old result page (`/studio/predictions/:id/result`) and hold-to-confirm are removed.
- All times are the viewer's local time in 24 h, from `clock()` / `when()` in `lib/ledger.ts`. Do not format times anywhere else.

### Viewer: the channel rail (`pages/Channel.tsx`, `components/QuestionTimeline.tsx`)

- Two tabs: **Chat** and **Questions** (was Chat / Live question / Past questions). The Questions tab shows the number of open questions.
- Questions is one timeline: **Open now** > **Waiting for the result** > **Result posted, not final yet** > **Finished**.
- **Several open questions**: each is a compact card with countdown, pool, people in and what Yes and No pay. Tapping Yes or No opens the full ticket in place with that side picked (`PredictPanel` with `embedded` and `initialSide`).
- **My prediction on the channel**: every question I answered shows "You: YES 5.00 · winning · 11.53 back if the result stands" on its row.
- **Short progress bar** on every closed question (`StageBar` in `components/trust.tsx`). Tapping a row shows details first; "Challenge it" is the last line.
- Chat pins the open questions on top ("3 questions open · next closes in 0:25", `PinnedQuestions` in `components/StreamChat.tsx`).
- Chat has a default emote set, so the picker is never empty.

### Viewer: money

- A prediction is **Winning / Losing** during the challenge period, with the amount it pays and the time it becomes final (`positionOutcome` in `components/trust.tsx`). It is no longer "In play".
- Receipt sheet, My predictions rows and `/predictions/:id` all show "Final at 12:27 · 22 min left" and "Back if the result stands".
- `/predictions/:id`: steps are placed > answers closed > result posted > challenge period > paid. The challenge action is at the bottom.
- Wallet (`pages/Wallet.tsx`): balance in one compact band, transactions directly under it. Payout address is folded into one line. The empty "My withdrawals" box and the "Tips sent" tab are gone (Tips is a filter).

### Streamer: the control deck (`/control/:handle`, `components/deck.tsx`, `pages/companion/Companion.tsx`)

One screen, the same on a phone and a second monitor. It replaces the companion app.

- **Now strip** (`NowStrip`), always on top, says the one thing to do: "Post the result", "2 questions open, nothing to do until answers close" or "Nothing running, ask your next question".
- **Three lanes** (`DeckBoard`), a question moves left to right:
  - **Ask** (`AskBox`): type, pick how long, "Check and go live". The check step shows the question once more, because a live question cannot be edited. Saved questions fill the box in one tap.
  - **Open now** (`OpenCard`): countdown, split, people in, Stop answers, +1 min. A question with no answers yet has "Typo? Close and ask again", which closes it and puts the text back in the Ask box.
  - **Results**: `ResultCard` for each closed question (Yes / No, then confirm; "Can't be answered" with a reason), then posted results with the time they become final, then finished ones with the creator's fee.
- Chat is beside the lanes on a wide screen and behind a Questions / Chat switch on a phone.
- When answers close, the phone buzzes and the result card comes to the top.
- **One place to run questions.** The channel page (owner view, "Your questions" tab) and Studio > My questions show the same lanes with the same components. The site banner and toasts link to the deck. Studio > Control deck keeps the link, QR, devices and saved questions.

### Sign-up (`components/auth.tsx`)

1. Email, password, 18+ and terms. No "Name" field.
2. "Almost there. Check your email." with the address and what to do.
3. "How should people see you?": display name and username, each explained.

Settings > Notifications has two creator switches: "Email me when a result is needed" and "No result emails while I'm live".

### Feedback items and where they are answered

| # | Item | Answer |
|---|---|---|
| 1, 6 | "Name" at sign-up, username only later | Sign-up steps 1 and 3 |
| 2 | "Check your email" wording | Sign-up step 2 |
| 3, 4 | Sender "noreply", email branding | Not in the prototype (email template). Sender name should be "xp.live". XP-853 |
| 5 | Typo in a live question | Check step before going live; "Close and ask again" while nobody has answered; "Can't be answered" after |
| 7 | Dispute period with no answers | Question finishes at close. Still open: questions where everyone picks the same side |
| 8 | Wallet takes a minute to create | Not in the prototype. Suggestion: create the wallet at first intent (opening Wallet or tapping Yes / No), not at sign-up |
| 9 | "Send" should be "Deposit" | Already "Deposit" here. XP-855 |
| 10 | Receipt says "In play" | Winning / Losing, expected amount, "Final at" time |
| 11 | My prediction on the channel page | "You:" line on every question in the timeline |
| 12 | Late prompt to settle | Result card appears the moment answers close. Needs one realtime event in the build |
| 13 | No emotes | Default emote set |
| 14 | Two time zones on one page | One time helper, local time |
| 15, 20, 21 | Only one question visible; live ones under Past | All open questions in "Open now" |
| 16 | Wallet empty space | Compact balance, transactions first |
| 17 | Live question tab 30 s behind the dot | One list. In the build, the tab count, the chat pin and the list must update from the same event |
| 18 | Needs a timeline | The Questions timeline and the deck lanes |
| 19 | Streamer can't ask from the channel page | Ask box in the owner's rail |
| 22 | Details before dispute | Details first, challenge last |
| 23 | Short progress bar | `StageBar` |
| 24 | Reminder emails after settling | Two switches in Settings. In the build, never send once the result is posted |

### Demo

- Viewer (`test.viewer@xplive.com`): open **Marble Rally**. It has two open questions, one waiting for a result, one in its challenge period (the viewer is winning) and finished ones.
- Streamer (`test.streamer@xplive.com`): open `/#/control/nordic-slots-god`. One result is due, two questions are open, one result is in its challenge period.
- To follow a prediction to the payout: as the viewer, answer on **Iron Ines** (closes about 40 s after load). The result is posted 25 s later and paid 75 s after that.

| Placeholder | Where | Real system |
|---|---|---|
| Question stages and times | `stageOf`, `challengeEnds`, `resultDue` in `lib/ledger.ts` | Question lifecycle from the API, with close, result, challenge-end and paid times |
| One event per stage change | `QuestionTimeline`, `PinnedQuestions`, `NowStrip` | Realtime channel. The tab count, chat pin, timeline and deck update from the same event |
| Demo challenge period (75 s) | `DEMO_CHALLENGE_MS` | Per-question challenge period from the contract |
| Empty question closes at once | `closeNow` in `lib/store.tsx` | Contract path for a question with no entries (XP-854) |
| Ask, stop answers, post result, cancel | `components/deck.tsx` | Creator question API |
| Default emotes | `EMOTES` in `components/StreamChat.tsx` | Global and channel emotes |
| Sign-up steps | `components/auth.tsx` | Auth API, verification email, profile |
| Result reminder switches | `pages/Settings.tsx` | Notification preferences |


## Iteration 8: declutter (22 Dec 2026)

Feedback on iteration 7: too much on screen, the same fact written twice, no air, nothing stands out at a glance.
Rule for this pass and for anything added later: **each fact is on screen once, each screen has one loud thing, and states are shown by position and a short status, not explained in sentences.**

What changed (structure and flows from iteration 7 are unchanged):

- **Control deck** (`components/deck.tsx`, `/control/:handle`): the "what to do now" strip is gone. A result that is needed is a full-width card on top of the board with Yes / No on it, and it is the only highlighted thing; while it shows, the Ask button is secondary. Ask box: input, one row of durations, Ask. Saved questions are folded. Open cards: question, clock, split, people in, two buttons. Posted results are one line each (`Yes · final 13:10`); finished ones are folded under "Finished".
- **Viewer rail** (`components/QuestionTimeline.tsx`): three groups, Open, Waiting, Finished (folded). No spine, dots, hints or progress bars in rows. A row is the question plus one status on the right (`Result by 13:53`, `Yes · final 13:17`); the viewer's own prediction is the only second line (`You: Yes 5.00 → 11.53`). The four-step bar and resolution details open on tap.
- **Ticket** (`components/PredictPanel.tsx`): side, stake chips (custom amount behind "Other"), one line "If No wins, you get X", one button. The nine-row summary, pool breakdown, trust paragraph and network line are removed.
- **My predictions** (`components/myPredictions.tsx`): four figures without sublines; a row is question, creator, one status, one money figure.
- Track-record line removed from the channel header and the rail (the `TrackRecordGrid` component is kept but not shown anywhere now). Footer legal text is one line.

Removed copy still matters for production in two places: the rule that an unanswered question is refunded after 60 minutes, and the 30-minute challenge period. Both now live on How it works and on the prediction page, not on every card.


## Iteration 9: predictions rebuilt from scratch (22 Dec 2026)

Iterations 7 and 8 were still too hard to grasp. The prediction UI was thrown away and rebuilt around the
simplest model there is (think Polymarket): **a question, the odds, Yes or No, then your list and your history.**
Studio, the brand and everything outside predictions are unchanged. Sections above that describe lanes, a
timeline rail, a "Questions" tab or a ticket are history; this section is the spec.

### Viewer (`components/predict.tsx`)

- Questions are cards **pinned on top of chat**. No tabs, no groups, no progress bars. No card when nothing is open.
- Open question: the question, time left, `Yes ×1.55` / `No ×2.53`. Tap a side, tap a stake (1, 5, 10, 25, 50), tap `Predict Yes · win 15.48`. Three taps.
- After predicting, the same card shows one line: `Yes 10.00 → 15.48`, then `· waiting for result`, then `You won 15.48 · paid at 13:50` or `No won · you lost 10.00`. The card links to the prediction page.
- A closed question stays on the channel only for people who predicted on it, and only until 10 minutes after it is paid (`LINGER_MS`).
- Left out on purpose, to decide before production: custom stake amount, adding to an existing prediction, "notify me", the rule text on the card. The 30-minute challenge period is only visible as "paid at HH:MM" here; challenging happens on the prediction page.

### My predictions (`pages/Markets.tsx`, `components/myPredictions.tsx`)

- `/markets` logged in: three pills, **Active, Finished, Transactions**, one list. No summary strip (balance is in the top bar).
- A row: question, creator, one status, `Yes 5.00 → 11.53` (or `+6.53` / `−5.00` when finished).
- Open questions from all channels are behind one link (`?view=all`): a grid of cards plus recent results. Logged out, that is the page.
- The creator's "My questions" tab is gone from this page; creators use the control deck.

### Streamer (`components/deck.tsx`, `/control/:handle`)

- **One bar to ask**: mic, text field, duration, `Go live`. The mic uses the browser's speech recognition when available and otherwise types out a saved question (emulated). Saved questions drop down when the empty field is focused.
- **One list** of the creator's questions; each row carries its one action:
  - open: `31% yes · 141 in`, countdown, `Stop`
  - answers closed (highlighted, always first): "What happened?" with `Yes` / `No` / `Cancel`, then a confirm tap (`Post Yes`)
  - result posted: `Yes · final 13:10`
  - finished: folded under "Finished"
- The same component is on the full-screen control deck (phone and second monitor, chat beside it), in Studio and on top of chat on the creator's own channel page.
- Removed: the three lanes, the check step before going live (you read the text in the bar before tapping Go live), `+1 min`, the list of cancel reasons, pool amounts. A wrong question is fixed with `Stop` (nobody answered: it just closes) or `Stop` then `Cancel` (everyone refunded).

### Files

- New: `components/predict.tsx`. Rewritten: `components/deck.tsx`, `pages/Markets.tsx`, `components/myPredictions.tsx` (list part), `MarketCard` in `components/xp.tsx`.
- Deleted: `components/QuestionTimeline.tsx`, `components/PredictPanel.tsx`, the pinned-question strip in `StreamChat.tsx`.
- Unchanged: store, ledger, stages (`stageOf`), settlement rules, sign-up, wallet, Studio.


## Iteration 10: predictions live in the chat timeline (22 Dec 2026)

Still simpler than iteration 9: there is **no questions panel at all**. Everything about a question is a
message in the stream's chat, in the order it happened. This replaces "cards pinned on top of chat" from
iteration 9; the card itself, My predictions and the ask bar are unchanged.

### What appears in chat (`components/StreamChat.tsx`, `EventLine`)

| Event | Viewer sees | Creator sees |
|---|---|---|
| Question asked | "{Creator} asks" + the question, time left, `Yes ×1.55` / `No ×2.53`. Tap side, tap stake, tap `Predict`. | The question with `31% yes · 141 in`, countdown, `Stop` |
| A viewer predicts | Own: "You predicted · question" + `Yes 10.00 → 15.48` (links to the prediction page). Others: a small "name predicted Yes" line now and then. | The small lines |
| Answers closed | "Answers closed · question" | "What happened?" + `Yes` / `No` / `Cancel`, then a confirm tap |
| Result posted | "Result · question" + `Yes won`, or your own line: `You won 15.48 · paid at 13:50` / `No won · you lost 10.00` | "Result · question" + `Yes won` |
| Paid | `+15.48 USDC paid to you` (winners only) | nothing |

Rules:

- Entries are history: they stay where they happened. A question you answered becomes "{Creator} asked: ..." and your prediction is a new line at the bottom.
- An entry that still needs you (viewer: an open question you have not answered; creator: an open question or a result to post) is **repeated at the top of chat only while its own line is scrolled out of view**, and disappears from there the moment you act on it. Nothing else is ever pinned.
- Chat does not auto-scroll while the pointer is over it or for 6 seconds after a tap, so buttons don't move under a finger.
- On first load the timeline is seeded with the last two results, anything waiting on you, and the open questions at the bottom.

### Control deck (`pages/companion/Companion.tsx`)

One column, same on phone and monitor: the ask bar (mic, text, duration, `Go live`), then the chat timeline. No list, no Questions/Chat switch. The creator's own channel page is the same: ask bar on top of chat. The list view of all questions (with Finished) still exists in Studio under My questions.

### For production

- These are chat events: `question.asked`, `prediction.placed`, `question.closed`, `question.resolved`, `prediction.paid`, delivered on the same realtime channel as chat messages, each carrying the question id. The client renders them from live question state, so an old entry never shows stale odds.
- "name predicted Yes" lines are simulated here. In production decide whether to show them at all, sample them, or batch them ("24 people predicted Yes"); at 1,000+ viewers unsampled lines would flood chat.


## Iteration 11: the viewer journey, step by step (22 Dec 2026)

The control deck is approved and unchanged. This pass simplifies everything a viewer goes through.
The viewer has three places, all in the top bar: **Streams**, **Predictions**, **My predictions**. Money is in **Wallet** (the balance chip).

| Step | Where | What it is now |
|---|---|---|
| 1. Account creation | `components/auth.tsx` | Email, password, 18+ tick, `Create account`. Tapping Yes/No, Follow or the chat box while logged out opens this (sign-up, not log-in). A 4-segment bar shows progress. |
| 2. Account setup | same | "Check your email", then one field: pick a username. Nothing else. Display name, avatar etc. are in Settings and optional. |
| 3. First deposit | `AddFundsDialog` in `components/WalletDialogs.tsx` | Opens automatically as step 4 of sign-up, with `Skip for now`. Amount chips (10, 25, 50, 100, Other), pay with Apple Pay / Google Pay / Card, one button `Add €25.00`, one line with what you get and the fee. Crypto wallet, send-to-address and the testnet faucet are behind `I already have USDC`. |
| 4. First prediction | chat card, `components/predict.tsx` | Unchanged: tap Yes or No, tap a stake, tap `Predict Yes · win 22.51`. With no balance the button is `Add funds`. |
| 5. More predictions | `/markets` (`pages/Markets.tsx`) | "Open questions": one card per open question on any stream, same shape as the chat card. A card opens its stream. Recent results below. |
| 6. More streams | `/browse`, home, left sidebar | Nav item `Streams`. The page opens on live streams; categories are the second tab. |
| 7. Following my predictions | `/my-predictions` (`MyPredictionsPage`) | One sentence on top ("58.00 USDC in 7 active predictions"), then `Active` and `Finished`. A row: question, creator, one status, `Yes 5.00 → 11.53`. |
| 8. Transactions | `/wallet` (`pages/Wallet.tsx`) | Balance, `Withdraw`, `Add funds`, a link to money in active predictions. `Pending` (only when something is on its way) then `History`, each row: when, what in plain words (Predicted, Won, Refund, Added funds), amount. A row opens the prediction or the transaction record. Payout address, limits and CSV export are small links at the bottom. |
| 9. Predictions on the stream page | `ChannelPredictions` in `components/predict.tsx` | First tab under the video: `Open now` (the same cards, can be answered here) and `Earlier` (question, result, and your own line if you took part). Chat still shows questions and results live as they happen, but no longer replays history on load. |

Notes for production:

- **A new account starts empty.** `signUp` in `lib/store.tsx` creates a viewer with zero balance, no predictions, no follows and no notifications, stored in this browser only (PLACEHOLDER for the auth API).
- **Email confirmation stays** as its own screen because production needs it. If it can be deferred until the first deposit, sign-up drops to three screens.
- **Removed from the add-funds form:** the fee table, the EUR/USD switch (now a text link), method descriptions, the network chip and the Circle footer. The first top-up may still need an ID check; that screen is not designed here.
- **Routes:** `/markets` is public browse; `/my-predictions` (and `/predictions`) is the personal list. `?group=done` opens Finished. The old `?view=` and `?group=tx` parameters are gone.
- **Buttons:** on the stream page `Follow` and `Chat` are no longer lime, so Yes and No are the only coloured actions there.

### Iteration 11.1: stream page on phone and tablet

Below 1280px the order is: stream, channel header, **open questions**, chat, then the tabs. `OpenQuestionsStrip` (`components/predict.tsx`) shows the open questions as the same cards; one fills the width, several scroll sideways with unanswered ones first. Because the cards are right there, chat on these widths only mentions a question as text (`plainQuestions` on `StreamChat`) and the Predictions tab shows only "Earlier". Desktop is unchanged. The creator's own channel page is unchanged too.

### Iteration 12: repeat predictions and the home hero

- **Predict more than once.** While a question is open its card keeps the Yes / No buttons after you have predicted, so you can add to it or take the other side. Each prediction is its own position: its own line on the card (`Yes 5.00 → 11.26`), its own "You predicted" line in chat, its own row in My predictions and in the wallet. In chat the card stays live until the question closes. Production: confirm whether opposite-side predictions by the same account are allowed, and whether there is a per-question cap.
- **Home hero** (`Hero` in `pages/Home.tsx`): one featured live stream in the centre with the previous and next ones peeking at the sides (click a side card or the arrows to rotate), like Twitch's home. The panel beside the player shows the channel, category, title and the stream's open question, which can be answered right there. On phones it is the player, the channel row with arrows, and the question card. The chat that used to sit beside the home player is gone. PLACEHOLDER: `GET /featured`.


## Iteration 13: "Stream first" viewer flow (23 Dec 2026)

Chosen from three concepts after Roman's review of iteration 12. The stream is the page and the bet sits in a dock under the video. Studio and the control deck are unchanged.

### What changed

| Area | Now | Files |
|---|---|---|
| Bet dock | One block directly under the video on every screen size: question, "closes in", Yes / No with "pays ×", stake 5 / 10 / 25 / 50 USDC, one button "Bet Yes · win X USDC". Several open questions: "Next bet · 1 of 2". No open question: says so and links to open bets. | `src/components/predict.tsx` (`BetDock`), `src/pages/Channel.tsx` |
| Bet confirmation | After a bet the dock turns lime: "Bet placed: Yes, 10.00 USDC", what comes back, when the result comes, "Bet again", "See my bets". | `BetDock` |
| Chat | Chat only mentions questions and results as lines. It no longer holds bet cards for viewers; the dock is the one place to bet. The streamer's ask bar in chat is unchanged. | `src/pages/Channel.tsx` (`plainQuestions`) |
| Sign-up | One wide window. Left: lime panel with the offer "Bet on what happens in your favourite stream". Right: username, email, password, 18+ in one step. No logo box. No email check at sign-up; the email is confirmed before the first withdrawal. | `src/components/auth.tsx` |
| Cashier | Opens right after sign-up. Step 1: amount in USDC (10 / 25 / 50 / 100 / other) with one line on what USDC is. Step 2: two equal choices, "Card or Apple Pay" (shows the EUR charged) and "Deposit in crypto". | `src/components/WalletDialogs.tsx` (`AddFundsDialog`, `FiatTab`) |
| Home | "Open bets right now" list straight under the hero: question, stream, time left, Yes / No. Yes / No open the stream with that side picked (`/handle?side=yes`). | `OpenBetsList` in `predict.tsx`, `src/pages/Home.tsx` |
| Open bets page | `/markets` is the same list, complete. | `src/pages/Markets.tsx` |
| Left menu | Streams with an open bet are listed first and marked "Bet open". | `src/layouts/SiteLayout.tsx` |
| Words | Viewer screens say "bet", "Open bets", "My bets". Routes are unchanged (`/markets`, `/my-predictions`). | several |

### For Igor

- **Email verification moved.** Sign-up creates the account without it. It must be required before the first withdrawal. The withdrawal-time check is not built in the prototype.
- **Cashier quote direction is reversed.** The viewer picks USDC; the on-ramp quote must return the fiat amount to charge. Rate and fee in the prototype are placeholders.
- **Bet confirmation** should appear only after the API accepts the bet. The prototype shows it at once.
- **`?side=yes|no`** on a stream URL preselects the side in the dock for a logged-in viewer.
- **Mock only:** demo streams open a new question 20 s after the last one closes (`DEMO_HANDLES`, `NEXT_QUESTIONS` in `src/lib/store.tsx`) so testers always find an open bet. Do not port.
- `OpenQuestionsStrip` and `QuestionCard` in chat are no longer used on the stream page.


## Iteration 14: "Scoreboard" viewer rebuild (25 Dec 2026)

The video is the page and the prediction is attached to its bottom edge, like the score in a sports broadcast. Everything around it is quiet. Routes, store and API needs did not change. Studio, Admin and the control deck did not change.

| Area | Now | Files |
|---|---|---|
| Closing line | A thin line under the video drains while a prediction is open and turns amber for the last 30 seconds. Also on stream thumbnails. It only ever means "a prediction is open". | `ClosingLine` in `src/components/xp.tsx` |
| Prediction dock | One row: question and time on the left, Yes / No on the right. Pick a side and the stake row opens under it. After a prediction the line turns lime and the dock says "Prediction placed". | `PredictionDock` in `src/components/predict.tsx` |
| Stream page | Left menu shrinks to a rail of faces (full menu is behind the menu button). Chat is a plain column on the right. The video is about 35% wider at 1440 px. | `SlimNav` in `src/layouts/SiteLayout.tsx`, `src/pages/Channel.tsx` |
| Home | Big live stream with the same prediction dock, five more streams beside it. Then followed streams, more live streams, open predictions as a short list, latest results, categories, creators. "Closing soon" is gone because it repeated the open predictions list. | `src/pages/Home.tsx` |
| Streams | One row of controls: kind of stream, "Open predictions only", game. | `src/components/LiveGrid.tsx`, `src/pages/Browse.tsx` |
| My predictions, Wallet | Plain rows instead of boxes. On phones the question shows in full. | `src/components/myPredictions.tsx`, `src/pages/Wallet.tsx` |
| How it works | Follows one prediction from question to payout. The "median payout" number is removed because it did not match the 30 minute challenge time. | `src/pages/HowItWorks.tsx` |
| Words | The whole site says "prediction" and "predict". The word "bet" is not used anywhere. This replaces the wording rule in iteration 13. | several |

### For Igor

- **Backend need:** the closing line needs the total time a prediction was open for (for example `opened_at` and `closes_at`). The prototype guesses it.
- `PageTitle` is the page title for viewer pages. Studio and Admin keep `PageHeader`.
- Odds always use the `Odds` component, so there is one format everywhere.


## Iteration 15: five small interactions (25 Dec 2026)

All in `src/components/moments.tsx`, plain React and Tailwind, no new package. Adapted from UI Moments (MIT). Keep `public/licenses/ui-moments.txt` in the shipped site. Everything respects reduced motion.

| Component | Where | What it does |
|---|---|---|
| `RollingNumber` | "win" amount in the prediction dock, header balance, Wallet balance | Digits roll to the new value |
| `CopyButton` | Deposit address | "Copy" changes to "Copied" with a check |
| `SwipeConfirm` | Withdraw, phones only | Slide to the end to send. Keyboard and screen readers press it. Desktop keeps a normal button |
| `CodeInput` | Withdraw, first time only | 6 digit email code. A wrong code shakes and clears |
| `BellToggle` | Stream page, next to Following | Go-live alerts on or off. On phones it is in the "More" menu |

### For Igor

- **New step:** the first withdrawal asks for an email code once. Sign-up already promised this, but the screen was missing. Backend: send a code, check a code, remember that the email is confirmed. The preview code is 246810.
- **Backend:** save go-live alerts on or off for each followed channel. Following a channel turns them on.


## Iteration 16: less on every page (25 Dec 2026)

Rule: **a list row has one thing to read and one number. Everything else is one tap away.** A status is said once, as a group heading, not on every row. No stream or list appears twice on a page.

| Page | Now | Removed |
|---|---|---|
| Open predictions | Avatar, question, time left. Tap opens the stream, where you predict | Yes / No buttons, odds, channel name, ticking seconds (only in the last minute). Results are behind a button |
| My predictions | Grouped: Open, Waiting for result, Result is in. A row is the question, your side and one number | Avatar, channel name, stake, arrow, repeated status, totals, counters |
| Wallet | Day headings, 8 rows then "Show all", one quiet filter | Time on every row, "Prediction" and "Won" prefixes, filter pills, Limits link (it is in the footer) |
| Home | Hero, live streams, 3 to 5 open predictions | Following grid on desktop (it is in the left menu), latest results, categories, suggested creators, offline channels, filters |
| Streams | Two tabs and one filter | Group pills, switch, sort, category search (use the header search) |
| Stream cards | Picture, title, name | Avatar, category, "closes in" text (the closing line shows it) |
| Stream page | Same layout | Prediction count, stream duration, follower count. Share is in the "More" menu |
| Following, Category, Notifications | Same content, plain rows | Prediction cards, bios, tags, filters, notes |
| Header and left menu | Balance, bell, avatar | Theme icon (Settings), Messages icon (avatar menu), viewer counts, category list |

### For Igor

- No API change. `OpenPredictionsList` takes `limit` and `only` (channel handles). `LiveGrid` takes one `filter`: "all", "group:Casino" or a category slug.
- Everything removed from My predictions rows is on the prediction's own page (`/predictions/:id`).


## Iteration 17: one menu, and a real desktop layout (25 Dec 2026)

Iteration 16 made phones calm but left desktop empty, and the menu changed from page to page. This replaces those parts.

- **One left menu** (`SideNav` in `src/layouts/SiteLayout.tsx`) on every desktop page: Home, Streams, Open predictions, My predictions, then Following and Live now with viewer counts. The header has no page links any more.
- **The burger does one thing on desktop:** it collapses the same menu to icons and faces. The choice is remembered for the whole site. On phones and tablets it opens the menu as before, with the same main places in the same order (`NAV`).
- **Stream pages no longer have their own menu.** `SlimNav` is deleted.
- **Home hero** is video plus live chat, the same as a stream page. The five small streams beside it are gone. Below it on desktop: live streams, open predictions, categories.
- **Phone rule:** one thing to read and one number per row. **Desktop rule:** use the width, with pictures and columns.

| Page | Desktop | Phone |
|---|---|---|
| Open predictions | Picture grid with question, name, time left | Plain list |
| My predictions | Columns: question and stream, your pick, time, amount | Question, side, one number |
| Wallet | History left, balance and actions in a panel right | Balance first, then history |
| Stream cards | With face and game | Title and name |

- **Bug fixed:** logging in while on the Wallet page crashed it (a React hook ran after an early return).


## Glass concept at /glass/ (25 Dec 2026)

A second look and layout, built from scratch, to compare with the main prototype. It does not replace it and shares no code with it.

- **Where:** `public/glass/` (plain HTML, CSS and JS, no build step). Live at `ui.xplive.site/glass/`.
- **Idea:** the stream fills the screen and the panels are glass on top of it. On other pages the stream's own picture, blurred, colours the background.
- **Yes / No bar:** each side is as wide as its share of the pool.
- **Flows:** open `/glass/#/flow/1` to `/glass/#/flow/8`, or press Flows. 1 first visit, 2 first prediction, 3 predict with a balance, 4 follow it to the payout, 5 my predictions, 6 withdraw, 7 stream with no prediction, 8 streamer.
- **Rules kept:** creator posts the result, 30 minutes to challenge, then paid. 4% fee. Email code once, at the first withdrawal (246810).
- **Different from DESIGN.md on purpose:** glass, blur and shadows. DESIGN.md still describes the main prototype.
- `data.js` holds all demo data. `PLACEHOLDER` comments mark what the backend must provide.

### Glass concept, second pass: phone first, desktop fixed (25 Dec 2026)

- **Phone:** the ticket fits on one screen with the confirm button always visible. Amount buttons replace the slider. Streams are rows (picture left, text right). Sheets can be pulled down to close. The balance stays visible on the stream page. The tab bar is hidden on the stream and streamer pages.
- **Desktop:** the stream is shown whole, with panels around it. Only the open ticket slides over the picture. The panel button gives the full-screen stream.
- **Tablet and phone on its side** have their own layouts (breakpoints 1000px, 760px, and height under 500px).
- **My predictions** has columns on desktop. The streamer page has the viewers' chat under the controls.
- Search, chat, amount and address fields tell password managers not to fill them.

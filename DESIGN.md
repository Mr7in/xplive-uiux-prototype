---
version: alpha
name: xp.live Midnight Contrast
description: Dark-first live streaming platform for gaming and iGaming creators. Streaming first, community second, predictions third. Flat black ground, one lime accent, data colours only for data.
colors:
  primary: "#C8FF00"
  on-primary: "#0A0A0A"
  error: "#FF4D6D"
  dark:
    background: "#0A0A0A"
    surface: "#131313"
    surface-2: "#1C1C1C"
    popover: "#171717"
    border: "#292929"
    input-border: "#4D4D4D"
    on-surface: "#FFFFFF"
    label: "#B4B4B4"
    muted: "#949494"
    accent-text: "#C8FF00"
    focus-ring: "#C8FF00"
    live: "#FF4D6D"
    yes: "#34EDC5"
    no: "#A78BFA"
    warn: "#FFD66B"
  light:
    background: "#F3F4F8"
    surface: "#FFFFFF"
    surface-2: "#E8EAF2"
    border: "#D6D9E5"
    on-surface: "#0F1220"
    muted: "#555B78"
    accent-text: "#4A6600"
    logo-accent: "#7A3FF0"
    focus-ring: "#6D47E0"
    live: "#FF4D6D"
    yes: "#097C65"
    no: "#6A44DE"
  brand:
    lime: "#C8FF00"
    violet: "#A78BFA"
    coral: "#FF4D6D"
    cyan: "#34EDC5"
    polygon: "#8247E5"
typography:
  display:
    fontFamily: Outfit
    fontSize: 36px
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Outfit
    fontSize: 30px
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: -0.02em
  headline-md:
    fontFamily: Outfit
    fontSize: 24px
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: -0.015em
  title:
    fontFamily: Outfit
    fontSize: 18px
    fontWeight: 600
    lineHeight: 1.3
  body:
    fontFamily: Outfit
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
  body-lg:
    fontFamily: Outfit
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: Outfit
    fontSize: 12px
    fontWeight: 600
    lineHeight: 1.3
  caption:
    fontFamily: Outfit
    fontSize: 11px
    fontWeight: 500
    lineHeight: 1.3
  figure:
    fontFamily: Space Mono
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.3
    fontFeature: tnum
rounded:
  sm: 8px
  md: 10px
  lg: 12px
  xl: 16px
  full: 9999px
spacing:
  1: 4px
  2: 8px
  3: 12px
  4: 16px
  6: 24px
  8: 32px
  12: 48px
  container-max: 1600px
  page-gutter: 24px
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: ease-out
  value-flash:
    duration: 1100ms
    delay: 0ms
    timingFunction: ease-out
  live-pulse:
    duration: 2000ms
    delay: 0ms
    timingFunction: ease-in-out
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label}"
    rounded: "{rounded.lg}"
    height: 40px
    padding: 0 16px
  button-outline:
    backgroundColor: transparent
    textColor: "{colors.dark.on-surface}"
    rounded: "{rounded.lg}"
    height: 40px
    padding: 0 16px
  button-secondary:
    backgroundColor: "{colors.dark.surface-2}"
    textColor: "{colors.dark.on-surface}"
    rounded: "{rounded.lg}"
    height: 40px
  card:
    backgroundColor: "{colors.dark.surface}"
    textColor: "{colors.dark.on-surface}"
    rounded: "{rounded.xl}"
    padding: 16px
  input:
    backgroundColor: "{colors.dark.surface-2}"
    textColor: "{colors.dark.on-surface}"
    rounded: "{rounded.lg}"
    height: 40px
  badge-live:
    backgroundColor: "{colors.dark.live}"
    textColor: "#FFFFFF"
    typography: "{typography.caption}"
    rounded: "{rounded.full}"
    padding: 2px 8px
  chip-filter:
    backgroundColor: "{colors.dark.surface}"
    textColor: "{colors.dark.on-surface}"
    rounded: "{rounded.full}"
    height: 40px
    padding: 0 16px
  stream-card:
    backgroundColor: "{colors.dark.surface}"
    rounded: "{rounded.lg}"
---

# xp.live Design System

## Overview

xp.live is a live streaming platform for gaming and iGaming creators (slots, esports, IRL, marble racing). Viewers watch, chat, follow, subscribe, tip and buy digital goods. A YES/NO prediction layer sits on top of the stream. It is **secondary**: the stream is always the hero and predictions must never crowd it out.

Personality: confident, fast, nocturnal, a little underground. Think a premium Twitch/Kick alternative, not a casino lobby. Flat black, sharp type, one electric accent. No neon glow overload, no casino glitter.

Three audiences share one system:
- **Viewer site** (home, browse, category, channel, wallet, settings).
- **Creator Studio** (`/studio`, dense dashboard with left nav).
- **Admin console** (`/admin`, data tables and review queues).

Dark mode is the default and the reference. Light mode exists and must keep the same structure.

## Colors

- **Ground** `#0A0A0A`, surfaces step up one tone at a time (`#131313`, `#1C1C1C`). Depth comes from tone steps and 1px borders (`#292929`), never from shadows or glow.
- **Lime `#C8FF00` is the only accent.** It is reserved for: the single primary action per view, the active/own state (the user's position, positive figures), focus ring and the logo. Never use lime for decorative chrome, active nav pills or large background areas.
- **Coral `#FF4D6D`** means LIVE (badge, pulsing dot) and destructive actions.
- **Cyan `#34EDC5` and violet `#A78BFA`** are data colours: YES and NO, charts, chat username colours. Never chrome.
- Text: `#FFFFFF` primary, `#B4B4B4` secondary, `#949494` meta. Everything must reach 4.5:1 on its surface.
- Light mode: lime text becomes olive `#4A6600` for contrast; lime fills stay lime with dark ink text; the logo `p` becomes violet `#7A3FF0`.

## Typography

- **Outfit** for everything. On viewer screens headings are 600, item titles 500, body 400. Nothing heavier except the logo.
- **Space Mono** only for figures: viewer counts, timers, balances, amounts, hashes. Always tabular, right-aligned in columns.
- Body text is 14px in dense app UI, 16px for reading content. Minimum 11px for captions.
- Sentence case everywhere. At most one uppercase tracked label per screen ("LIVE" badge is the exception).

## Layout

- Desktop viewer shell: 64px top bar (burger, logo, centred search, balance, bell, avatar; no page links), 240px left menu, fluid main column up to 1600px.
- **One left menu on every page, always the same:** Home, Streams, Open predictions, My predictions, then Following and Live now with viewer counts. The burger only collapses it to a 68px rail of the same items, and that choice is remembered site-wide. Never change the menu per page.
- Channel page: same menu as everywhere. Player 16:9 with the prediction dock attached to its bottom edge (no gap), then the creator row (avatar, title, name, game, watching count, Follow + Tip), then tabs. Chat is a plain 340px column on the right with a hairline, not a card.
- **Phones, the one-number rule:** a list row has one thing to read and one number. Everything else is one tap away. Say a status once as a group heading, never on every row.
- **Desktop, use the width:** pictures and columns, never a narrow phone list centred in an empty page. Open predictions are a picture grid, My predictions has columns, Wallet has history left and a balance panel right.
- Home: one large live stream with the prediction dock and its live chat beside it (same as a stream page), then live streams, open predictions and, on desktop, categories. No small preview tiles beside the hero.
- Phone lists are plain rows at least 48px tall, separated by space, with no boxes and no divider lines.
- At most one filter per page, as a quiet dropdown.
- Mobile (390px): sidebar collapses into a full-screen menu sheet with large rows; channel page is player, prediction dock, compact creator row, then chat. Primary actions must stay reachable with the thumb.
- Spacing on a 4px grid; common gaps 8, 12, 16, 24.

## Elevation & Depth

Flat. Tone steps and hairline borders only. Overlays (dialogs, sheets, popovers) use `#171717` with a 1px border and a dark scrim. No glassmorphism, no gradients, no glows on resting surfaces.

## Shapes

Rounded but not bubbly: 12px buttons and inputs, 16px cards and panels, full pills for chips, badges and avatars. Avatars have no ring on viewer screens.

## Motion & Micro-interaction

Fast and functional: 150ms ease-out state changes. Live dot pulses (2s). A changed figure (balance, estimate) flashes lime once. Respect reduced motion. No shimmer skeletons: loading shows flat grey bars at final size with no layout shift.

## Voice & Content Strategy

Plain, short, human. "Back to you" instead of "payout". "Watch live. Call what happens next." Never hype or casino language. External links always carry a ↗.

## Components

- **Buttons:** primary (lime fill, dark ink), outline (1px light border, white text), secondary (surface-2 fill), ghost, destructive. Heights 32 / 40 / 48. Only one filled lime button per view.
- **Header right cluster:** logged out = outlined "Log in" + filled "Sign up" (rightmost). Logged in = balance figure (Space Mono, opens wallet), add-funds, notifications, avatar. Theme is in Settings, messages are in the avatar menu. On phones notifications are in the menu.
- **Closing line (the signature):** a 3px line on the bottom edge of the video or thumbnail that drains while a prediction is open, amber for the last 30 seconds, lime right after you predict. It only ever means "a prediction is open". Never use it as decoration.
- **Prediction dock:** question and time left, Yes / No on the right with "pays ×2.16". Picking a side opens the stake row. Odds always look the same: "×2.16" in Space Mono.
- **Stream card:** 16:9 thumbnail with viewer count top-left and the closing line if a prediction is open, then title and creator name. Desktop adds the creator's face and the game.
- **Words:** always "prediction" and "predict". Never use the word "bet" anywhere.
- **Chat:** coloured usernames (data palette), creator messages highlighted with a "Creator" tag on a subtle surface, messages never break layout.
- **Tabs:** text tabs with a 2px white underline on the active tab.
- **Badges/pills:** pale tint of a hue with same-hue text, used inside rows only.
- **Empty states:** keep the frame and header, one sentence, plus useful reference content. Never a blank area or a "No data" illustration.

## Do's and Don'ts

- Do keep the stream as the visual hero on every viewer screen; chat second; predictions as a compact card, never a takeover.
- Do declutter, especially on mobile: fewer simultaneous controls, clearer hierarchy, bigger tap targets.
- Do keep lime for one primary action per view.
- Don't add gradients, glows, glass or drop shadows.
- Don't use lime pills for active navigation; show active state with brightness and weight.
- Don't use violet, cyan or coral for chrome.
- Don't use Space Mono for anything except figures and hashes.
- Don't make it look like a casino lobby.

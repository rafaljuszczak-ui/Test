# CLAUDE.md

Guide for Claude Code working in this repository. Read this first, then
`README.md` for accounts, deployment and the launch checklist.

## What this is

A mobile app where people share their live phone screen and viewers spend
credits to watch, TikTok-style. 18+ only, streamers anonymous and ID-verified,
city-level location, a 15–60 s privacy delay, no audio. Launch markets: Poland
(Polish UI) and Zurich (English UI).

The **name is not final**. See "Brand" below before writing any user-facing
text.

## Layout

```
apps/mobile/                 Expo SDK 58 app (React Native 0.88, React 19, expo-router)
  brand.json                 THE app name: name, wordmark, slug. Single source of truth.
  app.config.js              Builds name / scheme / bundle ids from brand.json (app.json has the rest)
  src/brand.ts               brand constants + store product ids for the code
  src/theme.ts               design tokens (colours, gradient, radius, spacing, type)
  src/components/ui.tsx      UI kit: Button, Chip, Segmented, Card, GradientCard, ToggleRow,
                             LivePill, GlassPill, Avatar, Icon
  src/components/motion.tsx  Reanimated pieces: Float, PulseDot, usePop, FloatingHeart, TapHeart
  src/components/StreamPage.tsx  one full-screen page of the live feed
  src/app/                   screens (expo-router): welcome, sign-in, verify, about, broadcast,
                             (tabs)/index (feed), discover, go-live, wallet, me
  src/i18n/en.ts, pl.ts      every UI string, English and Polish (pl must match en's keys)
  src/lib/                   api (Supabase RPCs), auth, purchases (RevenueCat), screenshare, format
  preview/                   browser preview stand-ins (sample data, drawn screens); never shipped
  native/ios/BroadcastExtension/  iOS ReplayKit extension, added once in Xcode (see its README)
  assets/brand/              icon SVG sources (render with rsvg-convert, see README)
supabase/migrations/         Postgres schema, ledgers, RLS
supabase/functions/          Deno edge functions (tokens, payments, ID checks, webhooks)
supabase/tests/              in-memory DB tests (PGlite)
services/privacy-relay/      Node service between streamer and viewers: delay + checks
scripts/apply-brand.mjs      pushes brand.json into files that can't import it
docs/                        old marketing site and demos, still under an earlier working name
```

## Commands

Run from `apps/mobile` unless noted.

| What | Command |
|---|---|
| Install | `npm install` (once per package: `apps/mobile`, `supabase/tests`, `services/privacy-relay`) |
| Type-check the app | `npm run typecheck` |
| Browser preview, live reload | `npm run preview` then open the URL; add `?as=user` to any route to start signed in (e.g. `/?as=user`, `/go-live?as=user`) |
| Browser preview, static build | `npm run preview:export` → `dist/` (serve it with any SPA server) |
| Dev build on a phone | `npx expo run:ios` / `npx expo run:android` (needs Xcode / Android Studio; LiveKit and RevenueCat don't run in Expo Go) |
| DB tests | `cd supabase/tests && npm test` |
| Relay tests | `cd services/privacy-relay && npm run build && npm test` |
| Apply a new name | edit `apps/mobile/brand.json`, then `npm run brand` |

Before calling a change done: `npm run typecheck`, the DB and relay tests if
you touched those areas, and look at the screen in the preview in both
languages (the browser's language decides: `pl` gets Polish, anything else
English).

## Brand

- Change the name only in `apps/mobile/brand.json`. Today it is the placeholder
  `Appname` / `appname`.
- In UI strings write `{app}`, never a literal name. `t()` fills it from
  `brand.json` automatically (see `src/lib/i18n.tsx`).
- In code use `brand.name`, `brand.wordmark`, `brand.slug` from `@/brand`.
- Bundle ids, URL scheme, App Group and store product ids all derive from the
  slug (`app.<slug>.mobile`, `<slug>_credits_50`). The RevenueCat webhook
  reads the pack size from the product id suffix, so it needs no change.
- After a rename run `npm run brand` and commit what it changed.

## Design system

Dark, TikTok-style, one bright accent. Tokens are in `src/theme.ts`; use them,
don't hard-code new colours.

- **Colours:** night `#000000`, surfaces `#141416` / `#1C1C1E`, hot pink accent
  `#FF4FA3` (text on it: `#14000F`), sunset `#FF8A3D`, violet `#8B5CFF`, ice
  `#5CE1FF` (privacy / "hidden"), live coral `#FF3B5C` (LIVE only).
- **Brand gradient:** `brandGradient` (sunset → pink → violet), left to right
  on buttons, diagonal on cards and icons. Use it for the one main action per
  screen, the Go-live tab button, progress bars and highlight borders
  (`GradientCard`). Not for body text or large backgrounds.
- **Type:** system font, heavy weights. `type.display` 40/900 for hero
  headlines, `type.title` 26/900 for screen titles, `type.body` 15/500.
  One accent word in pink is the headline pattern (welcome).
- **Shapes:** pill buttons (56 high), cards radius 22, chips radius full.
- **On live video:** text sits on gradient scrims (top and bottom of
  `StreamPage`) and uses `GlassPill` / glass circles with a hairline white
  border. Keep the right rail 64 wide and counts compact (`1.3k`).
- **Motion** (`motion.tsx`): subtle and purposeful. Floating hero phones,
  pulsing live dot, pop on tap, floating hearts and double-tap heart on the
  feed, `FadeInDown` for a screen's main block. Everything honours "reduce
  motion". Use `.get()` / `.set()` on shared values (the React Compiler is on).
- **Honesty in UI:** earnings figures are always labelled as an example and
  show the real rate (`STREAMER_RATE_MINOR` in `src/lib/format.ts`). The
  welcome hero phones are drawn sketches, never real screens.

## Rules

- **Never put secrets in `EXPO_PUBLIC_*` variables**: they are bundled into the
  app. Server keys live only in Supabase function secrets and the relay's env.
- Every user-facing string goes in both `en.ts` and `pl.ts`. `pl.ts` is typed
  against `en.ts`, so a missing key fails the type-check. Polish copy should be
  checked by a native speaker before release.
- Safety rules are product rules, not UI details: 18+ gate, ID verification
  before going live, Messages off by default, banking / passwords /
  notifications / photos always hidden, audio always muted, no video or music
  apps, city-level location at most. Don't weaken them in UI changes.
- Money: credits and earnings go through the ledgers in the database
  (`credit_ledger`, `earnings_ledger`). Never compute balances on the client.
- `preview/` is swapped in only when `APP_PREVIEW=1` (see `metro.config.js`).
  Keep it in step with `src/lib/api.ts` types, but nothing in it ships.
- Don't commit or push unless asked.

## Good next steps

- Pick the final name, put it in `brand.json`, run `npm run brand`, then
  re-render the icons in `assets/brand` if the mark changes.
- Discover, Me, Sign-in and Broadcast screens still use the earlier layout;
  bring them up to the Welcome / Feed / Go Live style with the same kit.
- Haptics on reactions and going live (`expo-haptics`), and a swipe-up hint on
  the first feed visit.
- Update `docs/` (marketing site and demos) once the name is final.

# Appname

*Your screen is the new selfie.* People share their live phone screen for pay;
viewers spend credits to watch, react and move on, TikTok-style. Launching in
Poland and Zurich.

This repository is the first real build that follows the launch playbook:
Polish-first, 18+ only, ID-verified streamers, a short list of allowed apps
(no video or music apps), no audio, a 15–60 s privacy delay, cities that open
once they have enough streamers, and invite codes that pay both sides.

```
apps/mobile/            Expo (React Native) app for iOS and Android
  native/ios/BroadcastExtension/   iOS screen-capture extension (added once in Xcode)
supabase/
  migrations/           Database, money ledgers, safety rules (Postgres + RLS)
  functions/            Server functions: tokens, payments, ID checks, payouts, webhooks
  tests/                Database tests that run in memory
services/privacy-relay/ Node service between streamer and viewers: delay + checks
```

## Brand

- **Name:** not final yet. It lives in one file, `apps/mobile/brand.json`
  (`name`, `wordmark`, `slug`), and is a neutral placeholder for now. The app
  reads it at build time (`app.config.js`, `src/brand.ts`) and every text
  string uses `{app}`. After changing it, run `npm run brand` in
  `apps/mobile` to update the files that can't read it (iOS extension,
  Supabase, this README). Bundle ids, URL scheme, App Group and store product
  ids all derive from the slug (e.g. `app.appname.mobile`,
  `appname_credits_50`); create the store products with those ids.
- **Colours** (`apps/mobile/src/theme.ts`): night `#000000`, hot pink
  `#FF4FA3`, sunset `#FF8A3D`, violet `#8B5CFF`, ice `#5CE1FF`, live coral
  `#FF3B5C`. Primary buttons use the sunset → pink → violet gradient with dark
  text.
- **Icon:** an eye inside a phone with a live dot. Source SVGs are in
  `apps/mobile/assets/brand/`; the PNGs in `assets/images/` are rendered from
  them (`rsvg-convert -w 1024 -h 1024 icon-square.svg -o icon.png`).

## Launch markets

- **Poland**, in Polish: Warszawa, Kraków, Poznań, Wrocław, Gdańsk.
- **Zurich**, in English: any phone not set to Polish gets the English app, so
  German, French and Italian phones in Switzerland see English. Earnings are paid
  in CHF. Store prices for credit packs are set per country in App Store Connect
  and Play Console.

Every city opens to viewers at 300 verified streamers. For a smaller first
launch in Zurich, lower it with one line of SQL:
`update cities set streamer_target = 150 where id = 'zurich';`

Demo pages for pitching and social posts are in `docs/`: `live-demo.html`
(Polish), `live-demo-en.html` (English, UK) and `live-demo-zurich.html`
(English, Zurich).

## How it fits together

```
Streamer phone ──screen only──▶ LiveKit room raw-<id>
                                      │ (only the relay can watch this room)
                                      ▼
                         Privacy relay: hold 15–60 s, check each frame
                         (vision service + keyboard detector), fail closed
                                      │ clean frames or a "Zaraz wracam" card
                                      ▼
                               LiveKit room relay-<id> ──▶ viewers (hidden, anonymous)

App ⇄ Supabase: sign-in by e-mail code, feed, per-minute billing, reactions,
reports, blocks, cities, referrals. Supabase ⇄ Stripe (ID check, payouts),
RevenueCat (credit packs), LiveKit (stream ended) via webhooks.
```

Key rules live in the database, not the app, so a modified app cannot get
around them:

- **Money**: the first `free_preview_seconds` (default 10) of every stream are
  free, then viewers pay 1 credit per started minute, charged by the server at
  most once every 55 s, never while a stream is paused or still inside its privacy
  delay. Coming back to a stream continues the same session, so a paid minute is
  not charged twice. Streamers earn `streamer_rate_minor` per minute a viewer pays
  for with bought credits (default 2 = CHF 0.02), doubled for 7 days after a
  successful invite. Free credits (sign-up, invites) are spent first and never
  turn into earnings. Every movement is a ledger row with a unique reference, so
  retries never double-charge, and a payout checks and takes the balance in one
  locked step.
- **Hide and Pause**: muting the screen track makes the relay drop every frame
  still waiting in the delay and show the "back soon" card at once.
- **Safety**: only ID-verified adults who accepted the rules can go live; viewers
  must confirm 18+. Streamers pick allowed apps from browser, games, shopping,
  social, maps, reading and messages; e-mail, banking, payments, photos, camera,
  video and music are always hidden.
- **Messages (opt-in, off by default)**: viewers see what the streamer types and
  sends. The relay blurs everything about the other people in the chat (names,
  profile photos, numbers, photos and the messages they sent) using boxes from
  the vision service, checks every frame in this mode, and blocks a chat frame
  that arrives without boxes. One report for nudity or a minor, or three reports within an
  hour, removes a stream immediately. Viewers never see a streamer's id or more
  than city or country.
- **Cities**: a city opens to viewers at 300 verified streamers (Warszawa,
  Kraków, Poznań, Wrocław, Gdańsk and Zürich are seeded).

All tunables are rows in `app_config` and `cities`; change them with SQL, no
release needed.

## What a credit has to earn

A credit pays for one viewer-minute, so what is left of its price after VAT and
the store's fee must stay above the streamer's rate. For Poland (23% VAT; CHF 1 =
PLN 4.77 on 21 Dec 2026, ECB), CHF 0.02 is PLN 0.095:

| Pack | Example price | Left per credit, 15% store fee | Left per credit, 30% store fee |
|---|---|---|---|
| 50 | 9,99 zł | 0,138 zł | 0,114 zł |
| 120 | 21,99 zł | 0,127 zł | 0,104 zł |
| 350 | 59,99 zł | 0,118 zł | 0,098 zł |

Left per credit = price ÷ credits ÷ 1.23 × (1 − store fee). Check it again
whenever you change a pack price, the rate or the currency. The double rate after
an invite costs CHF 0.04 per minute, which is more than a credit brings in: treat
it as a marketing cost. Servers, vision checks and Stripe fees come on top.

## Accounts you need

| Service | What for | Notes |
|---|---|---|
| Apple Developer Program | iOS builds, TestFlight, App Store | Two bundle ids: `app.appname.mobile`, `app.appname.mobile.broadcast`; App Group `group.app.appname.mobile` |
| Google Play Console | Android | Package `app.appname.mobile`; declare the media-projection foreground service |
| Expo (EAS) | Cloud builds and store submission | Free tier is enough to start |
| Supabase | Database, sign-in, server functions | Pick an EU region (Frankfurt) |
| LiveKit Cloud | Real-time video | Or self-host LiveKit later |
| Stripe | Identity (ID + selfie, 18+) and Connect Express (payouts) | Check that Connect payouts from your platform country to Polish bank accounts are available before launch |
| RevenueCat | In-app credit purchases on both stores | Products `appname_credits_50`, `appname_credits_120`, `appname_credits_350` (consumable) |
| A vision model API | Frame checks in the privacy relay, blur boxes for chats | Contract in `services/privacy-relay/src/vision.ts`; keep it in the EU, no frame storage. Streams with Messages on are checked at 4 fps instead of 1, so they cost about 4× more |
| A container host | Runs the privacy relay | Any Docker host in the EU |

## Setup

### 1. Supabase

```bash
npm i -g supabase            # or brew install supabase/tap/supabase
supabase login
supabase link --project-ref <your-ref>
supabase db push             # creates every table, rule and function
supabase functions deploy    # deploys all functions in supabase/functions
supabase secrets set \
  LIVEKIT_API_KEY=... LIVEKIT_API_SECRET=... \
  RELAY_URL=https://relay.example.com RELAY_SECRET=<long random string> \
  STRIPE_SECRET_KEY=sk_live_... STRIPE_WEBHOOK_SECRET=whsec_... \
  IDENTITY_RETURN_URL=appname://verify \
  CONNECT_REFRESH_URL=appname://verify CONNECT_RETURN_URL=appname://verify \
  REVENUECAT_WEBHOOK_SECRET=<long random string>
```

`SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` are
provided to functions automatically.

In the dashboard:

- **Auth → E-mail**: keep e-mail sign-in on and change the *Magic Link*
  template to show the code: `Twój kod: {{ .Token }}`.
- **Database → Extensions**: enable `pg_cron`, then in the SQL editor:
  ```sql
  select cron.schedule('unlock-cities', '*/10 * * * *', $$select public.unlock_ready_cities()$$);
  ```
  (The Stripe webhook also runs it after each verification.)

### 2. LiveKit

Create a project, copy the URL, API key and secret. Add a webhook pointing to
`https://<ref>.supabase.co/functions/v1/livekit-webhook`; it ends streams when
a streamer disconnects.

### 3. Privacy relay

```bash
cd services/privacy-relay
npm install && npm run build && npm test
docker build -t privacy-relay .
docker run -p 8080:8080 \
  -e RELAY_SECRET=... -e LIVEKIT_URL=wss://... \
  -e LIVEKIT_API_KEY=... -e LIVEKIT_API_SECRET=... \
  -e SUPABASE_URL=https://<ref>.supabase.co -e SUPABASE_SERVICE_ROLE_KEY=... \
  -e VISION_API_URL=https://... -e VISION_API_KEY=... \
  privacy-relay
```

Without `VISION_API_URL` every frame is blocked (viewers only see the
"Zaraz wracam" card). For local testing only, set `REQUIRE_VISION=false`.
Optional: `RELAY_FPS` (default 4), `VISION_INTERVAL_MS` (default 1000).

Sizing: each stream holds `delay × fps` JPEG frames (~80 KB each), so a 30 s
delay is about 10 MB per stream. CPU (resize + encode) is the limit; start with
2 vCPU per ~30 concurrent streams and measure.

### 4. Stripe

- Turn on **Identity** and **Connect** (Express accounts).
- Webhook to `https://<ref>.supabase.co/functions/v1/stripe-webhook` with
  `identity.verification_session.verified`, `.requires_input`, `.canceled` and
  `account.updated` (Connect events too).

### 5. RevenueCat and the stores

- Create the three consumable products in App Store Connect and Play Console,
  attach them to an offering in RevenueCat.
- Webhook to `https://<ref>.supabase.co/functions/v1/revenuecat-webhook` with
  the header `Authorization: Bearer <REVENUECAT_WEBHOOK_SECRET>`.

### 6. Mobile app

```bash
cd apps/mobile
cp .env.example .env         # public client keys only, never secrets
npm install
npx expo run:android --device    # Android: works straight away
```

iOS needs the broadcast extension once, on a Mac with Xcode: follow
`apps/mobile/native/ios/BroadcastExtension/README.md`, then
`npx expo run:ios --device`. Screen sharing does not work in simulators.

Store builds: `npm i -g eas-cli && eas build -p all` then `eas submit`.

## See it without any accounts

`APP_PREVIEW=1 npx expo start --web` in `apps/mobile` runs every screen in a
browser with sample data. See `apps/mobile/preview/README.md`.

## Checks you can run

```bash
cd apps/mobile && npx tsc --noEmit                      # app types
cd supabase/functions && deno check */index.ts          # server functions
cd supabase/tests && npm install && npm test            # database: billing, RLS, reports, referrals, deletion
cd services/privacy-relay && npm run build && npm test  # relay decisions, messages blur, keyboard detector, status-bar blackout
```

All four pass on this build.

## Status

**Built**: sign-in by e-mail code with 18+ confirmation and invite codes;
vertical live feed with per-minute billing, reactions, report and block;
Discover with city unlock progress; wallet with credit packs; Go live with app
allowlist, delay and city/country choice; live control screen with pause, 60 s
hide, end, viewers, earnings and live reactions; ID check, rules and payout
setup; profile with earnings, withdrawal, invite sharing, language, account
deletion. Polish and English throughout (Polish default).

**Not yet, and needed before launch**

- **Vision service**: the relay defines the contract and fails closed, but you
  still have to choose and wire a provider. Until then nothing reaches viewers.
- **Real-device testing**: everything type-checks and the database and relay
  are tested, but screen capture, LiveKit and purchases have not been run on
  phones yet. Expect a round of fixes on the first device build.
- **Legal**: terms, privacy policy and a GDPR impact assessment (screens can
  contain other people's data), streamer agreement, tax handling of payouts,
  and keeping payout records (deleting an account keeps nothing; ask your
  accountant how long records must be kept and adjust `delete-account`).
- **App review**: Apple and Google review screen-broadcast and paid
  user-generated live content closely. Reporting, blocking, removal, 18+ and ID
  checks are in; have the moderation process and a contact ready for review.
- **Moderator tools**: reports land in the `reports` table; a small admin
  view to review them is the next build step.
- **Prices**: credit packs are set in the stores; amounts in PLN to be decided
  after the first test, as in the playbook.

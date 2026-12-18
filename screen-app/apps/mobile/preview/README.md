# Browser preview

Runs the real app screens in a browser with sample data: no Supabase, LiveKit
or store accounts needed. Live streams are replaced by drawn sample screens.

```bash
cd apps/mobile
npm install
APP_PREVIEW=1 npx expo start --web
```

Open the page, tap *Zacznij oglądać*, type any e-mail and any 6-digit code.
Add `?as=user` to the address to start signed in. Nothing here ships in the
real app: `metro.config.js` only swaps these files in when `APP_PREVIEW=1`.

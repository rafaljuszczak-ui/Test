// Learn more: https://docs.expo.dev/guides/customizing-metro/
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Browser preview with sample data and drawn screens instead of the backend and
// live video: APP_PREVIEW=1 npx expo start --web  (see preview/README.md).
// Real builds never set this, so nothing in preview/ ships in the app.
if (process.env.APP_PREVIEW === '1') {
  const p = (f) => path.join(__dirname, 'preview', f);
  const packages = {
    '@livekit/react-native': p('livekit.tsx'),
    '@livekit/react-native-webrtc': p('webrtc.tsx'),
  };
  const files = {
    [path.join(__dirname, 'src/lib/supabase.ts')]: p('supabase.ts'),
    [path.join(__dirname, 'src/lib/purchases.ts')]: p('purchases.ts'),
  };
  config.resolver.resolveRequest = (context, moduleName, platform) => {
    if (packages[moduleName]) return { type: 'sourceFile', filePath: packages[moduleName] };
    const result = context.resolveRequest(context, moduleName, platform);
    if (result.type === 'sourceFile' && files[result.filePath]) return { type: 'sourceFile', filePath: files[result.filePath] };
    return result;
  };
}

module.exports = config;

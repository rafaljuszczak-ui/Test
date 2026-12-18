// Expo reads app.json first, then this file. Everything that carries the app's
// name (store name, URL scheme, bundle and App Group ids) comes from brand.json.
const brand = require('./brand.json');

module.exports = ({ config }) => {
  const id = `app.${brand.slug}.mobile`;
  const group = `group.${id}`;
  return {
    ...config,
    name: brand.name,
    slug: brand.slug,
    scheme: brand.slug,
    ios: {
      ...config.ios,
      bundleIdentifier: id,
      infoPlist: {
        ...config.ios.infoPlist,
        RTCAppGroupIdentifier: group,
        RTCScreenSharingExtension: `${id}.broadcast`,
      },
      entitlements: { 'com.apple.security.application-groups': [group] },
    },
    android: { ...config.android, package: id },
  };
};

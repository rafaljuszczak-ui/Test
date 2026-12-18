# iOS screen sharing: the BroadcastExtension extension

On iPhone, an app can only capture the **whole screen** (including other apps)
through a *Broadcast Upload Extension*: a tiny second target that iOS runs while
the red "recording" pill is on. This folder holds that extension. It is adapted
from Jitsi Meet's open-source extension (Apache 2.0, see the licence file here),
which LiveKit's React Native SDK is built to talk to.

`app.json` already sets everything the main app needs:

| Setting | Value |
|---|---|
| App Group (main app entitlement) | `group.app.appname.mobile` |
| `RTCAppGroupIdentifier` (Info.plist) | `group.app.appname.mobile` |
| `RTCScreenSharingExtension` (Info.plist) | `app.appname.mobile.broadcast` |

What Expo cannot do for you is create the extension target itself. That is a
one-off, 10-minute job in Xcode on a Mac.

## One-off setup (Mac with Xcode)

1. **Generate the native project**
   ```bash
   cd apps/mobile
   npx expo prebuild -p ios
   open ios/*.xcworkspace
   ```
2. **Add the target.** File → New → Target → *Broadcast Upload Extension*.
   - Product name: `BroadcastExtension`
   - Bundle identifier: `app.appname.mobile.broadcast` (must match `RTCScreenSharingExtension`)
   - Untick *Include UI Extension*. Click *Activate* if asked.
3. **Replace the generated files.** Delete the `SampleHandler.swift` and
   `Info.plist` Xcode created in the new `BroadcastExtension` group, then drag in
   every `.swift` file, `Info.plist` and `BroadcastExtension.entitlements` from
   this folder (tick *Copy items if needed*, target = BroadcastExtension only).
4. **Build settings of the BroadcastExtension target**
   - *Info.plist File*: `BroadcastExtension/Info.plist`
   - *Code Signing Entitlements*: `BroadcastExtension/BroadcastExtension.entitlements`
   - *iOS Deployment Target*: same as the main app
5. **Signing & Capabilities**: for **both** the main app target and BroadcastExtension
   targets choose your team and add the *App Groups* capability with
   `group.app.appname.mobile`. (Create the group once in the Apple Developer
   portal under Identifiers → App Groups if Xcode does not do it for you.)
6. **Build to a real iPhone** (screen broadcast does not work in the simulator):
   ```bash
   npx expo run:ios --device
   ```
   In the app: Go live → *Start* → the system sheet appears → pick the app
   → *Start Broadcast*.

## Keeping it

`npx expo prebuild --clean` deletes the `ios/` folder and with it this target.
After step 6, either commit `apps/mobile/ios/` and stop using `--clean`, or
wrap these steps in a config plugin later. EAS Build uses whatever `ios/` folder
is committed, so once it is in git, `eas build -p ios` just works. Remember to
register the second bundle id (`app.appname.mobile.broadcast`) in App Store
Connect; EAS asks for credentials for both targets.

## Limits worth knowing

- iOS gives broadcast extensions about **50 MB of memory**. The uploader sends
  ~10 fps of downscaled frames to the main app over a local socket and stays
  well under that. Do not add image processing here; the privacy relay does it.
- Audio is ignored on purpose (`processSampleBuffer` only handles video).
- The red status-bar pill and the "Stop broadcast" control are iOS's, not ours,
  so users can always stop sharing, even if the app crashes.

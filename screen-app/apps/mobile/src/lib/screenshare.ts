import { Track, type LocalParticipant } from 'livekit-client';
import { findNodeHandle, NativeModules, Platform } from 'react-native';

/**
 * Starts sharing the whole phone screen.
 *
 * iOS: shows the system broadcast picker; the Broadcast Upload Extension
 * (see native/ios/BroadcastExtension) captures the screen even when the user
 * leaves the app. Android: MediaProjection with a foreground service, set up
 * by the LiveKit Expo plugin (enableScreenShareService).
 *
 * Audio is never published: other apps' sound is often copyrighted, and the
 * streamer's surroundings are private.
 */
export async function startScreenShare(participant: LocalParticipant, pickerRef: unknown) {
  if (Platform.OS === 'ios') {
    const reactTag = findNodeHandle(pickerRef as Parameters<typeof findNodeHandle>[0]);
    await NativeModules.LKRNScreenCapturePickerViewManager.show(reactTag);
  }
  await participant.setScreenShareEnabled(true, { audio: false });
}

/** Pause without tearing down the iOS broadcast: the track stays, frames stop. */
export async function setScreenShareMuted(participant: LocalParticipant, muted: boolean) {
  const publication = participant.getTrackPublication(Track.Source.ScreenShare);
  if (!publication) return;
  if (muted) await publication.mute();
  else await publication.unmute();
}

export async function stopScreenShare(participant: LocalParticipant) {
  await participant.setScreenShareEnabled(false);
}

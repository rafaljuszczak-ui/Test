import { AccessToken, TrackSource } from 'npm:livekit-server-sdk@2';

import { env } from './http.ts';

// Two rooms per stream:
//   raw-<id>    the streamer publishes here; only the privacy relay subscribes
//   relay-<id>  the relay republishes the delayed, filtered screen; viewers subscribe
// Viewers can never reach the raw room, so nothing skips the privacy filter.
export const rawRoom = (streamId: string) => `raw-${streamId}`;
export const relayRoom = (streamId: string) => `relay-${streamId}`;

export async function streamerToken(streamId: string): Promise<string> {
  const at = new AccessToken(env('LIVEKIT_API_KEY'), env('LIVEKIT_API_SECRET'), {
    identity: `s-${streamId}`,
    ttl: '6h',
  });
  at.addGrant({
    room: rawRoom(streamId),
    roomJoin: true,
    canPublish: true,
    canPublishSources: [TrackSource.SCREEN_SHARE], // no camera, no microphone
    canSubscribe: false,
    canPublishData: false,
  });
  return await at.toJwt();
}

export async function viewerToken(streamId: string, sessionId: string): Promise<string> {
  const at = new AccessToken(env('LIVEKIT_API_KEY'), env('LIVEKIT_API_SECRET'), {
    identity: `v-${sessionId}`,
    ttl: '4h',
  });
  at.addGrant({
    room: relayRoom(streamId),
    roomJoin: true,
    canPublish: false,
    canPublishData: false,
    canSubscribe: true,
    hidden: true, // viewers are invisible to everyone, including each other
  });
  return await at.toJwt();
}

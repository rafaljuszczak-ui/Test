// Stand-in for @livekit/react-native in the browser preview: instead of live
// video, each stream shows a drawn sample phone screen.
import { createContext, useContext, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

import { screenFor } from './data';
import { MockScreen } from './MockScreen';

const RoomToken = createContext<string>('');

const room = {
  localParticipant: {
    setScreenShareEnabled: async () => undefined,
    getTrackPublication: () => ({ mute: async () => undefined, unmute: async () => undefined }),
  },
  disconnect: async () => undefined,
};

export const registerGlobals = () => undefined;

export function LiveKitRoom({ token, children }: { token: string; children?: ReactNode; [k: string]: unknown }) {
  return <RoomToken.Provider value={token}>{children}</RoomToken.Provider>;
}

export const useRoomContext = () => room;

export function useTracks() {
  const token = useContext(RoomToken);
  return [{ token }];
}

export function VideoTrack({ trackRef, style }: { trackRef: { token: string }; style?: StyleProp<ViewStyle>; [k: string]: unknown }) {
  return <MockScreen kind={screenFor(trackRef.token)} style={style} />;
}

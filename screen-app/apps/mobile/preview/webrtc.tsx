// Stand-in for @livekit/react-native-webrtc in the browser preview.
import type { ComponentRef, Ref } from 'react';
import { View, type ViewProps } from 'react-native';

export function ScreenCapturePickerView(props: ViewProps & { ref?: Ref<ComponentRef<typeof View>> }) {
  return <View {...props} />;
}

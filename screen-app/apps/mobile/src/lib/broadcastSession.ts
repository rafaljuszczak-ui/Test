// Hand-off between the Go-live setup screen and the broadcast screen,
// so the LiveKit token never travels through a URL.
export type PendingBroadcast = {
  streamId: string;
  token: string;
  room: string;
  delaySeconds: number;
};

let pending: PendingBroadcast | null = null;

export function setPendingBroadcast(value: PendingBroadcast) {
  pending = value;
}

/** Read without clearing, so a re-render or remount of the broadcast screen keeps it. */
export function getPendingBroadcast(): PendingBroadcast | null {
  return pending;
}

export function clearPendingBroadcast() {
  pending = null;
}

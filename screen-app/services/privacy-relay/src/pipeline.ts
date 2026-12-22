import {
  LocalVideoTrack,
  Room,
  RoomEvent,
  TrackKind,
  TrackPublishOptions,
  TrackSource,
  VideoBufferType,
  VideoFrame,
  VideoSource,
  VideoStream,
  type RemoteTrack,
} from '@livekit/rtc-node';
import sharp from 'sharp';

import { analyzeLocal, blankStatusBar } from './frames.js';
import { coveringRemote, decide, type Box, type LocalSignals, type TimedRemote } from './policy.js';
import type { VisionClient } from './vision.js';

export type RelayOptions = {
  streamId: string;
  rawRoom: string;
  relayRoom: string;
  delaySeconds: number;
  allowedApps: string[];
  livekitUrl: string;
  subscriberToken: string;
  publisherToken: string;
  vision?: VisionClient;
  requireVision: boolean;
  fps: number;
  visionIntervalMs: number;
  width: number;
  height: number;
  onSevere: (streamId: string, reason: string) => void;
  onStopped: (streamId: string, reason: string) => void;
};

type Buffered = { ts: number; jpeg: Buffer; local: LocalSignals };

const NO_STREAMER_TIMEOUT_MS = 120_000;

/**
 * Decodes a buffered frame and blurs each box (other people in a chat) heavily,
 * with a margin, so a slightly late box still covers its text.
 */
export async function blurBoxes(jpeg: Buffer, boxes: readonly Box[]) {
  const base = sharp(jpeg).ensureAlpha();
  if (!boxes.length) return base.raw().toBuffer({ resolveWithObject: true });
  const { width = 0, height = 0 } = await base.metadata();
  const raw = await base.raw().toBuffer();
  const layers = await Promise.all(
    boxes.map(async (b) => {
      const mx = 0.02 * width, my = 0.012 * height;
      const left = Math.max(0, Math.floor(b.x * width - mx));
      const top = Math.max(0, Math.floor(b.y * height - my));
      const w = Math.min(width - left, Math.ceil(b.w * width + 2 * mx));
      const h = Math.min(height - top, Math.ceil(b.h * height + 2 * my));
      if (w < 2 || h < 2) return null;
      const input = await sharp(raw, { raw: { width, height, channels: 4 } })
        .extract({ left, top, width: w, height: h })
        .blur(24)
        .raw()
        .toBuffer();
      return { input, raw: { width: w, height: h, channels: 4 as const }, left, top };
    }),
  );
  return sharp(raw, { raw: { width, height, channels: 4 } })
    .composite(layers.filter((l) => l !== null))
    .raw()
    .toBuffer({ resolveWithObject: true });
}

/**
 * One stream: subscribe to the raw screen, hold every frame for `delaySeconds`,
 * check it, then publish either the frame or a "back soon" card to the relay room.
 */
export class StreamRelay {
  private readonly raw = new Room();
  private readonly relay = new Room();
  private source?: VideoSource;
  private placeholder?: VideoFrame;
  private buffer: Buffered[] = [];
  private remote: TimedRemote[] = [];
  private timer?: NodeJS.Timeout;
  private lastIngest = 0;
  private lastVision = 0;
  private lastRealFrameOut = 0;
  private lastPlaceholderOut = 0;
  private ticking = false;
  private stopped = false;
  private startedAt = Date.now();
  private sawStreamer = false;
  /** the streamer paused or pressed Hide: nothing they shared may go out, not even delayed frames */
  private hidden = false;
  /** goes up with every hide, so work that was already under way can tell it is out of date */
  private epoch = 0;

  /** With messages opted in, every output frame gets its own vision check, so blur boxes match what is on screen. */
  private readonly visionEveryMs: number;

  constructor(private readonly o: RelayOptions) {
    this.visionEveryMs = o.allowedApps.includes('messages') ? Math.round(1000 / o.fps) : o.visionIntervalMs;
  }

  async start() {
    this.placeholder = await this.renderPlaceholder();
    this.source = new VideoSource(this.o.width, this.o.height);

    await this.relay.connect(this.o.livekitUrl, this.o.publisherToken);
    const track = LocalVideoTrack.createVideoTrack('screen', this.source);
    await this.relay.localParticipant!.publishTrack(
      track,
      new TrackPublishOptions({ source: TrackSource.SOURCE_SCREENSHARE, simulcast: false }),
    );

    this.raw.on(RoomEvent.TrackSubscribed, (remoteTrack: RemoteTrack, publication) => {
      if (remoteTrack.kind === TrackKind.KIND_VIDEO) {
        this.sawStreamer = true;
        if (publication.muted) this.hide();
        else this.unhide();
        this.consume(remoteTrack).catch((e) => console.error(`[${this.o.streamId}] consume`, e));
      }
    });
    // the app mutes the track for Pause and Hide
    this.raw.on(RoomEvent.TrackMuted, (publication) => {
      if (publication.kind === TrackKind.KIND_VIDEO) this.hide();
    });
    this.raw.on(RoomEvent.TrackUnmuted, (publication) => {
      if (publication.kind === TrackKind.KIND_VIDEO) this.unhide();
    });
    this.raw.on(RoomEvent.ParticipantDisconnected, (participant) => {
      if (participant.identity.startsWith('s-')) this.stop('streamer_left');
    });
    await this.raw.connect(this.o.livekitUrl, this.o.subscriberToken);

    this.timer = setInterval(() => this.tick(), Math.round(1000 / this.o.fps));
  }

  /** Drops everything still waiting in the delay and shows the "back soon" card now. */
  hide() {
    this.hidden = true;
    this.epoch += 1;
    this.buffer = [];
    this.remote = [];
    this.showPlaceholder(Date.now());
  }

  /** Frames flow again; viewers see them once the full delay has passed. */
  unhide() {
    this.hidden = false;
  }

  async stop(reason: string) {
    if (this.stopped) return;
    this.stopped = true;
    if (this.timer) clearInterval(this.timer);
    this.buffer = [];
    await Promise.allSettled([this.raw.disconnect(), this.relay.disconnect()]);
    await this.source?.close().catch(() => undefined);
    this.o.onStopped(this.o.streamId, reason);
  }

  private async consume(track: RemoteTrack) {
    const stream = new VideoStream(track);
    const minGap = 1000 / this.o.fps;
    for await (const event of stream) {
      if (this.stopped) break;
      if (this.hidden) continue;
      const now = Date.now();
      if (now - this.lastIngest < minGap) continue; // sample down to the output rate
      this.lastIngest = now;
      this.ingest(event.frame, now).catch((e) => console.error(`[${this.o.streamId}] ingest`, e));
    }
  }

  private async ingest(frame: VideoFrame, ts: number) {
    const epoch = this.epoch;
    const rgba = frame.convert(VideoBufferType.RGBA);
    const input = Buffer.from(rgba.data.buffer, rgba.data.byteOffset, rgba.data.byteLength);
    const { data, info } = await sharp(input, { raw: { width: rgba.width, height: rgba.height, channels: 4 } })
      .resize({ width: this.o.width, height: this.o.height, fit: 'contain', background: '#000000' })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    blankStatusBar(data, info.width, info.height);
    const local = analyzeLocal(data, info.width, info.height);
    // keep frames as JPEG while they wait: ~80 KB instead of ~2.5 MB each
    const jpeg = await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
      .jpeg({ quality: 70 })
      .toBuffer();
    if (epoch !== this.epoch) return; // hidden while this frame was being prepared
    this.buffer.push({ ts, jpeg, local });

    if (this.o.vision && ts - this.lastVision >= this.visionEveryMs) {
      this.lastVision = ts;
      this.o.vision
        .classify(jpeg)
        .then((signals) => this.remote.push({ ts, signals }))
        .catch((e) => {
          console.warn(`[${this.o.streamId}] vision failed`, e instanceof Error ? e.message : e);
          this.remote.push({ ts, signals: null }); // a failed check blocks its window
        });
    }
  }

  private async tick() {
    if (this.ticking || this.stopped || !this.source) return;
    this.ticking = true;
    try {
      const epoch = this.epoch;
      const now = Date.now();
      if (!this.sawStreamer && now - this.startedAt > NO_STREAMER_TIMEOUT_MS) {
        await this.stop('streamer_never_joined');
        return;
      }

      const due = now - this.o.delaySeconds * 1000;
      let frame: Buffered | undefined;
      while (this.buffer.length && this.buffer[0].ts <= due) frame = this.buffer.shift();

      // forget vision results older than anything still waiting
      const oldest = this.buffer[0]?.ts ?? due;
      this.remote = this.remote.filter((r) => r.ts >= oldest - 5000);

      if (!frame) {
        // paused, hidden or no frames: show the card instead of freezing on the last frame
        if ((this.hidden || now - this.lastRealFrameOut > 2000) && now - this.lastPlaceholderOut > 1000) this.showPlaceholder(now);
        return;
      }

      const remote = this.o.vision ? coveringRemote(this.remote, frame.ts, this.visionEveryMs * 0.75) : null;
      const decision = decide({
        local: frame.local,
        remote,
        allowedApps: this.o.allowedApps,
        requireRemote: this.o.requireVision,
      });

      if (decision.severe) this.o.onSevere(this.o.streamId, decision.reason);
      if (!decision.allow) {
        this.showPlaceholder(now);
        return;
      }

      const { data, info } = await blurBoxes(frame.jpeg, decision.redact ?? []);
      if (epoch !== this.epoch) return; // hidden while this frame was being blurred
      this.source.captureFrame(new VideoFrame(new Uint8Array(data), info.width, info.height, VideoBufferType.RGBA));
      this.lastRealFrameOut = now;
    } catch (e) {
      console.error(`[${this.o.streamId}] tick`, e);
    } finally {
      this.ticking = false;
    }
  }

  private showPlaceholder(now: number) {
    if (this.placeholder && this.source) {
      this.source.captureFrame(this.placeholder);
      this.lastPlaceholderOut = now;
    }
  }

  private async renderPlaceholder(): Promise<VideoFrame> {
    const { width, height } = this.o;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
      <rect width="100%" height="100%" fill="#000"/>
      <text x="50%" y="48%" fill="#D4FF3A" font-family="sans-serif" font-size="40" font-weight="800" text-anchor="middle">Zaraz wracam</text>
      <text x="50%" y="53%" fill="#AEAEB2" font-family="sans-serif" font-size="28" text-anchor="middle">Back soon</text>
    </svg>`;
    const { data, info } = await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    return new VideoFrame(new Uint8Array(data), info.width, info.height, VideoBufferType.RGBA);
  }
}

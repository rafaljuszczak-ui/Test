import assert from 'node:assert/strict';
import { test } from 'node:test';

import sharp from 'sharp';

import { StreamRelay, type RelayOptions } from './pipeline.js';

const clean = { app: 'browser', privateText: false, nudity: false, minor: false, keyboard: false };

/** A relay with a fake video output and frames already past their delay. No LiveKit involved. */
async function relayWithWaitingFrames() {
  const jpeg = await sharp({ create: { width: 54, height: 117, channels: 3, background: '#fff' } }).jpeg().toBuffer();
  const relay = new StreamRelay({
    streamId: 't', delaySeconds: 15, allowedApps: ['browser'], vision: {}, requireVision: true, fps: 4, visionIntervalMs: 1000,
  } as unknown as RelayOptions);
  const out: string[] = [];
  const card = {};
  const inner = relay as unknown as {
    source: unknown; placeholder: unknown; sawStreamer: boolean; buffer: unknown[]; remote: unknown[]; tick(): Promise<void>;
  };
  inner.source = { captureFrame: (f: unknown) => out.push(f === card ? 'card' : 'screen') };
  inner.placeholder = card;
  inner.sawStreamer = true;
  const fill = () => {
    const ts = Date.now() - 15_000;
    inner.buffer.push({ ts, jpeg, local: { keyboardLikely: false, blank: false } });
    inner.remote.push({ ts, signals: clean });
  };
  fill();
  return { relay, inner, out, fill };
}

test('a checked frame goes out once its delay has passed', async () => {
  const { inner, out } = await relayWithWaitingFrames();
  await inner.tick();
  assert.deepEqual(out, ['screen']);
});

test('hide shows the card at once and drops every waiting frame', async () => {
  const { relay, inner, out } = await relayWithWaitingFrames();
  relay.hide();
  assert.deepEqual(out, ['card']);
  await inner.tick();
  assert.ok(!out.includes('screen'));
});

test('a frame already being prepared when the streamer hides is not sent', async () => {
  const { relay, inner, out } = await relayWithWaitingFrames();
  const ticking = inner.tick();
  relay.hide();
  await ticking;
  assert.deepEqual(out, ['card']);
});

test('frames flow again after unhide', async () => {
  const { relay, inner, out, fill } = await relayWithWaitingFrames();
  relay.hide();
  relay.unhide();
  fill();
  await inner.tick();
  assert.equal(out.at(-1), 'screen');
});

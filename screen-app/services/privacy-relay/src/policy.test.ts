import assert from 'node:assert/strict';
import { test } from 'node:test';

import { blankStatusBar, keyboardLikely } from './frames.js';
import { coveringRemote, decide, type RemoteSignals } from './policy.js';
import { parseSignals } from './vision.js';

const clean: RemoteSignals = { app: 'browser', privateText: false, nudity: false, minor: false, keyboard: false };
const noLocal = { keyboardLikely: false, blank: false };

test('allows a clean frame from an allowed app', () => {
  assert.equal(decide({ local: noLocal, remote: clean, allowedApps: ['browser'], requireRemote: true }).allow, true);
});

test('blocks apps the streamer did not allow, and chats always', () => {
  assert.equal(decide({ local: noLocal, remote: { ...clean, app: 'games' }, allowedApps: ['browser'], requireRemote: true }).allow, false);
  assert.equal(decide({ local: noLocal, remote: { ...clean, app: 'chat' }, allowedApps: ['browser', 'social'], requireRemote: true }).allow, false);
});

test('blocks private text, keyboards, nudity and minors; the last two are severe', () => {
  const base = { local: noLocal, allowedApps: ['browser'], requireRemote: true };
  assert.equal(decide({ ...base, remote: { ...clean, privateText: true } }).allow, false);
  assert.equal(decide({ ...base, remote: { ...clean, keyboard: true } }).allow, false);
  assert.deepEqual(decide({ ...base, remote: { ...clean, nudity: true } }), { allow: false, reason: 'nudity', severe: true });
  assert.deepEqual(decide({ ...base, remote: { ...clean, minor: true } }), { allow: false, reason: 'minor', severe: true });
});

test('fails closed when the vision check is missing', () => {
  assert.equal(decide({ local: noLocal, remote: null, allowedApps: ['browser'], requireRemote: true }).allow, false);
  assert.equal(decide({ local: noLocal, remote: null, allowedApps: ['browser'], requireRemote: false }).allow, true);
});

test('messages: only when opted in, only with blur boxes, typing allowed', () => {
  const chat: RemoteSignals = { ...clean, app: 'chat', keyboard: true, redact: [{ x: 0, y: 0.1, w: 0.7, h: 0.05 }] };
  const typing = { keyboardLikely: true, blank: false };
  assert.equal(decide({ local: typing, remote: chat, allowedApps: ['browser'], requireRemote: true }).allow, false);
  const ok = decide({ local: typing, remote: chat, allowedApps: ['browser', 'messages'], requireRemote: true });
  assert.equal(ok.allow, true);
  assert.deepEqual(ok.redact, chat.redact);
  const noBoxes = decide({ local: typing, remote: { ...chat, redact: undefined }, allowedApps: ['messages'], requireRemote: true });
  assert.deepEqual(noBoxes, { allow: false, reason: 'chat_unredacted', severe: false });
  assert.equal(decide({ local: typing, remote: { ...chat, privateText: true }, allowedApps: ['messages'], requireRemote: true }).allow, false);
  assert.equal(decide({ local: typing, remote: { ...chat, app: 'email' }, allowedApps: ['messages'], requireRemote: true }).allow, false);
  assert.equal(decide({ local: typing, remote: { ...chat, nudity: true }, allowedApps: ['messages'], requireRemote: true }).severe, true);
});

test('vision answers with malformed blur boxes are rejected', () => {
  const base = { app: 'chat', privateText: false, nudity: false, minor: false, keyboard: false };
  assert.deepEqual(parseSignals({ ...base, redact: [{ x: 0.1, y: 0.2, w: 0.3, h: 0.04 }] }).redact, [{ x: 0.1, y: 0.2, w: 0.3, h: 0.04 }]);
  assert.equal(parseSignals(base).redact, undefined);
  assert.throws(() => parseSignals({ ...base, redact: [{ x: 2, y: 0, w: 1, h: 1 }] }));
  assert.throws(() => parseSignals({ ...base, redact: 'all' }));
});

test('a local keyboard hit blocks even when vision says clean', () => {
  assert.equal(decide({ local: { keyboardLikely: true, blank: false }, remote: clean, allowedApps: ['browser'], requireRemote: true }).allow, false);
});

test('coveringRemote picks the nearest sample within the window, and failed checks count', () => {
  const list = [
    { ts: 1000, signals: clean },
    { ts: 2000, signals: null },
    { ts: 3000, signals: { ...clean, app: 'games' } },
  ];
  assert.equal(coveringRemote(list, 1100, 750)?.app, 'browser');
  assert.equal(coveringRemote(list, 2100, 750), null);
  assert.equal(coveringRemote(list, 2900, 750)?.app, 'games');
  assert.equal(coveringRemote(list, 5000, 750), null);
});

// --- keyboard heuristic on synthetic frames --------------------------------
const W = 540;
const H = 1170;

function canvas(bg: number) {
  const data = new Uint8Array(W * H * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = data[i + 1] = data[i + 2] = bg;
    data[i + 3] = 255;
  }
  return data;
}

function rect(data: Uint8Array, x0: number, y0: number, w: number, h: number, v: number) {
  for (let y = y0; y < Math.min(H, y0 + h); y++) {
    for (let x = x0; x < Math.min(W, x0 + w); x++) {
      const i = (y * W + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = v;
    }
  }
}

test('detects a 4-row phone keyboard', () => {
  const frame = canvas(235);
  rect(frame, 0, 760, W, H - 760, 200); // keyboard tray
  for (let row = 0; row < 4; row++) {
    for (let k = 0; k < 10; k++) rect(frame, 8 + k * 53, 790 + row * 92, 46, 70, 255);
  }
  assert.equal(keyboardLikely(frame, W, H), true);
});

test('does not flag a page of text or a blank screen', () => {
  const text = canvas(255);
  for (let line = 0; line < 40; line++) {
    for (let x = 10; x < W - 10; x += 9) rect(text, x, 40 + line * 28, 4 + (x % 3), 14, 20);
  }
  assert.equal(keyboardLikely(text, W, H), false);
  assert.equal(keyboardLikely(canvas(0), W, H), false);
});

test('status bar strip is painted black, the rest untouched', () => {
  const frame = canvas(200);
  blankStatusBar(frame, W, H);
  assert.equal(frame[0], 0);
  assert.equal(frame[(Math.round(H * 0.06) - 1) * W * 4], 0);
  assert.equal(frame[Math.round(H * 0.06) * W * 4], 200);
});

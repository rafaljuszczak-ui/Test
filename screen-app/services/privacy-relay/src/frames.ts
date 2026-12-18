// Fast on-server checks on raw RGBA frames. These are a safety net only:
// the vision service (vision.ts) is what actually recognises chats, names
// and nudity. Keep these cheap; they run on every buffered frame.
import type { LocalSignals } from './policy.js';

function lum(data: Uint8Array, i: number): number {
  return 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
}

/**
 * Phone keyboards draw 3–4 rows of ~10 evenly spaced keys in the bottom of the
 * screen. A scanline through a key row crosses ~20 key edges; a scanline
 * through text crosses far more, and through images or blank space far fewer.
 */
export function keyboardLikely(rgba: Uint8Array, width: number, height: number): boolean {
  const startY = Math.floor(height * 0.6);
  let rows = 0;
  let keyRows = 0;
  let bands = 0;
  let inBand = false;

  for (let y = startY; y < height; y += 2) {
    rows += 1;
    let transitions = 0;
    let lastEdge = -10;
    let prev = lum(rgba, (y * width) * 4);
    for (let x = 1; x < width; x += 1) {
      const current = lum(rgba, (y * width + x) * 4);
      if (Math.abs(current - prev) > 18 && x - lastEdge >= 4) {
        transitions += 1;
        lastEdge = x;
      }
      prev = current;
    }
    const isKeyRow = transitions >= 14 && transitions <= 32;
    if (isKeyRow) {
      keyRows += 1;
      if (!inBand) {
        bands += 1;
        inBand = true;
      }
    } else {
      inBand = false;
    }
  }
  return rows > 0 && keyRows / rows >= 0.3 && bands >= 3;
}

export function isBlank(rgba: Uint8Array, width: number, height: number): boolean {
  let dark = 0;
  let total = 0;
  for (let i = 0; i < width * height * 4; i += 4 * 7) {
    total += 1;
    if (lum(rgba, i) < 12) dark += 1;
  }
  return total > 0 && dark / total > 0.98;
}

export function analyzeLocal(rgba: Uint8Array, width: number, height: number): LocalSignals {
  return { keyboardLikely: keyboardLikely(rgba, width, height), blank: isBlank(rgba, width, height) };
}

/**
 * Paints the top strip black: the streamer's status bar can show notification
 * icons, carrier and other hints about their life. Mutates `rgba` in place.
 */
export function blankStatusBar(rgba: Uint8Array, width: number, height: number, ratio = 0.06) {
  const rows = Math.round(height * ratio);
  for (let i = 0; i < rows * width * 4; i += 4) {
    rgba[i] = rgba[i + 1] = rgba[i + 2] = 0;
    rgba[i + 3] = 255;
  }
}

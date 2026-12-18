import assert from 'node:assert/strict';
import { test } from 'node:test';

import sharp from 'sharp';

import { blurBoxes } from './pipeline.js';

test('blurBoxes smears text inside a box and leaves the rest of the frame alone', async () => {
  const width = 200, height = 400;
  // white frame with sharp black stripes everywhere (stand-in for text)
  const raw = Buffer.alloc(width * height * 4, 255);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x += 4) raw.fill(0, (y * width + x) * 4, (y * width + x) * 4 + 3);
  const jpeg = await sharp(raw, { raw: { width, height, channels: 4 } }).jpeg({ quality: 95 }).toBuffer();
  const { data } = await blurBoxes(jpeg, [{ x: 0.25, y: 0.25, w: 0.5, h: 0.25 }]);
  const contrast = (y: number) => {
    let min = 255, max = 0;
    for (let x = 60; x < 140; x++) { const v = data[(y * width + x) * 4]; min = Math.min(min, v); max = Math.max(max, v); }
    return max - min;
  };
  assert.ok(contrast(150) < 40, 'stripes inside the box are smeared');
  assert.ok(contrast(350) > 150, 'stripes outside the box stay sharp');
});

import { expect, test } from 'vitest';
import { Match } from '../src/game/Match';
import { identify } from '../src/vision/ColorDetector';
test('host enforces rate and damage', () => {
  const m = new Match(); m.join(); m.join(); m.mode = 'fight'; m.phase = 'play'; m.time = 180;
  for (let i = 0; i < 9; i++) m.act(0, { t: 'fire', target: 1, dir: [0, 0, -1] });
  expect(m.players[1]!.hp).toBe(180);
});
test('detector picks the band and rejects grey', () => {
  const red = new Uint8ClampedArray([255, 0, 0, 255]), grey = new Uint8ClampedArray([90, 90, 90, 255]);
  const bands = [{ id: 1, hsv: [0, 1, 1] as [number, number, number] }];
  expect(identify(red, bands)).toBe(1); expect(identify(grey, bands)).toBe(-1);
});

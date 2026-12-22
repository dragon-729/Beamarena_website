import { expect, test } from 'vitest';
import { QualityManager } from '../src/render/QualityManager';
test('lowers on slow frames with hysteresis', () => {
  const q = new QualityManager(); expect(q.reset('auto', 8)).toBe(1);
  expect(q.sample(30)).toBeNull(); expect(q.sample(30)).toBe(0.8); expect(q.sample(58)).toBeNull();
});

import { expect, test } from 'vitest';
import { FixedStep } from '../src/core/GameLoop';
test('one second at 30fps gives 60 steps', () => {
  const l = new FixedStep(); let n = 0;
  for (let i = 0; i < 30; i++) l.advance(1 / 30, () => n++);
  expect(n).toBe(60);
});
test('long stall is clamped', () => { let n = 0; new FixedStep().advance(10, () => n++); expect(n).toBe(15); });

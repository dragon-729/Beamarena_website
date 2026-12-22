import { expect, test } from 'vitest';
import { Solo } from '../src/game/Solo';
const ahead = { x: 0, y: 0, z: -1 };
const shots = (weapon: number) => {
  const g = new Solo(); g.weapon = weapon; let n = 0;
  for (let i = 0; i < 60; i++) { if (g.fire(ahead) !== 'none') n++; g.update(1 / 60); }
  return n;
};
test('fire rate', () => { expect(shots(0)).toBe(4); expect(shots(1)).toBe(8); });
test('shield blocks damage', () => {
  const g = new Solo('hard', () => 0); g.update(1 / 60); g.drones[0]!.wait = 0;
  g.raiseShield(); g.update(1 / 60); expect(g.hp).toBe(200);
});
test('respawn and match end', () => {
  const g = new Solo(); g.hp = 0; g.respawn = 5;
  for (let i = 0; i < 301; i++) g.update(1 / 60);
  expect(g.hp).toBe(200);
  for (let i = 0; i < 11000; i++) g.update(1 / 60);
  expect(g.over).toBe(true);
});

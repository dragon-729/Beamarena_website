import { expect, test } from 'vitest';
import { Match } from '../src/game/Match';
import { histogram, matchCloth } from '../src/vision/Identify';
test('host enforces rate and damage', () => {
  const m = new Match(); m.join(); m.join(); m.phase = 'play'; m.time = 300;
  for (let i = 0; i < 9; i++) m.act(0, { t: 'fire', target: 1 });
  expect(m.players[1]!.hp).toBe(180);
  m.players[1]!.hp = 0; m.update(0.1); expect([m.phase, m.winner]).toEqual(['over', 0]);
});
test('clothes match the right player and reject others', () => {
  const red = histogram(new Uint8ClampedArray([255, 0, 0, 255])), blue = histogram(new Uint8ClampedArray([0, 0, 255, 255]));
  const list = [{ id: 1, profile: { face: [], cloth: red } }];
  expect(matchCloth(red, list)).toBe(1); expect(matchCloth(blue, list)).toBe(-1);
});

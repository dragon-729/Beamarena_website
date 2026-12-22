import { expect, test } from 'vitest';
import { Solo } from '../src/game/Solo';
const ahead = { x: 0, y: 0, z: -1 };
test('death or time-up ends the match', () => {
  const g = new Solo(); g.hp = 0; expect(g.over).toBe(true);
  const h = new Solo(); h.time = 0.01; h.update(0.02); expect(h.over).toBe(true);
});

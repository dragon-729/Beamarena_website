import type { Hsv } from '../vision/ColorDetector';
export type Action =
  | { t: 'ready' | 'shield' | 'reload' | 'swap' | 'ping' }
  | { t: 'fire' | 'grenade'; target: number; dir: [number, number, number] }
  | { t: 'band'; target: number; hsv: Hsv };
export type ClientMsg = { v: 1; seq: number } & (Action | { t: 'hello'; pid: string });
export function parse(m: any): ClientMsg | null {
  if (!m || m.v !== 1 || !Number.isSafeInteger(m.seq)) return null;
  const slot = Number.isInteger(m.target) && m.target >= -1 && m.target < 6;
  switch (m.t) {
    case 'ready': case 'shield': case 'reload': case 'swap': case 'ping': return m;
    case 'fire': case 'grenade': return slot && Array.isArray(m.dir) && m.dir.length === 3 && m.dir.every((n: unknown) => typeof n === 'number' && Number.isFinite(n)) ? m : null;
    case 'band': return slot && Array.isArray(m.hsv) && m.hsv.length === 3 && m.hsv.every((n: unknown) => typeof n === 'number' && Number.isFinite(n)) ? m : null;
    case 'hello': return typeof m.pid === 'string' && m.pid.length > 7 && m.pid.length < 64 ? m : null;
    default: return null;
  }
}

export type Action =
  | { t: 'ready' | 'reload' | 'ping' }
  | { t: 'fire'; target: number }
  | { t: 'profile'; face: number[]; cloth: number[] };
export type ClientMsg = { v: 1; seq: number } & (Action | { t: 'hello'; pid: string });
export function parse(m: any): ClientMsg | null {
  if (!m || m.v !== 1 || !Number.isSafeInteger(m.seq)) return null;
  const slot = Number.isInteger(m.target) && m.target >= -1 && m.target < 6;
  const nums = (a: unknown, n: number) => Array.isArray(a) && a.length === n && a.every(x => Number.isFinite(x));
  switch (m.t) {
    case 'ready': case 'reload': case 'ping': return m;
    case 'fire': return slot ? m : null;
    case 'profile': return nums(m.face, 128) && nums(m.cloth, 15) ? m : null;
    case 'hello': return typeof m.pid === 'string' && m.pid.length > 7 && m.pid.length < 64 ? m : null;
    default: return null;
  }
}

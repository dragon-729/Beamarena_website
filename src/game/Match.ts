import { MAX_HP, WEAPONS } from './Solo';
import type { Profile } from '../vision/Identify';
import type { Action } from '../net/MessageProtocol';
const fresh = () => ({ hp: MAX_HP, ammo: WEAPONS[0].mag as number, nextShot: 0, reloading: 0 });
export type Player = ReturnType<typeof fresh> & { id: number; on: boolean; ready: boolean; profile: Profile | null };
/** last player standing wins; on time-out the highest HP wins */
export interface Snapshot { phase: 'lobby' | 'countdown' | 'play' | 'over'; time: number; players: Player[]; winner: number }
export type View = Snapshot;

export class Match implements Snapshot {
  phase: Snapshot['phase'] = 'lobby'; time = 0; players: Player[] = []; winner = -1;
  private clock = 0;
  join(): Player | null {
    if (this.phase !== 'lobby' || this.players.length >= 6) return null;
    let id = 0; while (this.players.some(p => p.id === id)) id++;
    const p: Player = { ...fresh(), id, on: true, ready: false, profile: null };
    this.players.push(p); return p;
  }
  leave(id: number): void {
    const p = this.players.find(q => q.id === id); if (!p) return;
    p.on = false; if (this.phase === 'lobby') this.players = this.players.filter(q => q !== p);
  }
  start(): string | null {
    const ps = this.players;
    if (ps.length < 2) return 'Need at least 2 players.';
    if (ps.some(p => !p.profile)) return 'Every player must add a photo.';
    if (ps.some(p => !p.ready)) return 'Everyone must tap Ready.';
    for (const p of ps) Object.assign(p, fresh());
    this.winner = -1;
    this.phase = 'countdown'; this.time = 3; return null;
  }
  toLobby(): void { this.phase = 'lobby'; this.players = this.players.filter(p => p.on); for (const p of this.players) p.ready = false; }
  view(): View { return { phase: this.phase, time: this.time, players: this.players, winner: this.winner }; }
  private end(): void {
    const alive = this.players.filter(p => p.on && p.hp > 0).sort((a, b) => b.hp - a.hp);
    this.winner = alive[0] && alive[0].hp !== alive[1]?.hp ? alive[0].id : -1; // -1 = draw
    this.phase = 'over';
  }
  update(dt: number): void {
    this.clock += dt;
    if (this.phase === 'countdown' && (this.time -= dt) <= 0) { this.phase = 'play'; this.time = 300; return; }
    if (this.phase !== 'play') return;
    if ((this.time -= dt) <= 0) { this.time = 0; this.end(); return; }
    if (this.players.filter(p => p.on && p.hp > 0).length <= 1) { this.end(); return; }
    for (const p of this.players) {
      if (p.reloading > 0 && (p.reloading -= dt) <= 0) p.ammo = WEAPONS[0].mag;
    }
  }
  private wound(p: Player, dmg: number): void { p.hp = Math.max(0, p.hp - dmg); }
  /** host-side validation */
  act(id: number, a: Action): string | null {
    const p = this.players.find(q => q.id === id); if (!p) return null;
    if (this.phase === 'lobby') {
      if (a.t === 'ready') p.ready = !p.ready;
      if (a.t === 'profile') p.profile = { face: a.face, cloth: a.cloth };
      return null;
    }
    if (this.phase !== 'play' || p.hp <= 0) return null;
    const w = WEAPONS[0];
    if (a.t === 'reload') { if (p.reloading <= 0 && p.ammo < w.mag) p.reloading = w.reload; }
    else if (a.t === 'fire') {
      // 0.1 s tolerance for network jitter; the average rate stays capped
      if (p.reloading > 0 || p.ammo <= 0 || this.clock < p.nextShot - 0.1) return null;
      p.nextShot = Math.max(this.clock, p.nextShot) + 1 / w.rate;
      if (--p.ammo === 0) p.reloading = w.reload;
      const q = this.players.find(x => x.id === a.target);
      if (q && q !== p && q.on) this.wound(q, w.dmg);
    }
    return null;
  }
}

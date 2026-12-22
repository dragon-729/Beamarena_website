import { MAX_HP, Solo, WEAPONS, type Drone, type Vec } from './Solo';
import { hueGap, type Hsv } from '../vision/ColorDetector';
import type { Action } from '../net/MessageProtocol';
const fresh = () => ({ hp: MAX_HP, weapon: 0, ammo: WEAPONS.map(w => w.mag as number), nextShot: 0, reloading: 0, shield: 0, shieldWait: 0, grenades: 2, respawn: 0 });
export type Player = ReturnType<typeof fresh> & { id: number; on: boolean; ready: boolean; score: number; band: Hsv | null };
/** drones: most drone kills wins. fight: every player for themselves, drones attack too */
export interface Snapshot { mode: 'drones' | 'fight'; phase: 'lobby' | 'countdown' | 'play' | 'over'; time: number; players: Player[] }
export interface View extends Snapshot { drones: Pick<Drone, 'alive' | 'type' | 'x' | 'y' | 'z'>[]; from: Vec }

export class Match implements Snapshot {
  mode: Snapshot['mode'] = 'drones'; phase: Snapshot['phase'] = 'lobby'; time = 0; players: Player[] = [];
  private clock = 0;
  readonly swarms = new Map<number, Solo>();
  join(): Player | null {
    if (this.phase !== 'lobby' || this.players.length >= 6) return null;
    let id = 0; while (this.players.some(p => p.id === id)) id++;
    const p: Player = { ...fresh(), id, on: true, ready: false, score: 0, band: null };
    this.players.push(p); return p;
  }
  leave(id: number): void {
    const p = this.players.find(q => q.id === id); if (!p) return;
    p.on = false; if (this.phase === 'lobby') this.players = this.players.filter(q => q !== p);
  }
  start(): string | null {
    const ps = this.players;
    if (ps.length < 2) return 'Need at least 2 players.';
    if (this.mode === 'fight' && ps.some(p => !p.band)) return 'Scan every player’s band first.';
    if (ps.some(p => !p.ready)) return 'Everyone must tap Ready.';
    this.swarms.clear();
    for (const p of ps) { Object.assign(p, fresh(), { score: 0 }); this.swarms.set(p.id, new Solo(this.mode === 'fight' ? 'easy' : 'medium')); }
    this.phase = 'countdown'; this.time = 3; return null;
  }
  toLobby(): void { this.phase = 'lobby'; this.swarms.clear(); this.players = this.players.filter(p => p.on); for (const p of this.players) p.ready = false; }
  view(id: number): View {
    const w = this.swarms.get(id);
    return { mode: this.mode, phase: this.phase, time: this.time, players: this.players,
      drones: w?.drones.map(({ alive, type, x, y, z }) => ({ alive, type, x, y, z })) ?? [], from: w?.hitFrom ?? { x: 0, y: 0, z: 0 } };
  }
  update(dt: number): void {
    this.clock += dt;
    if (this.phase === 'countdown' && (this.time -= dt) <= 0) { this.phase = 'play'; this.time = 180; return; }
    if (this.phase !== 'play') return;
    if ((this.time -= dt) <= 0) { this.time = 0; this.phase = 'over'; return; }
    for (const p of this.players) {
      p.shield = Math.max(0, p.shield - dt); p.shieldWait = Math.max(0, p.shieldWait - dt);
      if (p.reloading > 0 && (p.reloading -= dt) <= 0) p.ammo[p.weapon] = WEAPONS[p.weapon]!.mag;
      if (p.respawn > 0 && (p.respawn -= dt) <= 0) Object.assign(p, fresh(), { weapon: p.weapon });
      const w = this.swarms.get(p.id); if (!w || !p.on) continue;
      w.hp = 1e6; w.time = 180; w.update(dt); // the swarm only moves drones; health lives on the player
      const dmg = 1e6 - w.hp;
      if (dmg > 0 && p.respawn <= 0 && p.shield <= 0) this.wound(p, dmg);
    }
  }
  private wound(p: Player, dmg: number): boolean {
    p.hp = Math.max(0, p.hp - dmg);
    if (p.hp > 0) return false;
    p.respawn = 5; return true;
  }
  /** host-side validation; returns a message for the sender when refused with a reason */
  act(id: number, a: Action): string | null {
    const p = this.players.find(q => q.id === id); if (!p) return null;
    if (this.phase === 'lobby') {
      if (a.t === 'ready') p.ready = !p.ready;
      if (a.t === 'band') {
        const q = this.players.find(x => x.id === a.target); if (!q || q === p) return null;
        if (this.players.some(x => x !== q && x.band && hueGap(x.band[0], a.hsv[0]) < 30)) return 'Colour too close to another band. Use a different one.';
        q.band = a.hsv;
      }
      return null;
    }
    if (this.phase !== 'play' || p.respawn > 0) return null;
    const w = WEAPONS[p.weapon]!;
    if (a.t === 'swap') { p.weapon = (p.weapon + 1) % WEAPONS.length; p.reloading = 0; p.nextShot = this.clock + 0.3; }
    else if (a.t === 'reload') { if (p.reloading <= 0 && p.ammo[p.weapon]! < w.mag) p.reloading = w.reload; }
    else if (a.t === 'shield') { if (p.shieldWait <= 0) { p.shield = 3; p.shieldWait = 20; } }
    else if (a.t === 'fire' || a.t === 'grenade') {
      if (a.t === 'fire') {
        // 0.1 s tolerance for network jitter; the average rate stays capped
        if (p.reloading > 0 || p.ammo[p.weapon]! <= 0 || this.clock < p.nextShot - 0.1) return null;
        p.nextShot = Math.max(this.clock, p.nextShot) + 1 / w.rate;
        if (--p.ammo[p.weapon]! === 0) p.reloading = w.reload;
      } else { if (p.grenades <= 0) return null; p.grenades--; }
      const q = this.mode === 'fight' ? this.players.find(x => x.id === a.target) : undefined;
      const opponent = q && q !== p && q.on && q.respawn <= 0 ? q : null;
      if (opponent && opponent.shield <= 0 && this.wound(opponent, a.t === 'fire' ? w.dmg : 50)) p.score++;
      const swarm = this.swarms.get(id); if (!swarm || (opponent && a.t === 'fire')) return null;
      const len = Math.hypot(...a.dir) || 1, dir = { x: a.dir[0] / len, y: a.dir[1] / len, z: a.dir[2] / len };
      const before = swarm.kills;
      if (a.t === 'fire') swarm.shoot(dir, w.dmg); else { swarm.grenades = 1; swarm.grenade(dir); }
      if (this.mode === 'drones') p.score += swarm.kills - before;
    }
    return null;
  }
}

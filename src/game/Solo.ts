export const WEAPONS = [
  { name: 'Blaster', dmg: 20, rate: 4, mag: 12, reload: 1.5 },
  { name: 'Rifle', dmg: 10, rate: 8, mag: 30, reload: 2 },
  { name: 'Sniper', dmg: 60, rate: 0.8, mag: 5, reload: 2.5 },
] as const;
export const TYPES = [ // scout, fighter, tank
  { hp: 20, speed: 0.9, dmg: 5, every: 2.5, r: 0.5, score: 100 },
  { hp: 40, speed: 0.6, dmg: 8, every: 3, r: 0.65, score: 200 },
  { hp: 80, speed: 0.35, dmg: 12, every: 4, r: 0.9, score: 400 },
] as const;
export const DIFFICULTY = { easy: 0.6, medium: 1, hard: 1.5 } as const;
export type Difficulty = keyof typeof DIFFICULTY;
export interface Vec { x: number; y: number; z: number }
export interface Drone extends Vec { alive: boolean; type: 0 | 1 | 2; hp: number; angle: number; dist: number; wait: number; phase: number }

export const MAX_HP = 200;
export class Solo {
  hp = MAX_HP; time = 180; score = 0; kills = 0; wave = 0; weapon = 0;
  ammo: number[] = WEAPONS.map(w => w.mag);
  cooldown = 0; reloading = 0; shield = 0; shieldWait = 0; grenades = 2; respawn = 0;
  hitFrom: Vec = { x: 0, y: 0, z: 0 }; hits = 0;
  readonly drones: Drone[] = Array.from({ length: 8 }, () => ({ alive: false, type: 0, hp: 0, angle: 0, dist: 0, wait: 0, phase: 0, x: 0, y: 0, z: 0 }));
  constructor(readonly level: Difficulty = 'medium', private rand: () => number = Math.random) {}
  get over(): boolean { return this.time <= 0; }
  get active(): boolean { return !this.over && this.respawn <= 0; }

  private spawn(): void {
    this.wave++;
    const count = Math.min(2 + this.wave, this.drones.length);
    for (let i = 0; i < count; i++) {
      const d = this.drones[i]!;
      d.type = Math.floor(this.rand() * Math.min(this.wave, 3)) as 0 | 1 | 2;
      d.alive = true; d.hp = TYPES[d.type].hp;
      d.angle = this.rand() * Math.PI * 2; d.dist = 9 + this.rand() * 5;
      d.phase = this.rand() * 6; d.wait = 2 + this.rand() * 3;
      this.place(d);
    }
  }
  private place(d: Drone): void {
    d.x = Math.sin(d.angle) * d.dist; d.z = -Math.cos(d.angle) * d.dist;
    d.y = Math.sin(d.phase) * 1.5;
  }
  update(dt: number): void {
    if (this.over) return;
    this.time -= dt;
    if (this.cooldown > 0) this.cooldown -= dt;
    this.shield = Math.max(0, this.shield - dt); this.shieldWait = Math.max(0, this.shieldWait - dt);
    if (this.reloading > 0 && (this.reloading -= dt) <= 0) this.ammo[this.weapon] = WEAPONS[this.weapon]!.mag;
    if (this.respawn > 0) {
      if ((this.respawn -= dt) <= 0) { this.hp = MAX_HP; this.grenades = 2; this.reloading = 0; this.ammo = WEAPONS.map(w => w.mag); }
      return;
    }
    if (!this.drones.some(d => d.alive)) this.spawn();
    const k = DIFFICULTY[this.level] * (1 + 0.08 * (this.wave - 1));
    for (const d of this.drones) {
      if (!d.alive) continue;
      const t = TYPES[d.type];
      d.angle += dt * t.speed * 0.35 * k; d.phase += dt * t.speed;
      d.dist = Math.max(4, d.dist - dt * t.speed * 0.5 * k);
      this.place(d);
      if ((d.wait -= dt) > 0) continue;
      d.wait = t.every / k;
      if (this.shield > 0) continue;
      this.hp = Math.max(0, this.hp - t.dmg); this.hits++;
      this.hitFrom.x = d.x; this.hitFrom.y = d.y; this.hitFrom.z = d.z;
      if (this.hp === 0) { this.respawn = 5; return; }
    }
  }
  /** nearest living drone along a unit direction */
  private aimed(dir: Vec, extra = 0): Drone | null {
    let best: Drone | null = null, near = Infinity;
    for (const d of this.drones) {
      if (!d.alive) continue;
      const t = d.x * dir.x + d.y * dir.y + d.z * dir.z;
      const off = d.x * d.x + d.y * d.y + d.z * d.z - t * t;
      if (t > 0 && t < near && off <= (TYPES[d.type].r + extra) ** 2) { best = d; near = t; }
    }
    return best;
  }
  private damage(d: Drone, n: number): boolean {
    if ((d.hp -= n) > 0) return false;
    d.alive = false; this.kills++; this.score += TYPES[d.type].score;
    return true;
  }
  fire(dir: Vec): 'none' | 'shot' | 'hit' | 'kill' {
    const w = WEAPONS[this.weapon]!;
    if (!this.active || this.cooldown > 1e-9 || this.reloading > 0) return 'none';
    if (this.ammo[this.weapon]! <= 0) { this.reload(); return 'none'; }
    this.ammo[this.weapon]!--; this.cooldown += 1 / w.rate;
    const d = this.aimed(dir);
    if (this.ammo[this.weapon] === 0) this.reload();
    return d ? (this.damage(d, w.dmg) ? 'kill' : 'hit') : 'shot';
  }
  shoot(dir: Vec, dmg: number): 'shot' | 'hit' | 'kill' {
    const d = this.aimed(dir);
    return d ? (this.damage(d, dmg) ? 'kill' : 'hit') : 'shot';
  }
  reload(): boolean {
    if (!this.active || this.reloading > 0 || this.ammo[this.weapon] === WEAPONS[this.weapon]!.mag) return false;
    this.reloading = WEAPONS[this.weapon]!.reload; return true;
  }
  swap(): void {
    this.weapon = (this.weapon + 1) % WEAPONS.length; this.reloading = 0;
    this.cooldown = Math.max(this.cooldown, 0.3);
  }
  raiseShield(): boolean {
    if (!this.active || this.shieldWait > 0) return false;
    this.shield = 3; this.shieldWait = 20; return true;
  }
  grenade(dir: Vec): boolean {
    if (!this.active || this.grenades <= 0) return false;
    this.grenades--;
    const a = this.aimed(dir, 1);
    const x = a?.x ?? dir.x * 7, y = a?.y ?? dir.y * 7, z = a?.z ?? dir.z * 7;
    for (const d of this.drones) if (d.alive && Math.hypot(d.x - x, d.y - y, d.z - z) <= 3.5) this.damage(d, 50);
    return true;
  }
}

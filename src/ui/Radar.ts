import type { Vec } from '../game/Solo';
export function drawRadar(drones: readonly (Vec & { alive: boolean })[], dir: Vec, hitFrom: Vec | null): void {
  const c = (document.getElementById('radar') as HTMLCanvasElement).getContext('2d')!;
  const bearing = (p: Vec) => Math.atan2(p.x * -dir.z + p.z * dir.x, p.x * dir.x + p.z * dir.z);
  const arrow = (id: string, a: number | null) => { const el = document.getElementById(id)!; el.hidden = a === null; if (a !== null) el.style.transform = `rotate(${a}rad) translateY(-70px)`; };
  c.clearRect(0, 0, 90, 90); c.fillStyle = '#070a18aa'; c.fillRect(0, 0, 90, 90);
  c.fillStyle = '#fff'; c.fillRect(43, 43, 4, 4); c.fillStyle = '#ff4d6d';
  let off: number | null = null, near = Infinity;
  for (const d of drones) {
    if (!d.alive) continue;
    const a = bearing(d), len = Math.hypot(d.x, d.z);
    c.fillRect(43 + Math.sin(a) * len * 3, 43 - Math.cos(a) * len * 3, 5, 5);
    if (Math.abs(a) > 0.6 && len < near) { near = len; off = a; }
  }
  arrow('off', off); arrow('dmg', hitFrom ? bearing(hitFrom) : null);
}

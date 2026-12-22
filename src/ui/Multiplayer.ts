import { hostRoom, joinRoom, newCode, type Room, type Events } from '../net/RoomManager';
import { calibrate, identify } from '../vision/ColorDetector';
import { WEAPONS } from '../game/Solo';
import type { View } from '../game/Match';
import { drawRadar } from './Radar';
import { Vector3 } from 'three';
import { shotEffect } from '../render/EffectsManager';
import type { Renderer } from '../render/Renderer';
import type { AimController } from '../input/AimController';
import type { SoundGenerator } from '../audio/SoundGenerator';
export interface Devices { view: Renderer; aim: AimController; sound: SoundGenerator; video: HTMLVideoElement; restart(): Promise<void>; tick(dt: number, info: string): void }
const $ = (id: string) => document.getElementById(id)!;
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, parent: Element, text = '') => { const e = parent.appendChild(document.createElement(tag)); e.textContent = text; return e; };

export function openMultiplayer(d: Devices): void {
  const box = make('div', document.body); box.id = 'mp';
  const info = make('p', box), list = make('div', box), bar = make('div', box), note = make('p', box);
  const button = (text: string, fn: () => void, parent: Element = bar) => { const b = make('button', parent, text); b.onclick = fn; return b; };
  let room: Room | undefined, s: View | undefined, me = -1, key = '', firing = false, zoomed = false, next = 0, hp = 100, last = performance.now(), flash = 0;
  const dir = new Vector3();
  const sample = document.createElement('canvas'); sample.width = sample.height = 24;
  const g = sample.getContext('2d', { willReadFrequently: true })!;
  const pixels = () => {
    const v = d.video, size = Math.min(v.videoWidth, v.videoHeight) * (zoomed ? 0.03 : 0.06);
    g.drawImage(v, (v.videoWidth - size) / 2, (v.videoHeight - size) / 2, size, size, 0, 0, 24, 24);
    return g.getImageData(0, 0, 24, 24).data;
  };
  const target = () => identify(pixels(), s!.players.filter(p => p.id !== me && p.band).map(p => ({ id: p.id, hsv: p.band! })));
  const name = (id: number) => `Player ${id + 1}`;
  const aimDir = (): [number, number, number] => { dir.set(0, 0, -1).applyQuaternion(d.view.camera.quaternion); return [dir.x, dir.y, dir.z]; };
  const onDrone = () => s!.drones.some(q => { const t = q.x * dir.x + q.y * dir.y + q.z * dir.z; return q.alive && t > 0 && q.x * q.x + q.y * q.y + q.z * q.z - t * t < 0.5; });

  function lobby(state: View): void {
    const k = JSON.stringify([state.mode, state.phase, state.players.map(p => [p.id, p.ready, p.band, p.score, p.on])]);
    if (k === key) return; key = k; list.textContent = '';
    make('p', list, state.mode === 'drones' ? 'Mode: Drone race (most drone kills wins)' : 'Mode: Battle (knock out players; drones attack too)');
    for (const p of [...state.players].sort((a, b) => b.score - a.score)) {
      const row = make('p', list, `${name(p.id)}${p.id === me ? ' (you)' : ''}: ${state.phase === 'over' ? p.score + (state.mode === 'drones' ? ' drones' : ' knockouts') : (p.ready ? 'ready' : 'not ready') + (p.band ? ', band scanned' : '')} `);
      if (p.band) make('span', row, '●').style.color = `hsl(${p.band[0]} 100% 50%)`;
      if (state.mode === 'fight' && state.phase === 'lobby' && p.id !== me) button('Scan band', () => {
        const hsv = calibrate(pixels());
        if (hsv) room!.send({ t: 'band', target: p.id, hsv }); else note.textContent = 'Too dull or dark. Fill the circle with a bright band in good light.';
      }, row);
    }
  }
  const events: Events = {
    note: text => (note.textContent = text),
    state: (state, id) => {
      s = state; me = id; const p = state.players.find(x => x.id === me); if (!p) return;
      const playing = state.phase === 'play' || state.phase === 'countdown';
      box.hidden = playing;
      if (!playing) { firing = false; drawRadar([], dir, null); lobby(state); return; }
      if (p.hp < hp) { flash = performance.now() + 600; d.sound.play('hurt'); navigator.vibrate?.(80); }
      hp = p.hp;
      const rivals = state.players.filter(x => x.id !== me).map(x => `P${x.id + 1}:${x.score}`).join(' ');
      $('hud').textContent = state.phase === 'countdown' ? `Starting in ${Math.ceil(state.time)}` : p.respawn > 0 ? `Respawn in ${Math.ceil(p.respawn)}` :
        `HP ${p.hp}  ${WEAPONS[p.weapon]!.name} ${p.reloading > 0 ? 'reloading' : p.ammo[p.weapon]}  ${Math.ceil(state.time)}s  ${state.mode === 'drones' ? 'Drones' : 'Knockouts'} ${p.score}  ${rivals}`;
      aimDir(); drawRadar(state.drones, dir, performance.now() < flash ? state.from : null);
    },
  };
  function enter(code: string, hosting: boolean): void {
    room = (hosting ? hostRoom : joinRoom)(code, events);
    bar.textContent = ''; info.textContent = `Room ${code}. Pick a mode, then tap Ready. Battle also needs band scans.`;
    const url = `${location.origin}${location.pathname}?room=${code}`;
    button('Share link', () => { (navigator.share ? navigator.share({ url }) : navigator.clipboard.writeText(url)).catch(() => (note.textContent = url)); });
    button('Ready', () => room!.send({ t: 'ready' }));
    const m = room.host;
    if (m) {
      button('Change mode', () => { if (m.phase === 'lobby') m.mode = m.mode === 'drones' ? 'fight' : 'drones'; });
      button('Start / Rematch', () => { if (m.phase === 'over') m.toLobby(); else note.textContent = m.start() ?? ''; });
    }
    button('Main menu', () => location.assign(location.pathname));
    navigator.wakeLock?.request('screen').catch(() => {});
  }
  button('Create room', () => enter(newCode(), true));
  const input = make('input', bar); input.maxLength = 6; input.placeholder = 'Room code';
  input.value = new URLSearchParams(location.search).get('room')?.toUpperCase().slice(0, 6) ?? '';
  button('Join room', () => { const c = input.value.trim().toUpperCase(); if (c.length === 6) enter(c, false); else note.textContent = 'Enter the 6-character code.'; });

  // replace the solo buttons to drop their listeners; Main menu reloads the page
  const swapOut = (id: string) => { const old = $(id), el = old.cloneNode(true) as HTMLElement; old.replaceWith(el); return el; };
  const fire = swapOut('fire');
  fire.onpointerdown = e => { fire.setPointerCapture(e.pointerId); firing = true; };
  fire.onpointerup = fire.onpointercancel = fire.onlostpointercapture = () => (firing = false);
  for (const id of ['swap', 'reload', 'shield'] as const) swapOut(id).onpointerdown = () => room?.send({ t: id });
  swapOut('nade').onpointerdown = () => { if (s?.phase === 'play') { d.sound.play('grenade'); room!.send({ t: 'grenade', dir: aimDir(), target: s.mode === 'fight' ? target() : -1 }); } };
  swapOut('zoom').onpointerdown = () => { zoomed = !zoomed && s?.players.find(p => p.id === me)?.weapon === 2; d.view.zoom(zoomed); d.video.style.transform = zoomed ? 'scale(2)' : ''; };
  document.addEventListener('visibilitychange', () => { firing = false; if (!document.hidden) d.restart().catch(() => {}); });

  const frame = (now: number) => {
    const dt = Math.min((now - last) / 1000, 0.25); last = now;
    d.aim.apply(d.view.camera.quaternion); d.view.update(dt); d.view.sync(s?.phase === 'play' ? s.drones : [], 0.3);
    const p = s?.players.find(x => x.id === me);
    if (firing && s?.phase === 'play' && p && p.respawn <= 0 && p.reloading <= 0 && now >= next) {
      next = now + 1000 / WEAPONS[p.weapon]!.rate;
      const aimed = aimDir(), t = s.mode === 'fight' ? target() : -1;
      room!.send({ t: 'fire', target: t, dir: aimed });
      d.view.shoot(); const hit = t >= 0 || onDrone(); shotEffect(hit); d.sound.play(hit ? 'hit' : 'fire'); navigator.vibrate?.(10);
    }
    d.view.draw(); d.tick(dt, room?.ping ? `ping ${room.ping()} ms` : room ? 'host' : ''); requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

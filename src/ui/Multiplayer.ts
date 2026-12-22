import { hostRoom, joinRoom, newCode, type Room, type Events } from '../net/RoomManager';
import { faces, histogram, matchCloth, matchFace, profileFromPhoto, loadFace } from '../vision/Identify';
import { WEAPONS } from '../game/Solo';
import type { View } from '../game/Match';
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
  let room: Room | undefined, s: View | undefined, me = -1, key = '', firing = false, next = 0, hp = 200, last = performance.now();
  const sample = document.createElement('canvas'); sample.width = sample.height = 24;
  const g = sample.getContext('2d', { willReadFrequently: true })!;
  const crop = document.createElement('canvas');
  let seen = { id: -1, at: 0 }, busy = false;
  const others = () => s!.players.filter(p => p.id !== me && p.on && p.hp > 0 && p.profile);
  const name = (id: number) => `Player ${id + 1}`;
  // faces are slow to check, so look in the middle of the picture a few times a second
  setInterval(async () => {
    const v = d.video; if (busy || s?.phase !== 'play' || !v.videoWidth) return;
    busy = true;
    try {
      const w = crop.width = v.videoWidth * 0.6, h = crop.height = v.videoHeight * 0.6;
      crop.getContext('2d')!.drawImage(v, (v.videoWidth - w) / 2, (v.videoHeight - h) / 2, w, h, 0, 0, w, h);
      for (const f of await faces(crop)) {
        const b = f.detection.box; // crosshair on the face or the body under it
        if (w / 2 < b.x - b.width / 2 || w / 2 > b.x + b.width * 1.5 || h / 2 < b.y || h / 2 > b.y + b.height * 4) continue;
        const id = matchFace(f.descriptor, others());
        if (id >= 0) seen = { id, at: performance.now() };
      }
    } catch { note.textContent = 'Face check failed; using clothes only.'; }
    busy = false;
  }, 350);
  const target = () => {
    if (performance.now() - seen.at < 600 && others().some(p => p.id === seen.id)) return seen.id;
    const v = d.video, size = Math.min(v.videoWidth, v.videoHeight) * 0.08;
    g.drawImage(v, (v.videoWidth - size) / 2, (v.videoHeight - size) / 2, size, size, 0, 0, 24, 24);
    return matchCloth(histogram(g.getImageData(0, 0, 24, 24).data), others());
  };

  function lobby(state: View): void {
    const k = JSON.stringify([state.phase, state.winner, state.players.map(p => [p.id, p.ready, !!p.profile, p.on])]);
    if (k === key) return; key = k; list.textContent = '';
    make('p', list, state.phase !== 'over' ? 'Battle: last player standing wins' : state.winner < 0 ? 'Draw!' : state.winner === me ? 'You win! 🏆' : `${name(state.winner)} wins!`);
    for (const p of state.players) {
      const row = make('p', list, `${name(p.id)}${p.id === me ? ' (you)' : ''}: ${state.phase === 'over' ? (p.hp > 0 ? p.hp + ' HP' : 'out') : (p.ready ? 'ready' : 'not ready') + (p.profile ? ', photo added' : '')} `);
    }
  }
  const events: Events = {
    note: text => (note.textContent = text),
    state: (state, id) => {
      s = state; me = id; const p = state.players.find(x => x.id === me); if (!p) return;
      const playing = state.phase === 'play' || state.phase === 'countdown';
      box.hidden = playing;
      if (!playing) { firing = false; lobby(state); return; }
      if (p.hp < hp) { d.sound.play('hurt'); navigator.vibrate?.(80); }
      hp = p.hp;
      const rivals = state.players.filter(x => x.id !== me).map(x => `P${x.id + 1}:${x.hp}HP`).join(' ');
      $('hud').textContent = state.phase === 'countdown' ? `Starting in ${Math.ceil(state.time)}` : p.hp <= 0 ? `You are out! Watching… ${rivals}` :
        `HP ${p.hp}  Ammo ${p.reloading > 0 ? 'reloading' : p.ammo}  ${Math.ceil(state.time)}s  ${rivals}`;
    },
  };
  function enter(code: string, hosting: boolean): void {
    room = (hosting ? hostRoom : joinRoom)(code, events);
    bar.textContent = ''; info.textContent = `Room ${code}. Add your photo, then tap Ready.`;
    const url = `${location.origin}${location.pathname}?room=${code}`;
    button('Share link', () => { (navigator.share ? navigator.share({ url }) : navigator.clipboard.writeText(url)).catch(() => (note.textContent = url)); });
    const file = make('input', box); file.type = 'file'; file.accept = 'image/*'; file.hidden = true;
    file.onchange = async () => {
      const f = file.files?.[0]; if (!f) return;
      note.textContent = 'Reading photo…';
      try { room!.send({ t: 'profile', ...(await profileFromPhoto(f)) }); note.textContent = 'Photo added.'; }
      catch (e) { note.textContent = (e as Error).message; }
      file.value = '';
    };
    button('My photo', () => file.click());
    loadFace().catch(() => (note.textContent = 'Could not load face models. Check internet.'));
    button('Ready', () => room!.send({ t: 'ready' }));
    const m = room.host;
    if (m) {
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
  swapOut('reload').onpointerdown = () => room?.send({ t: 'reload' });
  document.addEventListener('visibilitychange', () => { firing = false; if (!document.hidden) d.restart().catch(() => {}); });

  const frame = (now: number) => {
    const dt = Math.min((now - last) / 1000, 0.25); last = now;
    d.aim.apply(d.view.camera.quaternion); d.view.update(dt); 
    const p = s?.players.find(x => x.id === me);
    if (firing && s?.phase === 'play' && p && p.hp > 0 && p.reloading <= 0 && now >= next) {
      next = now + 1000 / WEAPONS[0].rate;
      const t = target();
      room!.send({ t: 'fire', target: t });
      d.view.shoot(); const hit = t >= 0; shotEffect(hit); d.sound.play(hit ? 'hit' : 'fire'); navigator.vibrate?.(10);
    }
    d.view.draw(); d.tick(dt, room?.ping ? `ping ${room.ping()} ms` : room ? 'host' : ''); requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

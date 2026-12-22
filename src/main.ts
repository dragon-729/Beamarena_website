import { FixedStep } from './core/GameLoop';
import { CameraManager } from './camera/CameraManager';
import { AimController } from './input/AimController';
import { Renderer } from './render/Renderer';
import { Solo, WEAPONS, type Difficulty } from './game/Solo';
import { openMultiplayer } from './ui/Multiplayer';
import { QualityManager, type Gfx } from './render/QualityManager';
import { shotEffect } from './render/EffectsManager';
import { bindSettings } from './storage/SettingsStorage';
import { drawRadar } from './ui/Radar';
import { saveBest } from './storage/ScoreStorage';
import { Vector3 } from 'three';
import { SoundGenerator } from './audio/SoundGenerator';
import { PerformanceMonitor } from './utils/PerformanceMonitor';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('view');
const camera = new CameraManager($<HTMLVideoElement>('cam'));
const sound = new SoundGenerator(), loop = new FixedStep(), perf = new PerformanceMonitor($('perf'));
let view: Renderer, aim: AimController;
let game = new Solo(), zoomed = false, hits = 0, flash = 0, hudWait = 0, firing = false, last = 0, raf = 0, started = false, camState = 'off';

const dir = new Vector3();
const quality = new QualityManager(), val = (id: string) => $<HTMLInputElement>(id).value;
bindSettings();
function applySettings(): void {
  sound.enabled = $<HTMLInputElement>('snd').checked; sound.volume = Number(val('vol')); aim.sens = Number(val('sens'));
  view.setScale(quality.reset(val('gfx') as Gfx, (navigator as { deviceMemory?: number }).deviceMemory, devicePixelRatio));
}
function tick(dt: number, info: string): void {
  const fps = perf.frame(dt, view.gl.info.render.calls, view.gl.info.render.triangles, info);
  const scale = fps === null ? null : quality.sample(fps);
  if (scale !== null) view.setScale(scale);
}
const buzz = (ms: number) => { if ($<HTMLInputElement>('vib').checked) navigator.vibrate?.(ms); };
function hud(): void {
  const g = game;
  $('hud').textContent = g.respawn > 0 ? `Respawn in ${Math.ceil(g.respawn)}` :
    `HP ${g.hp}  ${WEAPONS[g.weapon]!.name} ${g.reloading > 0 ? 'reloading' : g.ammo[g.weapon]}  ${Math.ceil(g.time)}s  Score ${g.score}  Wave ${g.wave}`;
  $('nade').textContent = `Grenade ${g.grenades}`;
  $('shield').textContent = g.shield > 0 ? 'Shield on' : g.shieldWait > 0 ? `Shield ${Math.ceil(g.shieldWait)}` : 'Shield';
  drawRadar(g.drones, dir, flash > 0 ? g.hitFrom : null);
}
function finish(): void {
  firing = false; started = false; camera.stop(); camState = 'off'; sound.play('end');
  const best = saveBest(game.level, game.score);
  $('msg').textContent = `Match over. Score ${game.score}, drones ${game.kills}, wave ${game.wave}, best ${best}.`;
  $('go').textContent = 'Play again'; $<HTMLButtonElement>('go').disabled = false; $('start').hidden = false;
}
function frame(now: number): void {
  const dt = (now - last) / 1000; last = now;
  aim.apply(view.camera.quaternion);
  dir.set(0, 0, -1).applyQuaternion(view.camera.quaternion);
  loop.advance(dt, step => {
    game.update(step); view.update(step); flash -= step;
    if (!firing) return;
    const r = game.fire(dir);
    if (r === 'none') return;
    view.shoot(); shotEffect(r !== 'shot'); sound.play(r === 'shot' ? 'fire' : r); buzz(r === 'kill' ? 40 : 10);
  });
  if (game.hits !== hits) { hits = game.hits; flash = 0.6; sound.play('hurt'); buzz(80); }
  view.sync(game.drones); view.draw();
  if ((hudWait -= dt) <= 0) { hudWait = 0.1; hud(); }
  tick(dt, `camera ${camState}`);
  if (game.over) return finish();
  raf = requestAnimationFrame(frame);
}
const run = () => { cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(frame); };
const startCamera = async () => {
  try { await camera.start(val('gfx') === 'high'); camState = 'on'; }
  catch (e) {
    camState = 'off';
    throw new Error((e as Error).name === 'NotAllowedError' ? 'Camera blocked. Allow it in site settings, then try again.' : `Camera unavailable: ${(e as Error).message}`);
  }
};

$('go').addEventListener('click', async () => {
  const go = $<HTMLButtonElement>('go'); go.disabled = true; $('msg').textContent = 'Starting…';
  try {
    sound.unlock();
    const DOE = window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> } | undefined;
    await DOE?.requestPermission?.().catch(() => 'denied'); // iOS; touch aim still works if denied
    await startCamera();
    view ??= new Renderer(canvas); aim ??= new AimController(canvas); applySettings();
    game = new Solo($<HTMLSelectElement>('level').value as Difficulty); hits = 0; flash = 0;
    sound.enabled = $<HTMLInputElement>('snd').checked; sound.play('start');
    document.body.classList.toggle('left', $<HTMLInputElement>('lefty').checked);
    zoomed = false; view.zoom(false); $('cam').style.transform = '';
    started = true; $('start').hidden = true; run();
  } catch (e) { $('msg').textContent = (e as Error).message; go.disabled = false; }
});
const fire = $('fire');
fire.addEventListener('pointerdown', e => { fire.setPointerCapture(e.pointerId); firing = true; });
for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) fire.addEventListener(n, () => (firing = false));
$('swap').addEventListener('pointerdown', () => { game.swap(); if (zoomed && game.weapon !== 2) setZoom(false); });
$('reload').addEventListener('pointerdown', () => { if (game.reload()) sound.play('reload'); });
$('shield').addEventListener('pointerdown', () => { if (game.raiseShield()) sound.play('shield'); });
$('nade').addEventListener('pointerdown', () => { if (game.grenade(dir)) { sound.play('grenade'); buzz(100); } });
function setZoom(on: boolean): void { zoomed = on; view.zoom(on); $('cam').style.transform = on ? 'scale(2)' : ''; }
$('zoom').addEventListener('pointerdown', () => { if (zoomed || game.weapon === 2) setZoom(!zoomed); });
$('center').addEventListener('click', () => aim?.recenter());
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); cancelAnimationFrame(raf); });
canvas.addEventListener('webglcontextrestored', run);
document.addEventListener('visibilitychange', () => {
  if (!started) return;
  if (document.hidden) { firing = false; cancelAnimationFrame(raf); camera.stop(); camState = 'off'; }
  else { run(); startCamera().catch(() => {}); }
});
$('multi').addEventListener('click', async () => {
  try {
    sound.unlock(); sound.enabled = $<HTMLInputElement>('snd').checked;
    document.body.classList.toggle('left', $<HTMLInputElement>('lefty').checked);
    const DOE = window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> } | undefined;
    await DOE?.requestPermission?.().catch(() => 'denied');
    await startCamera();
    view ??= new Renderer(canvas); aim ??= new AimController(canvas); applySettings();
    started = false; cancelAnimationFrame(raf); $('start').hidden = true;
    view.sync(new Solo().drones); openMultiplayer({ tick, view, aim, sound, video: $<HTMLVideoElement>('cam'), restart: startCamera });
  } catch (e) { $('msg').textContent = (e as Error).message; }
});

import { Euler, MathUtils, Quaternion, Vector3 } from 'three';
export class AimController {
  private sensor = new Quaternion(); private hasSensor = false; sens = 1;
  private yaw = 0; private pitch = 0; private last: { x: number; y: number; id: number } | null = null;
  private euler = new Euler(); private tmp = new Quaternion(); private target = new Quaternion();
  private readonly tilt = new Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2);
  private readonly up = new Vector3(0, 1, 0); private readonly z = new Vector3(0, 0, 1);
  constructor(el: HTMLElement) {
    addEventListener('deviceorientation', e => {
      if (e.alpha === null || e.beta === null || e.gamma === null) return;
      const r = MathUtils.degToRad;
      this.euler.set(r(e.beta), r(e.alpha), -r(e.gamma), 'YXZ');
      this.sensor.setFromEuler(this.euler).multiply(this.tilt)
        .multiply(this.tmp.setFromAxisAngle(this.z, -r(screen.orientation?.angle ?? 0)));
      if (!this.hasSensor) { this.hasSensor = true; this.recenter(); }
    });
    el.addEventListener('pointerdown', e => { this.last = { x: e.clientX, y: e.clientY, id: e.pointerId }; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', e => {
      const l = this.last; if (!l || l.id !== e.pointerId) return;
      this.yaw += (e.clientX - l.x) * 0.004 * this.sens;
      this.pitch = MathUtils.clamp(this.pitch + (e.clientY - l.y) * 0.004 * this.sens, -1.4, 1.4);
      l.x = e.clientX; l.y = e.clientY;
    });
    for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => (this.last = null));
  }
  recenter(): void {
    this.pitch = 0;
    this.yaw = this.hasSensor ? -this.euler.setFromQuaternion(this.sensor, 'YXZ').y : 0;
  }
  apply(out: Quaternion): void {
    this.target.setFromAxisAngle(this.up, this.yaw);
    if (this.hasSensor) this.target.multiply(this.sensor);
    this.target.multiply(this.tmp.setFromEuler(this.euler.set(this.pitch, 0, 0, 'YXZ')));
    out.slerp(this.target, 0.5);
  }
}

import * as THREE from 'three';
export class Renderer {
  private drones: THREE.Mesh[] = [];
  private skins = [0x2ef2ff, 0xa56bff, 0xff4d6d].map(color => new THREE.MeshBasicMaterial({ color, wireframe: true }));
  readonly gl: THREE.WebGLRenderer; readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(65, 1, 0.1, 100);
  private beams: { mesh: THREE.Mesh; life: number }[] = []; private next = 0;
  private from = new THREE.Vector3(); private to = new THREE.Vector3();
  constructor(canvas: HTMLCanvasElement) {
    this.gl = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: 'high-performance' });
    this.gl.setPixelRatio(1);
    const geo = new THREE.BoxGeometry(0.03, 0.03, 1);
    const mat = new THREE.MeshBasicMaterial({ color: 0x2ef2ff });
    for (let i = 0; i < 8; i++) {
      const mesh = new THREE.Mesh(geo, mat); mesh.visible = false;
      this.scene.add(mesh); this.beams.push({ mesh, life: 0 });
    }
    // faint world-fixed ring so aiming movement is visible
    const marks = new THREE.PolarGridHelper(12, 12, 1, 48, 0xa56bff, 0xa56bff);
    marks.position.y = -3; this.scene.add(marks);
    const body = new THREE.OctahedronGeometry(1);
    for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(body, this.skins[0]); m.visible = false; this.scene.add(m); this.drones.push(m); }
    const resize = () => { this.gl.setSize(innerWidth, innerHeight, false); this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix(); };
    addEventListener('resize', resize); resize();
  }
  shoot(): void {
    const b = this.beams[this.next++ % this.beams.length]!;
    this.from.set(0.25, -0.2, -0.6).applyQuaternion(this.camera.quaternion);
    this.to.set(0, 0, -30).applyQuaternion(this.camera.quaternion);
    b.mesh.position.copy(this.from).add(this.to).multiplyScalar(0.5);
    b.mesh.scale.z = this.from.distanceTo(this.to); b.mesh.lookAt(this.to);
    b.mesh.visible = true; b.life = 0.08;
  }
  update(dt: number): void { for (const b of this.beams) if (b.mesh.visible && (b.life -= dt) <= 0) b.mesh.visible = false; }
  /** k below 1 smooths positions that arrive over the network */
  sync(list: readonly { alive: boolean; type: number; x: number; y: number; z: number }[], k = 1): void {
    this.drones.forEach((m, i) => {
      const d = list[i];
      if (!d?.alive) { m.visible = false; return; }
      this.to.set(d.x, d.y, d.z);
      if (m.visible && m.position.distanceTo(this.to) < 2) m.position.lerp(this.to, k); else m.position.copy(this.to);
      m.visible = true; m.scale.setScalar([0.45, 0.6, 0.85][d.type]!); m.material = this.skins[d.type]!; m.rotation.y += 0.04;
    });
  }
  zoom(on: boolean): void { this.camera.fov = on ? 35.3 : 65; this.camera.updateProjectionMatrix(); }
  setScale(s: number): void { this.gl.setPixelRatio(s); }
  draw(): void { this.gl.render(this.scene, this.camera); }
}

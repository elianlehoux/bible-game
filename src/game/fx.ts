import * as THREE from 'three';
import { rand } from '../util/math';
import { softDot } from '../util/materials';
import { H } from '../world/ground';

const DUST = 120;
/** Huellas a la vez (las más viejas se reciclan). */
const PRINTS = 18;
/** Segundos que dura una huella antes de borrarse. */
const PRINT_LIFE = 3;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);

/** Polvo al caer la piedra o el gigante, polvo de los pasos y huellas que se borran solas. */
export class Fx {
  private pos = new Float32Array(DUST * 3);
  private vel = new Float32Array(DUST * 3);
  private life = new Float32Array(DUST);
  private next = 0;
  private dustGeo = new THREE.BufferGeometry();

  constructor(private scene: THREE.Scene) {
    const dot = softDot();
    this.pos.fill(-999);
    this.dustGeo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    const dust = new THREE.Points(this.dustGeo, new THREE.PointsMaterial({ color: '#e2cfa6', size: 0.7, map: dot, transparent: true, opacity: 0.8, depthWrite: false }));
    dust.frustumCulled = false;
    scene.add(dust);
  }

  dust(x: number, y: number, z: number, n: number, spread: number): void {
    for (let i = 0; i < n; i++) {
      const k = this.next++ % DUST;
      this.put(k, x + (rand() - 0.5) * spread, y + rand() * 0.3, z + (rand() - 0.5) * spread, (rand() - 0.5) * 3, 1 + rand() * 2.2, (rand() - 0.5) * 3);
      this.life[k] = 1.2 + rand();
    }
  }

  /** Polvo chico que levanta un paso a la carrera: pocas partículas, bajas y lentas. */
  kick(x: number, z: number, n = 2): void {
    const y = H(x, z) + 0.1;
    for (let i = 0; i < n; i++) {
      const k = this.next++ % DUST;
      this.put(k, x + (rand() - 0.5) * 0.4, y, z + (rand() - 0.5) * 0.4, (rand() - 0.5) * 0.8, 0.5 + rand() * 0.6, (rand() - 0.5) * 0.8);
      this.life[k] = 0.5 + rand() * 0.4;
    }
  }

  private put(k: number, x: number, y: number, z: number, vx: number, vy: number, vz: number): void {
    const p = this.pos, v = this.vel, i = k * 3;
    p[i] = x; p[i + 1] = y; p[i + 2] = z;
    v[i] = vx; v[i + 1] = vy; v[i + 2] = vz;
  }

  private prints: THREE.InstancedMesh | null = null;
  private printAge = new Float32Array(PRINTS).fill(PRINT_LIFE);
  private printAt = new Float32Array(PRINTS * 4);
  private nextPrint = 0;

  /** Deja una huella en (x, z) mirando hacia `yaw`. Se achica y desaparece en 3 s. */
  print(x: number, z: number, yaw: number, size = 0.22): void {
    if (!this.prints) {
      const g = new THREE.CircleGeometry(1, 7).rotateX(-Math.PI / 2);
      this.prints = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: '#5e4a30', transparent: true, opacity: 0.45, depthWrite: false }), PRINTS);
      this.prints.frustumCulled = false;
      this.prints.renderOrder = 1;
      this.scene.add(this.prints);
      _m.makeScale(0, 0, 0);
      for (let i = 0; i < PRINTS; i++) this.prints.setMatrixAt(i, _m);
    }
    const k = this.nextPrint++ % PRINTS, a = this.printAt;
    a[k * 4] = x; a[k * 4 + 1] = z; a[k * 4 + 2] = yaw; a[k * 4 + 3] = size;
    this.printAge[k] = 0;
  }

  update(dt: number): void {
    for (let k = 0; k < DUST; k++) {
      if (this.life[k] <= 0) { this.pos[k * 3 + 1] = -999; continue; }
      this.life[k] -= dt;
      this.vel[k * 3 + 1] -= dt * 1.6;
      for (let j = 0; j < 3; j++) { this.pos[k * 3 + j] += this.vel[k * 3 + j] * dt; this.vel[k * 3 + j] *= 0.97; }
    }
    this.dustGeo.attributes.position.needsUpdate = true;
    if (this.prints) this.updatePrints(dt);
  }

  private updatePrints(dt: number): void {
    const pr = this.prints!, a = this.printAt;
    let changed = false;
    for (let k = 0; k < PRINTS; k++) {
      if (this.printAge[k] >= PRINT_LIFE) continue;
      this.printAge[k] += dt;
      // Se borra en el último segundo, achicándose.
      const f = Math.min(1, (PRINT_LIFE - this.printAge[k]) / 1), s = a[k * 4 + 3] * Math.max(0, f);
      const x = a[k * 4], z = a[k * 4 + 1];
      _q.setFromAxisAngle(_up, a[k * 4 + 2]);
      _m.compose(_v.set(x, H(x, z) + 0.03, z), _q, _s.set(s * 0.8, 1, s * 1.15));
      pr.setMatrixAt(k, _m);
      changed = true;
    }
    if (changed) pr.instanceMatrix.needsUpdate = true;
  }
}

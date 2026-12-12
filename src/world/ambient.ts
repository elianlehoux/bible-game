import * as THREE from 'three';
import { H, type Point } from './ground';
import { softDot } from '../util/materials';
import { rand } from '../util/math';

// Vida de fondo de cada mapa: humo de las fogatas, pájaros lejanos, mariposas y el polvo de los pasos de David.
// Todo con pocas instancias, sin objetos nuevos por cuadro, y apagado en gama baja (salvo los pájaros, que cuestan
// un solo draw call de 3 instancias).

/** Dónde está David y cuánto se mueve (0..1). Lo actualiza Game en cada cuadro. */
const WALKER = { x: 0, z: 0, moving: 0 };
export function setWalker(x: number, z: number, moving: number): void { WALKER.x = x; WALKER.z = z; WALKER.moving = moving; }

export interface AmbientOpts {
  /** Fogatas que echan humo. */
  fires?: Point[];
  /** Centro sobre el que vuelan en círculo los pájaros. */
  birds?: Point;
  /** Zona con mariposas (Belén). */
  butterflies?: { x: number; z: number; r: number };
}

export interface Ambient { update(t: number): void }

const SMOKE_PER_FIRE = 18;
const DUST = 24;
const BUTTERFLIES = 8;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler();

export function createAmbient(scene: THREE.Scene, lowEnd: boolean, o: AmbientOpts): Ambient {
  const parts: ((t: number, dt: number) => void)[] = [];
  if (o.birds) parts.push(birds(scene, o.birds));
  if (!lowEnd) {
    if (o.fires?.length) parts.push(smoke(scene, o.fires));
    if (o.butterflies) parts.push(butterflies(scene, o.butterflies));
    parts.push(walkDust(scene));
  }
  let last = -1;
  return {
    update(t) {
      const dt = last < 0 ? 0 : Math.min(0.1, Math.max(0, t - last));
      last = t;
      for (const p of parts) p(t, dt);
    },
  };
}

/** Partículas que suben, se abren y se reciclan. Comparten la textura de punto suave. */
function points(scene: THREE.Scene, n: number, color: string, size: number, opacity: number) {
  const pos = new Float32Array(n * 3).fill(-999);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color, size, map: softDot(), transparent: true, opacity, depthWrite: false }));
  pts.frustumCulled = false;
  scene.add(pts);
  return { pos, geo };
}

/** Columna de humo de cada fogata: sube despacio y se la lleva un poco el viento. */
function smoke(scene: THREE.Scene, fires: Point[]) {
  const n = fires.length * SMOKE_PER_FIRE, { pos, geo } = points(scene, n, '#b9b2a6', 1.5, 0.28);
  const life = new Float32Array(n).map(() => rand() * 4);
  return (t: number, dt: number) => {
    for (let i = 0; i < n; i++) {
      const f = fires[(i / SMOKE_PER_FIRE) | 0], k = i * 3;
      life[i] += dt;
      if (life[i] > 4 || pos[k + 1] < -900) {
        life[i] = rand() * 0.3;
        pos[k] = f.x + (rand() - 0.5) * 0.3; pos[k + 1] = H(f.x, f.z) + 1.1; pos[k + 2] = f.z + (rand() - 0.5) * 0.3;
      }
      pos[k] += (0.35 + Math.sin(t * 0.7 + i) * 0.15) * dt;
      pos[k + 1] += (0.9 - life[i] * 0.12) * dt;
      pos[k + 2] += Math.cos(t * 0.5 + i * 0.7) * 0.12 * dt;
    }
    geo.attributes.position.needsUpdate = true;
  };
}

/** Tres pájaros lejanos que vuelan en círculo y aletean de a ratos. */
function birds(scene: THREE.Scene, c: Point) {
  const g = new THREE.BufferGeometry();
  // Una "V" plana: dos alas que se doblan en el centro.
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.25, -1, 0.15, -0.1, 0, 0, -0.15, 0, 0, 0.25, 0, 0, -0.15, 1, 0.15, -0.1], 3));
  g.computeVertexNormals();
  const m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: '#3b3630', side: THREE.DoubleSide, fog: false }), 3);
  m.frustumCulled = false;
  scene.add(m);
  const base = H(c.x, c.z);
  return (t: number) => {
    for (let i = 0; i < 3; i++) {
      const a = t * (0.09 + i * 0.012) + i * 2.1, r = 38 + i * 9;
      const x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r, y = base + 34 + i * 5 + Math.sin(t * 0.3 + i) * 2;
      // Aletea a ratos y el resto planea.
      const flap = Math.sin(t * 0.8 + i * 1.7) > 0.3 ? Math.sin(t * 9 + i) * 0.6 : 0.15;
      _q.setFromEuler(_e.set(0, -a, 0));
      _m.compose(_p.set(x, y, z), _q, _s.set(1.3, 1 + flap * 2.5, 1.3));
      m.setMatrixAt(i, _m);
    }
    m.instanceMatrix.needsUpdate = true;
  };
}

/** Mariposas que revolotean cerca del suelo en un área. */
function butterflies(scene: THREE.Scene, a: { x: number; z: number; r: number }) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, -0.12, 0, 0.08, -0.12, 0, -0.08, 0, 0, 0, 0.12, 0, -0.08, 0.12, 0, 0.08], 3));
  const m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide }), BUTTERFLIES);
  const cols = ['#f2e9c9', '#e8c547', '#ffffff', '#d9a441'].map((c) => new THREE.Color(c));
  const seeds = Array.from({ length: BUTTERFLIES }, () => ({ x: a.x + (rand() * 2 - 1) * a.r, z: a.z + (rand() * 2 - 1) * a.r, s: rand() * 10 }));
  seeds.forEach((_, i) => m.setColorAt(i, cols[i % cols.length]));
  m.frustumCulled = false;
  scene.add(m);
  return (t: number) => {
    for (let i = 0; i < BUTTERFLIES; i++) {
      const b = seeds[i], s = b.s;
      const x = b.x + Math.sin(t * 0.4 + s) * 2.2 + Math.sin(t * 1.3 + s * 2) * 0.5;
      const z = b.z + Math.cos(t * 0.33 + s) * 2.2;
      const y = H(x, z) + 0.6 + Math.abs(Math.sin(t * 2 + s)) * 0.5;
      const wing = 0.25 + Math.abs(Math.sin(t * 16 + s)) * 0.75;
      _q.setFromEuler(_e.set(0, t * 0.4 + s, 0));
      _m.compose(_p.set(x, y, z), _q, _s.set(wing, 1, 1));
      m.setMatrixAt(i, _m);
    }
    m.instanceMatrix.needsUpdate = true;
  };
}

/** Polvo bajo los pies de David cuando camina rápido. */
function walkDust(scene: THREE.Scene) {
  const { pos, geo } = points(scene, DUST, '#d8c7a2', 0.45, 0.5);
  const life = new Float32Array(DUST);
  let next = 0, acc = 0;
  return (_t: number, dt: number) => {
    acc += dt;
    if (WALKER.moving > 0.55 && acc > 0.16) {
      acc = 0;
      const k = next++ % DUST, j = k * 3;
      pos[j] = WALKER.x + (rand() - 0.5) * 0.4; pos[j + 1] = H(WALKER.x, WALKER.z) + 0.08; pos[j + 2] = WALKER.z + (rand() - 0.5) * 0.4;
      life[k] = 0.7;
    }
    for (let k = 0; k < DUST; k++) {
      if (life[k] <= 0) { pos[k * 3 + 1] = -999; continue; }
      life[k] -= dt;
      pos[k * 3 + 1] += 0.35 * dt;
    }
    geo.attributes.position.needsUpdate = true;
  };
}

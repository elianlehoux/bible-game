import * as THREE from 'three';
import { bake } from '../util/merge';
import { vnoise, smooth, clamp, rand } from '../util/math';
import { createTerrainMesh, createWaterMesh, setGround, softEdge, patches, type Collider, type World } from './ground';
import { createSky, AMANECER } from './sky';
import { createAmbient } from './ambient';
import { trees, rocks, bushes, broom, grass, scatter, tents, house, Flags, type Spot, type TentDef } from './kit';
import { mat, mesh } from '../util/materials';

// El camino de Belén al valle de Ela, de madrugada (1 S 17:20). Baja de los montes de Judá; al pasar
// una loma se ve el valle: el campamento de Israel en este monte, el arroyo abajo y los filisteos en
// el monte de enfrente, "con el valle en medio" (1 S 17:3).

/** Centro del camino para una z dada. */
export const px = (z: number): number => 9 * Math.sin(z * 0.024) + 3.5 * Math.sin(z * 0.06 + 1);

export const Z_START = 4;
/** La loma desde donde se ve el valle. */
export const LOMA = -186;
/** Donde termina el nivel, a la entrada del campamento de Israel. */
export const Z_END = -228;
/** El arroyo de Ela, en el fondo del valle. */
const ARROYO_Z = -268;
/** Filas del ejército de Israel y de los filisteos, a los lados del valle. */
const FILA_ISRAEL = -246, FILA_FILISTEA = -292;

/** Altura del terreno: montes de Judá, la loma, el valle de Ela y el monte de los filisteos. */
export function heightCamino(x: number, z: number): number {
  const ax = Math.abs(x - px(z));
  const valle = smooth(-196, -236, z);
  const centro = 1 + 6 * smooth(-268, -196, z) + 6 * smooth(-180, 20, z)
    + 1.6 * Math.exp(-(((z - LOMA + 4) / 12) ** 2))
    + 10 * smooth(-276, -310, z);
  // Laderas a los lados del camino; en el valle se abren para que se vea lejos.
  let h = centro + smooth(5, 22, ax) * 11 * (1 - valle * 0.75) + (vnoise(x * 0.06, z * 0.06) - 0.5) * 2 * (0.3 + smooth(4, 18, ax) * 2.2);
  // El cauce del arroyo.
  h -= smooth(5, 1.5, Math.abs(z - ARROYO_Z)) * 1.1;
  return h;
}

const PAL = {
  grassA: new THREE.Color('#93a04f'), grassB: new THREE.Color('#7d8c43'), dry: new THREE.Color('#bba96c'),
  path: new THREE.Color('#bea172'), rock: new THREE.Color('#cbbfa2'), rockD: new THREE.Color('#a99d82'),
  gravel: new THREE.Color('#cdbf9f'),
};

export interface Camino extends World {
  /** 0..1: los dos ejércitos salen a formar en orden de batalla (1 S 17:20–21). */
  formar(k: number): void;
}

/** Soldados lejanos como siluetas (InstancedMesh: pocas cosas para dibujar). */
function ejercito(scene: THREE.Scene, filas: { z: number; x0: number; n: number; color: string; dir: number }[]) {
  const total = filas.reduce((a, f) => a + f.n * 2, 0);
  const body = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.28, 0.36, 1.3, 6).translate(0, 0.65, 0), mat('#ffffff'), total);
  const head = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.2, 0).translate(0, 1.5, 0), mat('#c99670'), total);
  const spear = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.03, 0.03, 2.4, 4).translate(0.35, 1.2, 0), mat('#6a4a30'), total);
  const base: { x: number; z: number; dir: number }[] = [];
  const m = new THREE.Matrix4(), c = new THREE.Color();
  for (const f of filas) {
    for (let r = 0; r < 2; r++) {
      for (let i = 0; i < f.n; i++) {
        base.push({ x: f.x0 + i * 1.4 + (r ? 0.7 : 0), z: f.z + r * 1.6 * -f.dir, dir: f.dir });
        body.setColorAt(base.length - 1, c.set(f.color).offsetHSL(0, 0, (rand() - 0.5) * 0.08));
      }
    }
  }
  for (const mm of [body, head, spear]) { mm.castShadow = true; scene.add(mm); }
  const place = (k: number) => {
    base.forEach((b, i) => {
      // Salen de las carpas hacia el valle.
      const z = b.z + b.dir * k * 6;
      m.makeTranslation(b.x, heightCamino(b.x, z), z);
      body.setMatrixAt(i, m);
      head.setMatrixAt(i, m);
      spear.setMatrixAt(i, m);
    });
    for (const mm of [body, head, spear]) mm.instanceMatrix.needsUpdate = true;
  };
  place(0);
  if (body.instanceColor) body.instanceColor.needsUpdate = true;
  return place;
}

export function createCamino(lowEnd: boolean): Camino {
  const scene = new THREE.Scene();
  setGround(heightCamino);
  createTerrainMesh(scene, {
    width: 130, depth: 376, cz: -142, cell: lowEnd ? 2 : 1.5, height: heightCamino,
    color(c, x, y, z, slope, r) {
      const ax = Math.abs(x - px(z));
      if (Math.abs(z - ARROYO_Z) < 3.5) c.copy(PAL.gravel);
      else if (ax < 1.3 && z > Z_END - 8) c.copy(PAL.path);
      else if (slope > 0.45) c.copy(r < 0.5 ? PAL.rock : PAL.rockD);
      else {
        c.lerpColors(PAL.grassA, PAL.grassB, vnoise(x * 0.09, z * 0.09));
        c.lerp(PAL.dry, smooth(4, 16, y) * 0.6);
        patches(c, x, z, PAL.rock, PAL.path, vnoise);
        if (z > Z_END - 8) softEdge(c, PAL.path, ax, 1.3, 1.1, r);
        softEdge(c, PAL.gravel, Math.abs(z - ARROYO_Z), 3.5, 1.5, r);
      }
    },
  });
  const sun = createSky(scene, lowEnd, AMANECER);
  const colliders: Collider[] = [];

  // El arroyo de Ela, abajo (de ahí saca David las piedras en el nivel siguiente).
  const wg = new THREE.PlaneGeometry(130, 2.4, 26, 1);
  wg.rotateX(-Math.PI / 2);
  wg.translate(0, 0, ARROYO_Z);
  const water = createWaterMesh(scene, wg, heightCamino(0, ARROYO_Z) + 0.55, { sun: AMANECER.sun!, across: 'v', length: 130 });

  // Atrás queda Belén: el mojón de la salida (el mismo del nivel 2) y las casas del pueblo.
  const salida = new THREE.Group();
  salida.position.set(px(Z_START + 2) - 3.4, heightCamino(px(Z_START + 2) - 3.4, Z_START + 2), Z_START + 2);
  for (let i = 0; i < 4; i++) salida.add(mesh(new THREE.DodecahedronGeometry(0.45 - i * 0.08, 0), mat('#cfc3a7'), 0, 0.3 + i * 0.55, 0));
  bake(salida);
  scene.add(salida);
  const pueblo: [number, number, number, number, number][] = [
    [-7, 16, 0.2, 4.2, 3.4], [6, 18, -0.3, 3.6, 3.2], [-12, 22, 0.5, 4.6, 3.6], [1, 25, 0.1, 5, 3.6],
    [10, 26, -0.6, 3.8, 3], [-5, 30, 0.3, 4.4, 3.4], [-16, 31, 0.7, 3.6, 3.2], [7, 33, -0.2, 4, 3.4],
  ];
  for (const [dx, z, rot, w, d] of pueblo) house(scene, px(z) + dx, z, rot, w, d, 2.6, colliders);

  // Los dos campamentos, uno en cada monte.
  const flags = new Flags();
  const israel: TentDef[] = [
    [-14, -236, 0.3, 'goat'], [-6, -240, -0.2, 'cream'], [6, -237, 0.4, 'goat'], [14, -241, -0.5, 'cream'],
    [-18, -244, 0.1, 'goat'], [1, -243, 0.1, 'royal'], [20, -236, 0.7, 'goat'], [-24, -239, -0.3, 'cream'],
  ].map(([dx, z, rot, kind]) => ({ x: px(z as number) + (dx as number), z: z as number, rot: rot as number, kind: kind as TentDef['kind'] }));
  const filisteos: TentDef[] = [
    [-16, -300, 2.9, 'red'], [-5, -304, 3.3, 'stripe'], [7, -299, 3.0, 'red'], [18, -305, 2.6, 'stripe'],
    [-26, -306, 3.1, 'stripe'], [28, -300, 3.4, 'red'], [0, -310, 3.1, 'red'],
  ].map(([dx, z, rot, kind]) => ({ x: px(z as number) + (dx as number), z: z as number, rot: rot as number, kind: kind as TentDef['kind'] }));
  tents(scene, israel.concat(filisteos), colliders, flags);
  const formar = ejercito(scene, [
    { z: FILA_ISRAEL, x0: px(FILA_ISRAEL) - 12, n: 18, color: '#8a6f4e', dir: -1 },
    { z: FILA_FILISTEA, x0: px(FILA_FILISTEA) - 14, n: 20, color: '#9c3b2a', dir: 1 },
  ]);

  // Vegetación en las laderas, lejos del camino y de los campamentos.
  const free = (x: number, z: number) => Math.abs(x - px(z)) > 5 && z < Z_START + 8 && z > -226;
  const gen = (): [number, number] => { const z = Z_START + 2 - rand() * 228; return [px(z) + (rand() * 2 - 1) * 50, z]; };
  const tr: Spot[] = scatter(lowEnd ? 50 : 70, 1400, gen, free, 5);
  for (const t of tr) t.s = 0.7 + rand() * 0.6;
  trees(scene, tr.filter((_, i) => i % 3 === 0), colliders, true);
  trees(scene, tr.filter((_, i) => i % 3 !== 0), colliders);
  const rk: Spot[] = scatter(80, 1500, gen, (x, z) => free(x, z) || (Math.abs(x - px(z)) > 3 && Math.abs(x - px(z)) < 5 && rand() < 0.3), 2.5);
  for (const r of rk) r.s = Math.abs(r.x - px(r.z)) > 10 ? 0.5 + rand() * 1.4 : 0.25 + rand() * 0.4;
  rocks(scene, rk, colliders);
  const bs: Spot[] = scatter(60, 900, gen, free, 3);
  const rt: Spot[] = scatter(lowEnd ? 24 : 40, 900, gen, (x, z) => free(x, z) || (Math.abs(x - px(z)) > 2.6 && rand() < 0.25), 2.5);
  for (const b of rt) b.s = 0.6 + rand() * 0.5;
  broom(scene, rt);
  for (const b of bs) b.s = 0.5 + rand() * 0.6;
  bushes(scene, bs);
  grass(scene, lowEnd ? 900 : 1500, { cx: 0, cz: -112, rx: 45, rz: 125 }, (x, z) => {
    const ax = Math.abs(x - px(z));
    return ax > 1.6 && ax < 30;
  });

  const amb = createAmbient(scene, lowEnd, { birds: { x: px(-142), z: -142 } });
  return {
    scene, height: heightCamino, colliders, sun, formar,
    clamp(x, z) {
      z = clamp(z, Z_END - 6, Z_START + 6);
      const c = px(z);
      return [clamp(x, c - 7.5, c + 7.5), z];
    },
    update(t) {
      water.update(t);
      flags.update(t);
      amb.update(t);
    },
  };
}

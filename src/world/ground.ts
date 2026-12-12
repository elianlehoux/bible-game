import * as THREE from 'three';
import { hash } from '../util/math';
import type { SunRig } from './sky';

// Piezas comunes a todos los mapas: la altura del suelo, la malla del terreno y la interfaz World.

export interface Point { x: number; z: number }
export interface Collider extends Point { r: number }
export type HeightFn = (x: number, z: number) => number;

let current: HeightFn = () => 0;

/**
 * Altura del suelo del mapa activo. Personajes, honda y efectos la usan para apoyarse.
 * Cada mapa registra la suya con setGround() al activarse.
 */
export const H: HeightFn = (x, z) => current(x, z);

export function setGround(fn: HeightFn): void { current = fn; }

/** Un mapa ya construido: su escena, el suelo y los obstáculos fijos. */
export interface World {
  scene: THREE.Scene;
  height: HeightFn;
  colliders: Collider[];
  sun: SunRig;
  /** Devuelve la posición dentro del área caminable. */
  clamp(x: number, z: number): [number, number];
  /** Velocidad relativa en ese punto (1 = normal; el agua, por ejemplo, frena). */
  speedAt?(x: number, z: number): number;
  update(t: number): void;
}

export interface TerrainOpts {
  width: number;
  depth: number;
  cx?: number;
  cz?: number;
  /** Metros por celda, aproximado. */
  cell?: number;
  height: HeightFn;
  /** Color de cada triángulo según su centro, su pendiente (0 plano, 1 vertical) y un número al azar estable. */
  color(out: THREE.Color, x: number, y: number, z: number, slope: number, r: number): void;
}

/** Malla de terreno low poly con un color por triángulo. */
export function createTerrainMesh(scene: THREE.Scene, o: TerrainOpts): THREE.Mesh {
  const cell = o.cell ?? 2.5;
  const g = new THREE.PlaneGeometry(o.width, o.depth, Math.round(o.width / cell), Math.round(o.depth / cell));
  g.rotateX(-Math.PI / 2);
  g.translate(o.cx ?? 0, 0, o.cz ?? 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, o.height(p.getX(i), p.getZ(i)));
  const tg = g.toNonIndexed();
  g.dispose();
  tg.computeVertexNormals();

  const tp = tg.attributes.position, cols = new Float32Array(tp.count * 3), c = new THREE.Color();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  for (let f = 0; f < tp.count; f += 3) {
    a.fromBufferAttribute(tp, f); b.fromBufferAttribute(tp, f + 1); d.fromBufferAttribute(tp, f + 2);
    const n = e1.subVectors(b, a).cross(e2.subVectors(d, a)).normalize();
    const r = hash(f, 3);
    o.color(c, (a.x + b.x + d.x) / 3, (a.y + b.y + d.y) / 3, (a.z + b.z + d.z) / 3, 1 - Math.abs(n.y), r);
    c.offsetHSL(0, 0, (r - 0.5) * 0.045);
    for (let k = 0; k < 3; k++) cols.set([c.r, c.g, c.b], (f + k) * 3);
  }
  tg.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const terrain = new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.96 }));
  terrain.receiveShadow = true;
  scene.add(terrain);
  return terrain;
}

/**
 * Borde suave: cerca de un camino o de un lecho (a distancia `d`, que empieza en `inner`), mezcla el color con el
 * de ese borde durante `width` metros. El azar estable `r` de cada triángulo deshace la línea recta.
 */
export function softEdge(c: THREE.Color, edge: THREE.Color, d: number, inner: number, width: number, r: number): void {
  const k = 1 - (d - inner) / width;
  if (k > 0) c.lerp(edge, Math.min(1, k) * (0.25 + r * 0.6));
}

/** Manchones de caliza y de tierra desnuda en el pasto, para que las laderas no sean de un solo verde. */
export function patches(c: THREE.Color, x: number, z: number, rock: THREE.Color, dirt: THREE.Color, noise: (x: number, z: number) => number): void {
  const a = noise(x * 0.13 + 40, z * 0.13 - 17), b = noise(x * 0.21 - 9, z * 0.21 + 23);
  if (a > 0.66) c.lerp(rock, Math.min(1, (a - 0.66) * 6) * 0.55);
  else if (b > 0.7) c.lerp(dirt, Math.min(1, (b - 0.7) * 6) * 0.45);
}

export interface Water { update(t: number): void }

export interface WaterOpts {
  /** Dirección del sol (para el brillo). */
  sun: THREE.Vector3;
  /** Qué coordenada de la UV cruza el cauce: 'u' si el arroyo corre a lo largo de v, 'v' si corre a lo largo de u. */
  across: 'u' | 'v';
  /** Largo del cauce en metros, para que las ondas tengan el mismo tamaño en cualquier arroyo. */
  length: number;
}

/**
 * Agua de arroyo con un shader barato: ondas que corren con la corriente (desplazamiento de UV), brillo del sol y
 * espuma en las orillas. El vaivén de la superficie va en el vertex shader, sin tocar la geometría desde la CPU.
 */
export function createWaterMesh(scene: THREE.Scene, g: THREE.BufferGeometry, y: number, o: WaterOpts): Water {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, y);
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    t: { value: 0 },
    deep: { value: new THREE.Color('#3f7f9e') },
    shallow: { value: new THREE.Color('#78b2c4') },
    foam: { value: new THREE.Color('#eef3ee') },
    sunCol: { value: new THREE.Color('#fff2d2') },
    sunDir: { value: o.sun.clone().normalize() },
    len: { value: o.length },
    acrossU: { value: o.across === 'u' ? 1 : 0 },
  }]);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms, transparent: true, fog: true, depthWrite: false,
    vertexShader: `#include <fog_pars_vertex>
uniform float t; varying vec2 vUv; varying vec3 vW;
void main() {
  vUv = uv;
  vec4 w = modelMatrix * vec4(position, 1.0);
  w.y += sin(t * 1.7 + w.z * 0.45 + w.x * 0.6) * 0.05;
  vW = w.xyz;
  vec4 mvPosition = viewMatrix * w;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`,
    fragmentShader: `#include <fog_pars_fragment>
uniform float t; uniform float len; uniform float acrossU;
uniform vec3 deep; uniform vec3 shallow; uniform vec3 foam; uniform vec3 sunCol; uniform vec3 sunDir;
varying vec2 vUv; varying vec3 vW;
void main() {
  float a = mix(vUv.y, vUv.x, acrossU);
  float l = mix(vUv.x, vUv.y, acrossU) * len;
  float edge = abs(a - 0.5) * 2.0;
  vec3 c = mix(deep, shallow, smoothstep(0.25, 1.0, edge));
  float r1 = sin(l * 1.3 - t * 2.2 + sin(a * 9.0 + l * 0.4) * 1.2);
  float r2 = sin(l * 2.9 - t * 3.1 + a * 5.0);
  float rip = 0.5 * (r1 + r2);
  vec3 n = normalize(vec3(rip * 0.14, 1.0, r2 * 0.14));
  vec3 h = normalize(normalize(cameraPosition - vW) + sunDir);
  c += sunCol * pow(max(dot(n, h), 0.0), 90.0) * 1.3;
  c += vec3(0.05) * smoothstep(0.55, 1.0, rip);
  float f = smoothstep(0.74, 0.97, edge + rip * 0.07);
  c = mix(c, foam, f * 0.75);
  gl_FragColor = vec4(c, mix(0.8, 0.95, f));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`,
  }));
  scene.add(m);
  return { update(t) { uniforms.t.value = t; } };
}

/**
 * Libera la memoria de GPU de una escena que ya no se usa: geometrías, texturas de sus materiales y el mapa de
 * sombras de las luces. Los materiales no se liberan: los de `mat()` se comparten entre niveles y liberarlos
 * obligaría a recompilar sus shaders.
 */
export function disposeScene(scene: THREE.Scene): void {
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
    if (m.material) {
      for (const mm of Array.isArray(m.material) ? m.material : [m.material]) {
        for (const v of Object.values(mm)) if (v && (v as THREE.Texture).isTexture) (v as THREE.Texture).dispose();
      }
    }
    const l = o as THREE.DirectionalLight;
    if (l.isLight && l.shadow) l.shadow.dispose();
  });
  scene.clear();
}

/** Mantiene un punto dentro de una elipse centrada en (cx, cz). */
export function clampEllipse(x: number, z: number, rx: number, rz: number, cx = 0, cz = 0): [number, number] {
  const dx = x - cx, dz = z - cz, e = Math.hypot(dx / rx, dz / rz);
  return e > 1 ? [cx + dx / e, cz + dz / e] : [x, z];
}

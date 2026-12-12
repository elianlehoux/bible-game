import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mesh } from './materials';

/** Material común de las piezas mate fusionadas: el color va en cada vértice. */
const PAINT = new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.84, metalness: 0, flatShading: true });
const PAINT_2S = new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.84, metalness: 0, flatShading: true, side: THREE.DoubleSide });

/** Una pieza a fusionar: su geometría, su material y dónde va. */
export interface Piece { geo: THREE.BufferGeometry; m: THREE.Material; mx: THREE.Matrix4 }

/** Se puede pintar con color por vértice: mate, opaco, sin textura y con la rugosidad de `mat()`. */
function paintable(m: THREE.Material): m is THREE.MeshStandardMaterial {
  const s = m as THREE.MeshStandardMaterial;
  return s.isMeshStandardMaterial === true && s.metalness === 0 && !s.transparent && !s.map && !s.emissiveMap
    && Math.abs(s.roughness - 0.84) < 0.2 && s.emissive.getHex() === 0;
}

/**
 * Junta piezas en pocas mallas: todas las mate en una (o dos, si hay de doble cara) con color por vértice, y el
 * resto agrupado por material. Devuelve las mallas, la primera es la principal. Cada pieza deja de ser un draw call
 * propio, y eso vale doble porque la pasada de sombras dibuja todo otra vez.
 */
export function mergePieces(pieces: Piece[]): THREE.Mesh[] {
  const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  for (const it of pieces) {
    const paint = paintable(it.m);
    const target = paint ? (it.m.side === THREE.DoubleSide ? PAINT_2S : PAINT) : it.m;
    const g = it.geo.index ? it.geo.toNonIndexed() : it.geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    g.applyMatrix4(it.mx);
    if (paint) {
      const n = g.attributes.position.count, c = new Float32Array(n * 3), col = (it.m as THREE.MeshStandardMaterial).color;
      for (let i = 0; i < n; i++) { c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; }
      g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    }
    let arr = buckets.get(target);
    if (!arr) buckets.set(target, (arr = []));
    arr.push(g);
  }
  const out: THREE.Mesh[] = [];
  for (const [m, geos] of buckets) {
    const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos)!;
    if (geos.length > 1) for (const g of geos) g.dispose();
    out.push(mesh(merged, m));
  }
  return out;
}

const _inv = new THREE.Matrix4();

/**
 * Fusiona las mallas de un grupo que no se mueve (una casa, una tienda, una pila de bultos) en pocas mallas.
 * Las mallas que tienen que seguir sueltas (llamas, banderas animadas) se pasan en `keep`.
 */
export function bake(group: THREE.Object3D, keep: THREE.Object3D[] = []): void {
  group.updateMatrixWorld(true);
  _inv.copy(group.matrixWorld).invert();
  const pieces: Piece[] = [], drop: THREE.Mesh[] = [];
  group.traverse((o) => {
    const me = o as THREE.Mesh;
    if (!me.isMesh || keep.includes(me) || Array.isArray(me.material)) return;
    pieces.push({ geo: me.geometry, m: me.material, mx: new THREE.Matrix4().multiplyMatrices(_inv, me.matrixWorld) });
    drop.push(me);
  });
  if (pieces.length < 2) return;
  for (const me of drop) me.removeFromParent();
  for (const me of mergePieces(pieces)) group.add(me);
}

import * as THREE from 'three';
import { mat, BRONZE } from '../util/materials';
import { rand } from '../util/math';
import { H } from '../world/ground';
import { mergePieces, type Piece } from '../util/merge';

/**
 * Apariencia de un personaje armado con formas simples.
 * En el juego final esto se reemplaza por modelos 3D con esqueleto (ver docs/investigacion/estilo-visual.md).
 */
export interface Look {
  tunic: string;
  skin?: string;
  hair?: string;
  belt?: string;
  scale?: number;
  beard?: boolean;
  /** Color del casco, o 'bronze'. */
  helmet?: string;
  crest?: string;
  crown?: boolean;
  /** Tocado de plumas filisteo. */
  feathers?: boolean;
  cape?: string;
  armor?: boolean;
  greaves?: boolean;
  spear?: boolean | 'big';
  staff?: boolean;
  bag?: boolean;
  /** Carga atada a la espalda (los víveres para los hermanos). */
  sack?: boolean;
  shield?: boolean;
}

export interface Person {
  g: THREE.Group;
  rig: THREE.Group;
  body: THREE.Mesh;
  legL: THREE.Group;
  legR: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  phase: number;
  seed: number;
  /** Brazos en alto (festejo). */
  armsUp: boolean;
  /** El brazo derecho lo controla la honda. */
  sling: boolean;
  /** Sus mallas, para prender y apagar la sombra según la distancia. */
  meshes: THREE.Mesh[];
  /** Los grandes (Goliat) hacen sombra siempre. */
  big: boolean;
  /** La cabeza gira sola para mirar a David (ver `setFocus`). */
  head: THREE.Group;
  /** Párpados: una malla oculta que solo se dibuja durante el parpadeo, así no suma draw calls. */
  lids: THREE.Mesh;
  /** Segundos hasta el próximo parpadeo. */
  blinkT: number;
}

/** A quién miran los demás: David, dónde está y si hay un diálogo abierto. Lo actualiza Game en cada cuadro. */
const FOCUS = { who: null as Person | null, x: 0, z: 0, talking: false };

/** Marca a David como el centro de atención: los cercanos lo miran, y si hay diálogo asienten al hablar. */
export function setFocus(who: Person, x: number, z: number, talking: boolean): void {
  FOCUS.who = who; FOCUS.x = x; FOCUS.z = z; FOCUS.talking = talking;
}
/** Más lejos que esto no se ve el parpadeo ni el giro de cabeza en un teléfono. */
const FACE_R = 14;
const BLINK = 0.13;

/** Personajes en la escena actual, para decidir quién hace sombra. */
const PEOPLE = new Set<Person>();
/** Más lejos que esto de David, un personaje no hace sombra: en el teléfono serían unos pocos píxeles. */
const SHADOW_R = 22;

/**
 * Prende la sombra de los personajes cercanos a (x, z) y la apaga en los lejanos. Cada personaje cuesta unos seis
 * draw calls más en la pasada de sombras, así que esto es lo que más pesa en el valle lleno de gente.
 */
export function shadowLod(x: number, z: number): void {
  for (const p of PEOPLE) {
    const on = p.big || Math.hypot(p.g.position.x - x, p.g.position.z - z) < SHADOW_R;
    if (p.meshes[0].castShadow === on) continue;
    for (const m of p.meshes) m.castShadow = on;
  }
}

/** Olvida a todos los personajes (al descargar el nivel; la escena se libera aparte). */
export function forgetPeople(): void {
  PEOPLE.clear();
}

const GEO = {
  leg: new THREE.CylinderGeometry(0.1, 0.085, 0.74, 6).translate(0, -0.37, 0),
  foot: new THREE.BoxGeometry(0.17, 0.08, 0.28),
  body: new THREE.CylinderGeometry(0.29, 0.47, 1.02, 8),
  belt: new THREE.CylinderGeometry(0.33, 0.36, 0.09, 8),
  shoulder: new THREE.SphereGeometry(0.3, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2),
  arm: new THREE.CylinderGeometry(0.085, 0.07, 0.6, 6).translate(0, -0.3, 0),
  hand: new THREE.IcosahedronGeometry(0.085, 0),
  head: new THREE.IcosahedronGeometry(0.29, 1),
  hair: new THREE.SphereGeometry(0.305, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.56),
  eye: new THREE.BoxGeometry(0.05, 0.065, 0.03),
  white: new THREE.BoxGeometry(0.085, 0.072, 0.02),
  brow: new THREE.BoxGeometry(0.1, 0.024, 0.03),
  lid: new THREE.BoxGeometry(0.095, 0.08, 0.02),
  beard: new THREE.IcosahedronGeometry(0.19, 0),
  helmet: new THREE.SphereGeometry(0.335, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.5),
  ring: new THREE.CylinderGeometry(0.3, 0.3, 0.11, 10, 1, true),
  spike: new THREE.ConeGeometry(0.045, 0.14, 4),
  feather: new THREE.ConeGeometry(0.045, 0.36, 4),
  shaft: new THREE.CylinderGeometry(0.03, 0.03, 2.6, 5),
  bigShaft: new THREE.CylinderGeometry(0.065, 0.065, 3.2, 6),
  tip: new THREE.ConeGeometry(0.06, 0.24, 4),
  armor: new THREE.CylinderGeometry(0.34, 0.5, 0.78, 8),
  scale: new THREE.BoxGeometry(0.11, 0.13, 0.025),
};
const EYE = mat('#1a1410');
const WHITE = mat('#ece6da');
const WOOD = mat('#6a4a30');
const GOLD = mat('#e2b445', { metalness: 0.6, roughness: 0.3 });

const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();

/**
 * Junta las piezas de una parte rígida del cuerpo (una pierna, un brazo, el torso, la cabeza) en pocas mallas
 * (ver `mergePieces`).
 */
class Parts {
  private list: Piece[] = [];

  add(geo: THREE.BufferGeometry, m: THREE.MeshStandardMaterial, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1): this {
    _q.setFromEuler(_e.set(rx, ry, rz));
    this.list.push({ geo, m, mx: new THREE.Matrix4().compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz)) });
    return this;
  }

  /** Arma las mallas en (x, y, z) dentro de `parent`. Devuelve la principal; las demás quedan colgadas de ella. */
  build(parent: THREE.Object3D, x = 0, y = 0, z = 0): THREE.Mesh {
    const inv = new THREE.Matrix4().makeTranslation(-x, -y, -z);
    for (const it of this.list) it.mx.premultiply(inv);
    const [main, ...rest] = mergePieces(this.list);
    main.position.set(x, y, z);
    parent.add(main);
    for (const me of rest) main.add(me);
    return main;
  }
}

export function createPerson(scene: THREE.Scene, o: Look, x: number, z: number, yaw: number): Person {
  const g = new THREE.Group(), rig = new THREE.Group();
  g.add(rig);
  rig.scale.setScalar(o.scale ?? 1);
  const skin = mat(o.skin ?? '#c68b61'), tunic = mat(o.tunic), hair = mat(o.hair ?? '#3a2a20');
  const legM = o.greaves ? BRONZE : skin;

  const mkLeg = (lx: number) => {
    const l = new THREE.Group();
    l.position.set(lx, 0.74, 0);
    new Parts().add(GEO.leg, legM).add(GEO.foot, mat('#4a3020'), 0, -0.71, 0.05).build(l);
    rig.add(l);
    return l;
  };
  const legL = mkLeg(-0.15), legR = mkLeg(0.15);

  // Torso: el cuerpo respira (escala en y), así que todo lo que va pegado a él se arma alrededor de su centro.
  const torso = new Parts()
    .add(GEO.body, tunic, 0, 1.2, 0)
    .add(GEO.belt, mat(o.belt ?? '#5a3b22'), 0, 1.15, 0)
    .add(GEO.shoulder, tunic, 0, 1.66, 0, 0, 0, 0, 1, 0.6, 1);
  if (o.armor) {
    torso.add(GEO.armor, BRONZE, 0, 1.36, 0);
    // Cota de malla de escamas (1 S 17:5): cuatro hileras de escamas en relieve, alternadas, sobre la coraza.
    for (let row = 0; row < 4; row++) {
      const y = 1.06 + row * 0.17, rad = 0.49 - row * 0.042;
      for (let i = 0; i < 12; i++) {
        const a = ((i + (row % 2) * 0.5) / 12) * Math.PI * 2;
        torso.add(GEO.scale, BRONZE, Math.sin(a) * rad, y, Math.cos(a) * rad, -0.2, a, 0);
      }
    }
  }
  if (o.cape) torso.add(new THREE.BoxGeometry(0.72, 1.15, 0.06), mat(o.cape), 0, 1.2, -0.33);
  if (o.bag) torso.add(new THREE.BoxGeometry(0.24, 0.28, 0.12), mat('#6e4a2c'), 0.36, 1.0, 0.1);
  if (o.sack) {
    torso.add(new THREE.IcosahedronGeometry(0.36, 1), mat('#b59a6a'), 0, 1.45, -0.42, 0, 0, 0, 1.1, 1.25, 0.8);
    torso.add(new THREE.CylinderGeometry(0.2, 0.18, 0.5, 7), mat('#a37a44'), 0.18, 1.95, -0.38);
  }
  const body = torso.build(rig, 0, 1.2, 0);

  const mkArm = (ax: number, extra?: (p: Parts) => void) => {
    const a = new THREE.Group();
    a.position.set(ax, 1.62, 0);
    const p = new Parts().add(GEO.arm, tunic).add(GEO.hand, skin, 0, -0.64, 0);
    extra?.(p);
    p.build(a);
    rig.add(a);
    return a;
  };
  const armL = mkArm(-0.37, (p) => {
    if (o.staff) p.add(new THREE.CylinderGeometry(0.035, 0.035, 2.1, 5), mat('#7a5a38'), 0, -0.35, 0.05);
    if (o.shield) p.add(new THREE.BoxGeometry(1.0, 1.55, 0.1), mat('#7a5a36'), -0.05, -0.45, 0.32);
  });
  const armR = mkArm(0.37, (p) => {
    if (!o.spear) return;
    // La lanza va en la mano derecha: misma parte rígida que el brazo.
    const big = o.spear === 'big';
    p.add(big ? GEO.bigShaft : GEO.shaft, WOOD, 0, -0.62 + 0.5, 0.06);
    p.add(GEO.tip, mat('#7c7f86', { metalness: 0.6, roughness: 0.4 }), 0, -0.62 + (big ? 2.2 : 1.9), 0.06);
  });

  const head = new THREE.Group();
  head.position.set(0, 2.02, 0);
  rig.add(head);
  const hp = new Parts()
    .add(GEO.head, skin)
    .add(GEO.hair, hair, 0, 0.03, -0.02, -0.3)
    .add(GEO.white, WHITE, -0.1, 0.02, 0.258)
    .add(GEO.white, WHITE, 0.1, 0.02, 0.258)
    .add(GEO.eye, EYE, -0.1, 0.02, 0.268)
    .add(GEO.eye, EYE, 0.1, 0.02, 0.268)
    // Cejas, un poco inclinadas hacia afuera.
    .add(GEO.brow, hair, -0.1, 0.095, 0.262, 0, 0, 0.12)
    .add(GEO.brow, hair, 0.1, 0.095, 0.262, 0, 0, -0.12);
  if (o.beard) {
    // Barba con volumen: el mentón, el bigote y las patillas.
    hp.add(GEO.beard, hair, 0, -0.17, 0.15, 0, 0, 0, 1, 0.95, 0.75)
      .add(GEO.beard, hair, 0, -0.075, 0.235, 0, 0, 0, 0.62, 0.22, 0.32)
      .add(GEO.beard, hair, -0.2, -0.07, 0.1, 0, 0, 0, 0.42, 0.75, 0.5)
      .add(GEO.beard, hair, 0.2, -0.07, 0.1, 0, 0, 0, 0.42, 0.75, 0.5);
  }
  if (o.helmet) hp.add(GEO.helmet, o.helmet === 'bronze' ? BRONZE : mat(o.helmet, { metalness: 0.3, roughness: 0.5 }), 0, 0.06, 0, 0, 0, 0, 1, 0.92, 1);
  if (o.crest) hp.add(new THREE.BoxGeometry(0.06, 0.22, 0.52), mat(o.crest), 0, 0.38, -0.02);
  if (o.crown) {
    hp.add(GEO.ring, mat('#e2b445', { metalness: 0.6, roughness: 0.3, side: THREE.DoubleSide }), 0, 0.25, 0);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      hp.add(GEO.spike, GOLD, Math.sin(a) * 0.3, 0.36, Math.cos(a) * 0.3);
    }
  }
  if (o.feathers) {
    hp.add(GEO.ring, mat('#9c2f22', { side: THREE.DoubleSide }), 0, 0.14, 0);
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2;
      hp.add(GEO.feather, mat('#efe3c4'), Math.sin(a) * 0.26, 0.36, Math.cos(a) * 0.26, Math.cos(a) * 0.35, 0, -Math.sin(a) * 0.35);
    }
  }
  hp.build(head);

  g.position.set(x, H(x, z), z);
  g.rotation.y = yaw;
  scene.add(g);
  const meshes: THREE.Mesh[] = [];
  g.traverse((ob) => { if ((ob as THREE.Mesh).isMesh) meshes.push(ob as THREE.Mesh); });
  // Los párpados van aparte (no entran en `meshes`: no hacen sombra).
  const lids = new Parts().add(GEO.lid, skin, -0.1, 0.02, 0.275).add(GEO.lid, skin, 0.1, 0.02, 0.275).build(head);
  lids.visible = false;
  const p: Person = { g, rig, body, legL, legR, armL, armR, phase: 0, seed: rand() * 6, armsUp: false, sling: false, meshes, big: (o.scale ?? 1) > 1.3, head, lids, blinkT: 1 + rand() * 4 };
  PEOPLE.add(p);
  return p;
}

/** Caminar (speed 0..1), respirar y festejar. */
export function animatePerson(p: Person, speed: number, dt: number, t: number): void {
  if (speed > 0.05) {
    p.phase += dt * (5 + 7 * speed);
    const a = Math.sin(p.phase) * 0.75 * Math.min(1, speed * 1.3);
    p.legL.rotation.x = a;
    p.legR.rotation.x = -a;
    p.armL.rotation.x = -a * 0.7;
    if (!p.sling) p.armR.rotation.x = a * 0.7;
    p.rig.position.y = Math.abs(Math.sin(p.phase)) * 0.07;
  } else {
    p.legL.rotation.x *= 0.8;
    p.legR.rotation.x *= 0.8;
    p.armL.rotation.x *= 0.85;
    if (!p.sling) p.armR.rotation.x *= 0.85;
    p.rig.position.y *= 0.8;
  }
  if (p.armsUp) {
    p.armL.rotation.x = -2.7 + Math.sin(t * 9) * 0.2;
    p.armR.rotation.x = -2.7 + Math.cos(t * 9) * 0.2;
  }
  p.body.scale.y = 1 + Math.sin(t * 2 + p.seed) * 0.015;
  face(p, dt, t);
}

/** Parpadeo cada 3–6 s y cabeza que mira a David cuando está cerca (y asiente si hay diálogo). */
function face(p: Person, dt: number, t: number): void {
  const dx = FOCUS.x - p.g.position.x, dz = FOCUS.z - p.g.position.z, d2 = dx * dx + dz * dz;
  if (d2 > FACE_R * FACE_R) {
    p.lids.visible = false;
    return;
  }
  p.blinkT -= dt;
  if (p.blinkT <= 0) p.blinkT = 3 + rand() * 3;
  p.lids.visible = p.blinkT < BLINK;
  let yaw = 0, nod = 0;
  if (p !== FOCUS.who && d2 < 36 && d2 > 0.25) {
    yaw = Math.atan2(dx, dz) - p.g.rotation.y;
    yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
    yaw = Math.max(-1, Math.min(1, yaw));
    if (FOCUS.talking && d2 < 25) nod = Math.sin(t * 5.5 + p.seed) * 0.05;
  }
  const k = Math.min(1, dt * 5);
  p.head.rotation.y += (yaw - p.head.rotation.y) * k;
  p.head.rotation.x += (nod - p.head.rotation.x) * k;
}

/** Saca al personaje de la escena y libera sus mallas (cada personaje tiene las suyas, ya armadas). */
export function removePerson(scene: THREE.Scene, p: Person): void {
  scene.remove(p.g);
  PEOPLE.delete(p);
  p.g.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).geometry.dispose(); });
}

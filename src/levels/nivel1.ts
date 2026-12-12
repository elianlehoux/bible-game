import * as THREE from 'three';
import { H, type Collider, type Point, type World } from '../world/ground';
import { createBelen, REDIL, GUARIDA, MATORRAL, OVEJAS, HUIDA } from '../world/belen';
import { createSheep, updateSheep, type Sheep } from '../actors/sheep';
import { createLion, animateLion, type Lion } from '../actors/lion';
import { DAVID } from '../content/comun';
import { DIALOGOS as D, MISIONES, AVISOS } from '../content/nivel1';
import { lerpAngle, rand } from '../util/math';
import { Fx } from '../game/fx';
import { Reuse } from '../util/pool';
import type { BotHint, CamShot, Level, LevelCtx, LevelDef, Target } from './types';

type Stage = 'juntar' | 'leon' | 'perseguir' | 'pelea' | 'volver' | 'fin';
type Flock = Sheep & { state: 'graze' | 'follow' | 'pen' | 'carried' | 'loose'; lamb: boolean; order: number };
/**
 * El león: primero una escena que se ve entera (sale del matorral, ruge, entra al redil y agarra
 * un cordero); después huye hacia su cueva, y al alcanzarlo se vuelve contra David: un duelo de
 * frente, con la cámara detrás de David, en el que hay que golpearlo cuando salta.
 */
type LionMode = 'hidden' | 'emerge' | 'roar' | 'rush' | 'grab' | 'exit' | 'wait' | 'flee' | 'bay' | 'stalk' | 'crouch' | 'pounce' | 'hurt' | 'recover' | 'down';
const SCENE_MODES: LionMode[] = ['emerge', 'roar', 'rush', 'grab', 'exit'];

const FOLLOW_R = 3.4;
const SWING_TIME = 0.35;
/** Cuánto dura el agazapado antes del salto, y desde cuándo un golpe le da. */
const CROUCH_TIME = 1.1, HIT_FROM = 0.35;
/** En el salto, a esta distancia cae el golpe que David tenía preparado. */
const MEET_R = 2.6;
/** Pausa tranquila entre juntar la última oveja y que aparezca el león. */
const CALM = 3.2;
/** Donde el león sale de entre las matas. */
const HIDE_OUT: Point = { x: MATORRAL.x + 2.6, z: MATORRAL.z - 2.4 };
/** Camino del león con el cordero hacia su cueva; al final se planta (no tiene adónde ir). */
const ROUTE: Point[] = HUIDA;
/** Distancia a la que el león acecha a David en el duelo. */
const DUEL_D = 6;

export const nivel1: LevelDef = {
  n: 1,
  titulo: 'El pastor de Belén',
  ref: '1 Samuel 16:11; 17:34–37',
  resumen: 'Junta las ovejas de tu padre en el redil antes de que caiga la tarde. Si viene una fiera, defiende el rebaño con tu cayado.',
  create: (ctx) => new Pastor(ctx),
};

const inPen = (x: number, z: number, pad = 0): boolean => Math.hypot(x - REDIL.x, z - REDIL.z) < REDIL.r - pad;
/** Punto justo afuera de la entrada del redil. */
const GATE: Point = { x: REDIL.x + Math.cos(REDIL.gap) * (REDIL.r + 1.6), z: REDIL.z + Math.sin(REDIL.gap) * (REDIL.r + 1.6) };
/** Punto justo adentro de la entrada. */
const GATE_IN: Point = { x: REDIL.x + Math.cos(REDIL.gap) * (REDIL.r - 1.8), z: REDIL.z + Math.sin(REDIL.gap) * (REDIL.r - 1.8) };
/** Radio por el que se rodea el muro por fuera. */
const AROUND_R = REDIL.r + 1.7;

const angleOf = (x: number, z: number): number => Math.atan2(z - REDIL.z, x - REDIL.x);
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/** Distancia del centro del redil al segmento (ax,az)–(bx,bz). */
function centerToSeg(ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((REDIL.x - ax) * dx + (REDIL.z - az) * dz) / l2)) : 0;
  return Math.hypot(ax + dx * t - REDIL.x, az + dz * t - REDIL.z);
}

/**
 * Próximo punto al que camina algo que está afuera del redil para llegar a (tx, tz) sin atravesar
 * el muro: lo rodea por fuera y entra por la abertura.
 */
function rodear(x: number, z: number, tx: number, tz: number): Point {
  const r = Math.hypot(x - REDIL.x, z - REDIL.z);
  if (r < REDIL.r - 0.4) return { x: tx, z: tz }; // ya está adentro
  const inside = Math.hypot(tx - REDIL.x, tz - REDIL.z) < REDIL.r + 0.3;
  const sa = angleOf(x, z);
  if (inside) {
    // Frente a la abertura: entra derecho. Si no, primero va hasta la entrada.
    if (Math.abs(wrap(sa - REDIL.gap)) < REDIL.gapHalf * 0.8 && r < REDIL.r + 2.6) return GATE_IN;
    tx = GATE.x; tz = GATE.z;
    if (Math.hypot(x - GATE.x, z - GATE.z) < 0.8) return GATE_IN;
  }
  // Si el camino directo choca con el muro, da la vuelta por fuera.
  if (centerToSeg(x, z, tx, tz) > REDIL.r + 0.9) return { x: tx, z: tz };
  const diff = wrap(angleOf(tx, tz) - sa), a = sa + Math.sign(diff) * Math.min(Math.abs(diff), 0.6);
  return { x: REDIL.x + Math.cos(a) * AROUND_R, z: REDIL.z + Math.sin(a) * AROUND_R };
}
/** Donde el león se detiene al salir del redil, ya con el cordero. */
const EXIT: Point = { x: GATE.x - 2.5, z: GATE.z + 2 };

class Pastor implements Level {
  world: World;
  start = { x: 0, z: 12, yaw: Math.PI * 0.8 };
  look = DAVID;

  private stage: Stage = 'juntar';
  private flock: Flock[];
  private lion: Lion;
  private lionMode: LionMode = 'hidden';
  private lionT = 0;
  private bleat = 2;
  private lionWp = 0;
  private pounceDir = new THREE.Vector3();
  private pounceLeft = 0;
  private pounceTotal = 1;
  private knock = new THREE.Vector3();
  private hits = 0;
  private stalkFor = 2;
  /** Duelo: dirección de David al león y costado (para que el león se mueva un poco de lado). */
  private duelDir = new THREE.Vector3();
  private stalkSide = 1;
  /** David trastabilla hacia atrás cuando el león lo alcanza. */
  private stagger = 0;
  private staggerDir = new THREE.Vector3();
  /** Cuenta regresiva tranquila antes del león (-1 = todavía no empezó). */
  private calm = -1;
  /** Toma final del redil (-1 = todavía no). */
  private endT = -1;
  private lamb: Flock | null = null;
  private swing = 0;
  /** Golpe preparado (cayado en alto) esperando que el león llegue. */
  private ready = false;
  /** Tras golpear al aire, un momento sin poder golpear. */
  private cool = 0;
  private told = { sigue: false, entrada: false, golpea: false, espera: false };
  private fx: Fx;
  private ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private shot: CamShot = { pos: new THREE.Vector3(), look: new THREE.Vector3(), rate: 2.5 };
  private cols = new Reuse<Collider>(() => ({ x: 0, z: 0, r: 0 }));

  constructor(private ctx: LevelCtx) {
    this.world = createBelen(ctx.lowEnd, 'tarde');
    const scene = this.world.scene;
    this.fx = new Fx(scene);
    this.flock = OVEJAS.map((o, i) => {
      const s = createSheep(scene, o.x, o.z, o.cordero ? 0.6 : 1) as Flock;
      s.state = 'graze';
      s.lamb = !!o.cordero;
      s.order = i;
      s.roam = 3;
      return s;
    });
    this.lion = createLion(scene, GUARIDA.x, GUARIDA.z, 0);
    this.lion.g.visible = false;
    // Círculo en el suelo que avisa el salto del león: se cierra y se pone rojo cuando hay que golpear.
    this.ring = new THREE.Mesh(
      new THREE.RingGeometry(0.86, 1, 40),
      new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }),
    );
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.visible = false;
    scene.add(this.ring);
  }

  begin(): void {
    this.ctx.hud.area('Campos de Belén', 'Belén de Judá');
    this.updateQuest();
    this.ctx.dialog.say(D.intro);
  }

  private penned(): number {
    let n = 0;
    for (const s of this.flock) if (s.state === 'pen') n++;
    return n;
  }

  private updateQuest(): void {
    const s = this.stage;
    if (s === 'juntar') this.ctx.quest(MISIONES.juntar, [this.penned(), this.flock.length]);
    else if (s === 'leon') this.ctx.quest(MISIONES.leon);
    else if (s === 'perseguir') this.ctx.quest(MISIONES.perseguir);
    else if (s === 'pelea') this.ctx.quest(MISIONES.pelea, [this.hits, 3]);
    else if (s === 'volver') this.ctx.quest(MISIONES.volver);
    else this.ctx.quest(MISIONES.fin);
  }

  targets(): Target[] { return []; }

  /** La oveja suelta más cercana; si ya te siguen todas, la entrada del redil. */
  guide(): Point | null {
    const pl = this.ctx.player;
    if (this.stage === 'perseguir') return this.lion.g.position;
    if (this.stage !== 'juntar' && this.stage !== 'volver') return null;
    const want = this.stage === 'juntar' ? 'graze' : 'loose';
    let best: Point | null = null, bd = Infinity;
    for (const s of this.flock) {
      if (s.state !== want) continue;
      const d = Math.hypot(s.g.position.x - pl.x, s.g.position.z - pl.z);
      if (d < bd) { bd = d; best = s.g.position; }
    }
    if (best) return best;
    return this.flock.some((s) => s.state === 'follow') ? GATE : null;
  }
  interact(): void { /* en este nivel no hay con quién hablar */ }

  /** Ya en plena huida (no recién salido del redil) y al alcance del cayado. */
  private canHitFleeing(): boolean {
    return (this.lionMode === 'bay' || (this.lionMode === 'flee' && this.lionT > 1.5)) && this.lionDist() < 3.2;
  }

  /** El león está por saltar o saltando: un golpe ahora le da. */
  private inWindow(): boolean {
    return this.stage === 'pelea' && ((this.lionMode === 'crouch' && this.lionT > HIT_FROM) || this.lionMode === 'pounce');
  }

  action(): { label: string; run(): void } | null {
    if (this.stage === 'pelea' && this.lionMode !== 'down') return { label: this.ready ? '¡Listo!' : this.inWindow() ? '¡Ahora!' : 'Golpear', run: () => this.strike() };
    if (this.stage === 'perseguir' && this.canHitFleeing()) return { label: 'Golpear', run: () => this.strike() };
    return null;
  }

  canMove(): boolean { return !SCENE_MODES.includes(this.lionMode) && this.lionMode !== 'wait' && this.stage !== 'pelea' && this.endT < 0; }

  camera(): CamShot | null {
    const p = this.lion.g.position;
    if (this.lionMode === 'emerge' || this.lionMode === 'roar') {
      // Cerca del matorral, mirando al león de frente.
      const cx = HIDE_OUT.x + 5.5, cz = HIDE_OUT.z - 6;
      this.shot.pos.set(cx, H(cx, cz) + 2.4, cz);
      this.shot.look.set(p.x, p.y + 1.1, p.z);
      this.shot.rate = 3;
      return this.shot;
    }
    if (this.lionMode === 'rush' || this.lionMode === 'grab' || this.lionMode === 'exit' || this.lionMode === 'wait') {
      // De costado, para ver la carrera hasta el redil y lo que pasa adentro.
      const cx = -5, cz = 0;
      this.shot.pos.set(cx, H(cx, cz) + 7, cz);
      this.shot.look.set(p.x * 0.6 + REDIL.x * 0.4, p.y + 0.8, p.z * 0.6 + REDIL.z * 0.4);
      this.shot.rate = 2.2;
      return this.shot;
    }
    const pl = this.ctx.player;
    if (this.stage === 'perseguir') {
      // Detrás de David, mirando al león: siempre se ve adónde va, y "adelante" es hacia él.
      const dx = p.x - pl.x, dz = p.z - pl.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d;
      const cx = pl.x - ux * 6.5, cz = pl.z - uz * 6.5;
      this.shot.pos.set(cx, H(cx, cz) + 3.6, cz);
      this.shot.look.set(pl.x + ux * Math.min(d, 8) * 0.6, H(pl.x, pl.z) + 1, pl.z + uz * Math.min(d, 8) * 0.6);
      this.shot.rate = 2.5;
      return this.shot;
    }
    if (this.stage === 'pelea') {
      // Detrás de David, alto y de costado: David abajo a un lado y el león de frente, sin taparlo.
      const u = this.duelDir, cx = pl.x - u.x * 5 + u.z * 2.4, cz = pl.z - u.z * 5 - u.x * 2.4;
      this.shot.pos.set(cx, H(cx, cz) + 4, cz);
      this.shot.look.set(pl.x + u.x * 3.6, H(pl.x, pl.z) + 0.3, pl.z + u.z * 3.6);
      this.shot.rate = 3;
      return this.shot;
    }
    if (this.endT >= 0) {
      // Final: el redil al atardecer, desde arriba.
      const cx = REDIL.x - 10, cz = REDIL.z + 10;
      this.shot.pos.set(cx, H(cx, cz) + 8, cz);
      this.shot.look.set(REDIL.x, H(REDIL.x, REDIL.z) + 0.5, REDIL.z);
      this.shot.rate = 0.7;
      return this.shot;
    }
    return null;
  }

  colliders(): Collider[] {
    const out = this.cols.begin();
    for (const s of this.flock) if (s.state !== 'carried') this.col(s.g.position.x, s.g.position.z, s.lamb ? 0.35 : 0.55);
    const solid = this.lion.g.visible && (this.lionMode === 'flee' || this.lionMode === 'bay');
    if (solid) this.col(this.lion.g.position.x, this.lion.g.position.z, 1.0);
    return out;
  }
  private col(x: number, z: number, r: number): void { const c = this.cols.next(); c.x = x; c.z = z; c.r = r; }

  // ---------- Ciclo ----------

  update(dt: number): void {
    if (this.swing > 0) this.swing -= dt;
    if (this.cool > 0) this.cool -= dt;
    this.animateSwing(dt);
    if (this.stagger > 0) {
      // Trastabilla hacia atrás, sin saltos.
      const pl = this.ctx.player, v = this.stagger * 6 * dt;
      [pl.x, pl.z] = this.world.clamp(pl.x + this.staggerDir.x * v, pl.z + this.staggerDir.z * v);
      this.stagger = Math.max(0, this.stagger - dt * 2.6);
    }
    this.updateFlock(dt);
    // Un balido de vez en cuando mientras se junta el rebaño.
    if ((this.bleat -= dt) <= 0) {
      this.bleat = 5 + rand() * 7;
      if (this.stage === 'juntar' || this.stage === 'volver') this.ctx.sound.balido();
    }
    this.updateLion(dt);
    this.updateRing();
    this.fx.update(dt);
    const open = this.ctx.dialog.open;
    // Todas adentro: un momento de calma antes del león, para que se lea el aviso.
    if (this.stage === 'juntar' && this.penned() === this.flock.length && !open) {
      if (this.calm < 0) { this.calm = CALM; this.ctx.hud.toast(AVISOS.todas, 2.8); }
      else if ((this.calm -= dt) <= 0) this.lionAttack();
    }
    if (this.endT >= 0 && (this.endT += dt) > 3.4) { this.endT = -2; this.ctx.complete(); }
  }

  private animateSwing(dt: number): void {
    const arm = this.ctx.player.person.armL;
    if (this.ready) {
      // Cayado en alto, esperando el salto.
      arm.rotation.x += (-2.6 - arm.rotation.x) * (1 - Math.exp(-dt * 18));
      return;
    }
    if (this.swing > 0) {
      // Levanta el cayado y lo baja con fuerza.
      const k = 1 - this.swing / SWING_TIME;
      arm.rotation.x = k < 0.4 ? -2.6 * (k / 0.4) : -2.6 + 3.2 * ((k - 0.4) / 0.6);
    }
  }

  // ---------- Ovejas ----------

  private updateFlock(dt: number): void {
    const pl = this.ctx.player, T = this.ctx.T;
    let followers = 0;
    for (const s of this.flock) {
      const p = s.g.position;
      if (s.state === 'carried') continue;
      if (s.state === 'graze' && Math.hypot(p.x - pl.x, p.z - pl.z) < FOLLOW_R && this.stage === 'juntar') {
        s.state = 'follow';
        if (!this.told.sigue) { this.told.sigue = true; this.ctx.hud.toast(AVISOS.sigue, 2.6); }
      }
      if (s.state === 'loose' && Math.hypot(p.x - pl.x, p.z - pl.z) < FOLLOW_R && this.stage === 'volver') s.state = 'follow';
      if (s.state === 'follow') {
        const k = followers++;
        // Sigue a David sin atravesar el muro: lo rodea y entra por la abertura.
        const wp = rodear(p.x, p.z, pl.x, pl.z), toDavid = wp.x === pl.x && wp.z === pl.z;
        const tx = wp.x, tz = wp.z;
        const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz), keep = toDavid ? 1.8 + k * 0.45 : 0;
        if (d > keep) {
          const v = Math.min(d - keep, dt * (d > 6 ? 7 : 5));
          let nx = p.x + (dx / d) * v, nz = p.z + (dz / d) * v;
          [nx, nz] = this.push(s, nx, nz);
          p.x = nx; p.z = nz;
          s.g.rotation.y = lerpAngle(s.g.rotation.y, Math.atan2(dx, dz), 0.15);
        }
        p.y = H(p.x, p.z) + Math.abs(Math.sin(T * 9 + s.order)) * 0.06;
        if (inPen(p.x, p.z, 0.9) && (this.stage === 'juntar' || (this.stage === 'volver' && s === this.lamb))) this.pen(s);
        continue;
      }
      updateSheep(s, dt, T);
      [p.x, p.z] = this.push(s, p.x, p.z);
    }
    if (!this.told.entrada && followers > 0 && Math.hypot(pl.x - REDIL.x, pl.z - REDIL.z) < REDIL.r + 3 && !inPen(pl.x, pl.z)) {
      this.told.entrada = true;
      this.ctx.hud.toast(AVISOS.entrada, 2.4);
    }
  }

  /** Empuja a la oveja fuera de muros, árboles y otras ovejas. */
  private push(s: Flock, x: number, z: number): [number, number] {
    const r = s.lamb ? 0.35 : 0.5;
    for (const c of this.world.colliders) {
      const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz), m = c.r + r;
      if (d < m && d > 1e-4) { x = c.x + (dx / d) * m; z = c.z + (dz / d) * m; }
    }
    for (const o of this.flock) {
      if (o === s || o.state === 'carried') continue;
      const dx = x - o.g.position.x, dz = z - o.g.position.z, d = Math.hypot(dx, dz);
      if (d < 0.9 && d > 1e-4) { x += (dx / d) * (0.9 - d) * 0.5; z += (dz / d) * (0.9 - d) * 0.5; }
    }
    return this.world.clamp(x, z);
  }

  private pen(s: Flock): void {
    s.state = 'pen';
    const a = rand() * Math.PI * 2, r = rand() * (REDIL.r - 2.2);
    s.home = { x: REDIL.x + Math.cos(a) * r, z: REDIL.z + Math.sin(a) * r };
    s.tx = s.home.x; s.tz = s.home.z;
    s.roam = 1.2;
    if (this.stage === 'juntar') this.updateQuest();
    if (this.stage === 'volver' && s === this.lamb) this.finish();
  }

  // ---------- El león ----------

  private lionDist(): number {
    const p = this.lion.g.position;
    return Math.hypot(p.x - this.ctx.player.x, p.z - this.ctx.player.z);
  }

  /** Aviso en el diálogo y después la escena: el león sale del matorral y va por un cordero. */
  private lionAttack(): void {
    this.stage = 'leon';
    this.updateQuest();
    this.ctx.mood('tension');
    this.lamb = this.flock.find((s) => s.lamb && s.state === 'pen') ?? this.flock[0];
    this.ctx.dialog.say(D.acecho, () => {
      const L = this.lion;
      L.g.visible = true;
      L.g.position.set(MATORRAL.x, H(MATORRAL.x, MATORRAL.z), MATORRAL.z);
      L.g.rotation.y = Math.atan2(HIDE_OUT.x - MATORRAL.x, HIDE_OUT.z - MATORRAL.z);
      L.crouch = 0.5;
      this.setLion('emerge');
    });
  }

  private moveLion(tx: number, tz: number, speed: number, dt: number): number {
    const p = this.lion.g.position, dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
    if (d > 0.01) {
      const v = Math.min(d, speed * dt);
      p.x += (dx / d) * v;
      p.z += (dz / d) * v;
      this.lion.g.rotation.y = lerpAngle(this.lion.g.rotation.y, Math.atan2(dx, dz), 1 - Math.exp(-dt * 8));
    }
    p.y = H(p.x, p.z);
    return d;
  }

  private faceDavid(dt: number, rate = 6): void {
    const p = this.lion.g.position, pl = this.ctx.player;
    this.lion.g.rotation.y = lerpAngle(this.lion.g.rotation.y, Math.atan2(pl.x - p.x, pl.z - p.z), 1 - Math.exp(-dt * rate));
  }

  private updateLion(dt: number): void {
    const L = this.lion, pl = this.ctx.player, m = this.lionMode;
    if (!L.g.visible) return;
    // Mientras se lee un diálogo, el león espera (no ataca por detrás del texto).
    if (this.ctx.dialog.open && m !== 'wait' && m !== 'down') { animateLion(L, 0, dt, this.ctx.T); return; }
    this.lionT += dt;
    if (m !== 'pounce') L.leap = Math.max(0, L.leap - dt * 5);
    if (m !== 'crouch' && m !== 'pounce' && m !== 'emerge') L.crouch = Math.max(0, L.crouch - dt * 3);
    let speed = 0;
    switch (m) {
      case 'emerge': {
        // Sale despacio de entre las matas, agazapado.
        const d = this.moveLion(HIDE_OUT.x, HIDE_OUT.z, 1.5, dt);
        speed = d > 0.05 ? 0.25 : 0;
        if (d <= 0.05 && this.lionT > 1.6) this.setLion('roar');
        break;
      }
      case 'roar': {
        const p = L.g.position;
        L.g.rotation.y = lerpAngle(L.g.rotation.y, Math.atan2(GATE.x - p.x, GATE.z - p.z), 1 - Math.exp(-dt * 4));
        L.roar = Math.sin(Math.min(1, this.lionT / 1.5) * Math.PI);
        if (this.lionT > 0.4 && this.lionT - dt <= 0.4) this.ctx.shake(0.35);
        if (this.lionT > 1.8) { L.roar = 0; this.lionWp = 0; this.setLion('rush'); }
        break;
      }
      case 'rush': {
        // Corre al redil, entra por la abertura y va derecho al cordero.
        const lamb = this.lamb!, wps: Point[] = [GATE, GATE_IN, lamb.g.position];
        const wp = wps[this.lionWp], last = this.lionWp === 2;
        const d = this.moveLion(wp.x, wp.z, this.lionWp === 0 ? 8.5 : 5, dt);
        speed = 1;
        if (!last && d < 0.8) this.lionWp++;
        if (last && d < 1.4) {
          const lp = L.g.position;
          lamb.state = 'carried';
          L.mouth.add(lamb.g);
          lamb.g.position.set(0, -0.3, 0.05);
          lamb.g.rotation.set(0, Math.PI / 2, 0);
          L.carry = true;
          this.ctx.slow(0.9);
          this.fx.dust(lp.x, lp.y + 0.4, lp.z, 10, 0.8);
          this.setLion('grab');
        }
        break;
      }
      case 'grab': {
        // Se da vuelta con el cordero en la boca.
        const p = L.g.position;
        L.g.rotation.y = lerpAngle(L.g.rotation.y, Math.atan2(GATE_IN.x - p.x, GATE_IN.z - p.z), 1 - Math.exp(-dt * 6));
        speed = 0.15;
        if (this.lionT > 0.7) { this.lionWp = 0; this.setLion('exit'); }
        break;
      }
      case 'exit': {
        const wps: Point[] = [GATE_IN, GATE, EXIT];
        const d = this.moveLion(wps[this.lionWp].x, wps[this.lionWp].z, 5.5, dt);
        speed = 0.85;
        if (d < 0.6 && this.lionWp < 2) this.lionWp++;
        else if (d < 0.3) {
          this.setLion('wait');
          this.ctx.dialog.say(D.leon, () => {
            // David se vuelve hacia el león y empieza la persecución.
            const p = L.g.position;
            pl.yaw = Math.atan2(p.x - pl.x, p.z - pl.z);
            this.lionWp = 0;
            this.setLion('flee');
            this.stage = 'perseguir';
            this.updateQuest();
            this.ctx.hud.toast(AVISOS.escapa, 3);
          });
        }
        break;
      }
      case 'wait':
        this.faceDavid(dt, 3);
        break;
      case 'flee': {
        // Corre a su cueva con el cordero en la boca: primero un pique para tomar distancia; después,
        // cargado, va más lento que David, y si David se queda atrás, afloja.
        const d = this.lionDist(), wp = ROUTE[this.lionWp];
        const v = this.lionT < 2.5 ? 9 : d > 14 ? 2.6 : d > 7 ? 3.6 : 4.4;
        if (this.moveLion(wp.x, wp.z, v, dt) < 1) {
          if (this.lionWp < ROUTE.length - 1) this.lionWp++;
          else this.setLion('bay');
        }
        speed = v / 6.5;
        break;
      }
      case 'bay':
        // Acorralado contra las rocas de la cueva: se da vuelta, mirando a David.
        this.faceDavid(dt, 3);
        break;
      case 'stalk': {
        // Acecha de frente, moviéndose un poco de lado, siempre a la misma distancia de David.
        const u = this.duelDir, off = Math.sin(this.lionT * 1.3) * 1.6 * this.stalkSide;
        const tx = pl.x + u.x * DUEL_D + u.z * off, tz = pl.z + u.z * DUEL_D - u.x * off;
        const d = this.moveLion(tx, tz, 2.4, dt);
        this.faceDavid(dt, 8);
        speed = d > 0.1 ? 0.3 : 0;
        if (this.lionT > this.stalkFor) this.setLion('crouch');
        break;
      }
      case 'crouch': {
        this.faceDavid(dt, 8);
        L.crouch = Math.min(1, L.crouch + dt * 3);
        if (!this.told.golpea) { this.told.golpea = true; this.ctx.hud.toast(AVISOS.golpea, 3.2); }
        if (this.lionT > CROUCH_TIME) {
          const p = L.g.position;
          this.pounceDir.set(pl.x - p.x, 0, pl.z - p.z).normalize();
          this.pounceTotal = this.pounceLeft = Math.hypot(pl.x - p.x, pl.z - p.z) - 0.6;
          this.setLion('pounce');
        }
        break;
      }
      case 'pounce': {
        L.crouch = Math.max(0, L.crouch - dt * 6);
        L.leap = Math.min(1, L.leap + dt * 8);
        const p = L.g.position, v = Math.min(this.pounceLeft, 10 * dt);
        p.x += this.pounceDir.x * v;
        p.z += this.pounceDir.z * v;
        this.pounceLeft -= v;
        const k = Math.min(1, Math.max(0, 1 - this.pounceLeft / this.pounceTotal));
        p.y = H(p.x, p.z) + Math.sin(k * Math.PI) * 0.9;
        if (this.ready && this.lionDist() < MEET_R) { this.landHit(); break; }
        if (this.pounceLeft <= 0) {
          // Lo alcanza: David trastabilla hacia atrás y el león vuelve a tomar distancia.
          this.staggerDir.copy(this.pounceDir);
          this.stagger = 1;
          this.ctx.shake(0.4);
          this.fx.dust(pl.x, H(pl.x, pl.z) + 0.3, pl.z, 12, 1);
          this.ctx.hud.toast(AVISOS.derribo, 2.8, true);
          this.setLion('recover');
        }
        break;
      }
      case 'hurt': {
        // El golpe lo hace retroceder.
        const p = L.g.position, k = Math.max(0, 1 - this.lionT / 0.5);
        [p.x, p.z] = this.world.clamp(p.x + this.knock.x * k * dt * 7, p.z + this.knock.z * k * dt * 7);
        p.y = H(p.x, p.z);
        this.faceDavid(dt, 3);
        if (this.lionT > 0.8) this.setLion('recover');
        break;
      }
      case 'recover': {
        // Vuelve a su lugar frente a David, de espaldas un momento y después lo encara.
        const u = this.duelDir, d = this.moveLion(pl.x + u.x * DUEL_D, pl.z + u.z * DUEL_D, 4.5, dt);
        if (d < 0.6) this.faceDavid(dt, 6);
        speed = d > 0.3 ? 0.5 : 0;
        if (this.lionT > 1.1 && d < 0.6) this.setLion('stalk');
        break;
      }
      case 'down':
        L.down = Math.min(1, L.down + dt * 1.4);
        break;
    }
    animateLion(L, speed, dt, this.ctx.T);
    this.trail(speed);
  }

  /** Huellas y polvo del león a la carrera: una huella cada 0,9 m, alternando el lado. */
  private trail(speed: number): void {
    const p = this.lion.g.position, dx = p.x - this.trailX, dz = p.z - this.trailZ;
    if (speed < 0.5 || !this.lion.g.visible) { this.trailX = p.x; this.trailZ = p.z; return; }
    if (dx * dx + dz * dz < 0.81) return;
    this.trailX = p.x; this.trailZ = p.z;
    const yaw = this.lion.g.rotation.y, side = (this.trailSide = -this.trailSide) * 0.28;
    this.fx.print(p.x + Math.cos(yaw) * side, p.z - Math.sin(yaw) * side, yaw);
    if (!this.ctx.lowEnd) this.fx.kick(p.x - Math.sin(yaw) * 0.9, p.z - Math.cos(yaw) * 0.9);
  }
  private trailX = 0;
  private trailZ = 0;
  private trailSide = 1;

  private updateRing(): void {
    const show = this.stage === 'pelea' && (this.lionMode === 'crouch' || this.lionMode === 'pounce');
    this.ring.visible = show;
    if (!show) return;
    const p = this.lion.g.position;
    const k = this.lionMode === 'pounce' ? 1 : Math.min(1, this.lionT / CROUCH_TIME);
    const s = 2.7 - k * 1.3;
    this.ring.scale.set(s, s, s);
    this.ring.position.set(p.x, H(p.x, p.z) + 0.06, p.z);
    this.ring.material.color.set(this.ready ? '#9be07a' : this.inWindow() ? '#ff5a3a' : '#ffd27a');
  }

  private setLion(m: LionMode): void {
    this.lionMode = m;
    this.lionT = 0;
    if (m === 'roar') this.ctx.sound.rugido();
    if (m === 'stalk') { this.stalkFor = 1.4 + rand() * 1.2; this.stalkSide = rand() < 0.5 ? -1 : 1; }
  }

  /** Golpe con el cayado. */
  private strike(): void {
    if (this.swing > 0 || this.cool > 0) return;
    if (!this.ready && !(this.stage === 'pelea' && this.inWindow())) this.swing = SWING_TIME;
    const L = this.lion, p = L.g.position, pl = this.ctx.player;
    if (this.stage === 'perseguir' && this.canHitFleeing()) {
      // Le saca el cordero de la boca (1 S 17:35).
      const lamb = this.lamb!;
      this.world.scene.attach(lamb.g);
      L.carry = false;
      L.hurt = 1;
      this.ctx.sound.cayado();
      // Cae a un costado, fuera de la línea del duelo.
      const sx = Math.cos(L.g.rotation.y), sz = -Math.sin(L.g.rotation.y);
      lamb.g.position.set(p.x + sx * 2.6, 0, p.z + sz * 2.6);
      lamb.g.position.y = H(lamb.g.position.x, lamb.g.position.z);
      lamb.g.rotation.set(0, 0, 0);
      lamb.state = 'loose';
      lamb.home = { x: lamb.g.position.x, z: lamb.g.position.z };
      lamb.tx = lamb.home.x; lamb.tz = lamb.home.z;
      lamb.roam = 0.6;
      this.fx.dust(p.x, p.y + 0.6, p.z, 10, 0.8);
      this.ctx.shake(0.25);
      this.stage = 'pelea';
      this.hits = 0;
      this.knock.set(p.x - pl.x, 0, p.z - pl.z).normalize();
      // El duelo se juega en esta línea: David quieto y el león de frente.
      this.duelDir.copy(this.knock);
      pl.yaw = Math.atan2(this.duelDir.x, this.duelDir.z);
      this.setLion('hurt');
      this.updateQuest();
      this.ctx.dialog.say(D.suelta);
      return;
    }
    if (this.stage !== 'pelea' || this.lionMode === 'down' || this.ready) return;
    if (this.inWindow()) {
      // A tiempo: levanta el cayado y el golpe cae cuando el león llega.
      this.swing = 0;
      this.ready = true;
      return;
    }
    // Antes de tiempo: golpea al aire y tarda un momento en reponerse.
    this.cool = 0.8;
    if (!this.told.espera) {
      this.told.espera = true;
      this.ctx.hud.toast(AVISOS.espera, 2.6);
    }
  }

  /** El golpe preparado le da al león en pleno salto. */
  private landHit(): void {
    const L = this.lion, p = L.g.position, pl = this.ctx.player;
    this.ready = false;
    this.swing = SWING_TIME * 0.6;
    this.hits++;
    this.ctx.shake(0.35);
    this.ctx.slow(0.35);
    this.fx.dust(p.x, p.y + 0.8, p.z, 14, 0.9);
    L.hurt = 1;
    this.ctx.sound.cayado();
    L.crouch = 0;
    L.leap = 0;
    p.y = H(p.x, p.z);
    this.knock.set(p.x - pl.x, 0, p.z - pl.z).normalize();
    this.updateQuest();
    if (this.hits >= 3) {
      this.setLion('down');
      this.stage = 'volver';
      this.ctx.slow(0.8);
      this.ctx.mood('campo');
      this.ctx.dialog.say(D.vencido, () => this.updateQuest());
      return;
    }
    this.ctx.hud.toast(AVISOS.golpe(this.hits), 1.8, true);
    this.setLion('hurt');
  }

  private finish(): void {
    this.stage = 'fin';
    this.updateQuest();
    this.ctx.dialog.say(D.fin, () => { this.endT = 0; });
  }

  /**
   * Recorrido automático: con el rebaño detrás, entrar al redil por la abertura (la flecha solo señala la
   * entrada); en la pelea, golpear solo cuando el círculo se pone rojo.
   */
  bot(): BotHint | null {
    if (this.stage === 'pelea') return { act: this.inWindow() && !this.ready && this.cool <= 0 };
    if (this.guide() === GATE) {
      const pl = this.ctx.player;
      return { go: rodear(pl.x, pl.z, REDIL.x, REDIL.z) };
    }
    return null;
  }

  debug() {
    return {
      stage: this.stage, lion: this.lionMode, hits: this.hits, penned: this.penned(), window: this.inWindow(),
      flock: this.flock.map((s) => ({ x: s.g.position.x, z: s.g.position.z, state: s.state, lamb: s.lamb })),
      lionPos: { x: this.lion.g.position.x, z: this.lion.g.position.z },
      /** Mete todas las ovejas al redil (para probar el león). */
      penAll: () => { for (const s of this.flock) { s.g.position.set(REDIL.x, H(REDIL.x, REDIL.z), REDIL.z); this.pen(s); s.g.position.set(s.home.x, H(s.home.x, s.home.z), s.home.z); } },
      strike: () => this.strike(),
    };
  }
}

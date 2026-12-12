import * as THREE from 'three';
import { H, setGround, disposeScene, type Collider } from '../world/ground';
import { createPerson, animatePerson, removePerson, shadowLod, forgetPeople, setFocus, type Person, type Look } from '../actors/person';
import { canopyCull, forgetCanopies, setWind } from '../world/kit';
import { setWalker } from '../world/ambient';
import { FINAL } from '../content/comun';
import { clamp, lerpAngle } from '../util/math';
import { Hud } from './hud';
import { Dialog } from './dialog';
import { Input } from './input';
import { Music, type Mood } from './music';
import { NIVELES } from '../levels';
import { runAutoplay, runAutoplayAll, type AutoHost, type AutoOptions } from './autoplay';
import type { Level, LevelCtx, LevelDef, PlayerApi, Target } from '../levels/types';

type Mode = 'title' | 'card' | 'play' | 'end';

/** Inclinación de la cámara: positiva mira desde arriba, negativa mira hacia las colinas. */
const CAM_PITCH0 = 0.42, CAM_PITCH_MIN = -0.3, CAM_PITCH_MAX = 1.05, CAM_DIST = 10.3;
/** Después de mover la cámara a mano, espera esto antes de volver a seguir a David. */
const MANUAL_HOLD = 1.2;
const WALK_SPEED = 6.4;
const NO_COLLIDERS: Collider[] = [];
/** Ventaja (en metros) del objetivo que señala la flecha guía al elegir con quién hablar. */
const GUIDE_BONUS = 1.6;
const SAVE_KEY = 'honda.nivel';
/** Clima de la música al empezar cada nivel. */
const LEVEL_MOOD: Record<number, Mood> = { 1: 'campo', 2: 'campo', 3: 'camino', 4: 'tension' };

/** Nivel más alto desbloqueado (se guarda en el navegador). */
export function savedLevel(): number {
  try { return clamp(Number(localStorage.getItem(SAVE_KEY)) || 1, 1, NIVELES.length); } catch { return 1; }
}
/** El episodio ya se terminó al menos una vez. */
export function episodeDone(): boolean {
  try { return Number(localStorage.getItem(SAVE_KEY)) > NIVELES.length; } catch { return false; }
}
function saveLevel(n: number): void {
  try { if (n > savedLevel()) localStorage.setItem(SAVE_KEY, String(n)); } catch { /* sin almacenamiento */ }
}

/**
 * El juego: maneja el jugador, la cámara, la interfaz y el paso de un nivel al siguiente.
 * Lo propio de cada nivel (mapa, personajes, misiones) vive en src/levels/.
 */
export class Game {
  mode: Mode = 'title';
  scene = new THREE.Scene();
  private def!: LevelDef;
  private level!: Level;
  private ctx: LevelCtx;
  private pl!: { p: Person; x: number; z: number; yaw: number; speed: number; moving: number; look: Look };

  private camYaw = 0;
  private camPitch = CAM_PITCH0;
  private dragYaw = 0;
  private dragPitch = 0;
  private camDragging = false;
  private levelDrag = false;
  private manualHold = 0;
  private near: Target | null = null;
  /**
   * Copia propia del objetivo al alcance: los niveles reutilizan sus objetos de `targets()` en cada cuadro, así
   * que guardar la referencia de uno podría terminar apuntando a otro.
   */
  private nearCopy: Target = { id: '', name: '', verb: '', x: 0, z: 0 };
  private slowT = 0;
  private shakeT = 0;
  private T = 0;
  /** Durante el recorrido automático de prueba, el ciclo normal no avanza el juego. */
  private auto = false;
  private colLists: Collider[][] = [NO_COLLIDERS, NO_COLLIDERS];
  /** Cuenta regresiva para revisar qué personajes hacen sombra (no hace falta en cada cuadro). */
  private lodT = 0;

  readonly music = new Music();
  private hud = new Hud();
  private dialog = new Dialog();
  private input: Input;
  private camPos = new THREE.Vector3();
  private look = new THREE.Vector3();
  private tmp = new THREE.Vector3();

  constructor(private camera: THREE.PerspectiveCamera, private stage: HTMLElement, public lowEnd: boolean) {
    this.input = new Input(stage, document.getElementById('joy')!, document.getElementById('knob')!, document.getElementById('act')!);
    this.input.onAction = () => this.action();
    this.input.onTap = () => { if (this.dialog.open) this.dialog.advance(); };
    this.input.drag = {
      start: () => {
        if (this.mode !== 'play' || this.dialog.open) return;
        this.levelDrag = this.level.drag?.start() ?? false;
        if (this.levelDrag) return;
        this.dragYaw = this.camYaw;
        this.dragPitch = this.camPitch;
        this.camDragging = true;
      },
      move: (dx, dy) => {
        if (this.dialog.open) return;
        if (this.levelDrag) return this.level.drag?.move(dx, dy);
        if (!this.camDragging) return;
        // Arrastrar hacia arriba mira hacia arriba (las colinas); hacia abajo, desde más alto.
        this.camYaw = this.dragYaw - dx * 0.006;
        this.camPitch = clamp(this.dragPitch + dy * 0.005, CAM_PITCH_MIN, CAM_PITCH_MAX);
      },
      end: (cancelled) => {
        if (this.camDragging) { this.camDragging = false; this.manualHold = MANUAL_HOLD; }
        if (this.levelDrag) { this.levelDrag = false; if (!this.dialog.open) this.level.drag?.end(cancelled); }
      },
    };
    // El repaso del episodio: título y referencia de cada nivel con una línea de lo que pasó.
    const recap = document.getElementById('endRecap')!;
    NIVELES.forEach((def, i) => {
      const li = document.createElement('li'), b = document.createElement('b'), span = document.createElement('span'), small = document.createElement('small');
      b.textContent = def.titulo;
      span.textContent = FINAL.recorrido[i]?.texto ?? '';
      small.textContent = ` ${FINAL.recorrido[i]?.ref ?? def.ref}`;
      span.append(small);
      li.style.animationDelay = `${0.4 + i * 0.35}s`;
      li.append(b, span);
      recap.append(li);
    });
    (document.getElementById('endQuote') as HTMLElement).textContent = FINAL.cita;
    (document.getElementById('endNote') as HTMLElement).textContent = FINAL.nota;

    const game = this;
    const player: PlayerApi = {
      get x() { return game.pl.x; }, set x(v) { game.pl.x = v; },
      get z() { return game.pl.z; }, set z(v) { game.pl.z = v; },
      get yaw() { return game.pl.yaw; }, set yaw(v) { game.pl.yaw = v; },
      get person() { return game.pl.p; },
      get speed() { return game.pl.speed; }, set speed(v) { game.pl.speed = v; },
      get moving() { return game.pl.moving; },
      setLook: (look) => {
        const sling = this.pl.p.sling;
        removePerson(this.scene, this.pl.p);
        this.pl.p = createPerson(this.scene, look, this.pl.x, this.pl.z, this.pl.yaw);
        this.pl.p.sling = sling;
        this.pl.look = look;
      },
      teleport: (x, z, yaw) => { this.pl.x = x; this.pl.z = z; if (yaw !== undefined) this.pl.yaw = yaw; },
    };
    this.ctx = {
      hud: this.hud, dialog: this.dialog, player, camera,
      // Se lee al crear cada nivel: si la calidad automática baja a "ahorro", el próximo nivel ya sale más liviano.
      get lowEnd() { return game.lowEnd; },
      get T() { return game.T; },
      quest: (text, progress) => this.hud.setQuest(text, progress ?? null),
      complete: () => this.complete(),
      slow: (s) => { this.slowT = s; },
      shake: (s) => { this.shakeT = s; },
      fade: (mid) => this.hud.fade(mid),
      snapCamera: () => this.snapCamera(),
      mood: (m) => this.music.setMood(m),
      grito: () => this.music.grito(),
      sound: this.music,
    };
  }

  private stepHalf = 0;

  get timeScale(): number { return this.slowT > 0 ? 0.28 : 1; }
  get levelNumber(): number { return this.def?.n ?? 0; }

  // ---------- Niveles ----------

  /** Construye el nivel n (sin empezarlo). En la pantalla de título se ve de fondo. */
  load(n: number): void {
    this.music.honda(false);
    if (this.level) { forgetPeople(); forgetCanopies(); disposeScene(this.scene); }
    this.def = NIVELES[n - 1];
    this.dialog.close();
    this.hud.hideAll();
    this.level = this.def.create(this.ctx);
    this.scene = this.level.world.scene;
    setGround(this.level.world.height);
    const s = this.level.start;
    this.pl = { p: createPerson(this.scene, this.level.look, s.x, s.z, s.yaw), x: s.x, z: s.z, yaw: s.yaw, speed: 1, moving: 0, look: this.level.look };
    this.T = 0;
    this.slowT = this.shakeT = 0;
    // En la pantalla de título suena tranquila; el clima de cada nivel se pone al empezarlo.
    this.music.setMood('campo');
    this.snapCamera();
  }

  /** Muestra la tarjeta del nivel; al tocar "Empezar" arranca. */
  showCard(n: number): void {
    if (this.def?.n !== n) this.load(n);
    this.mode = 'card';
    this.input.active = false;
    this.hud.hideAll();
    this.hud.card(this.def, NIVELES.length, () => this.startLevel());
  }

  private complete(): void {
    const n = this.def.n;
    saveLevel(n + 1);
    if (n >= NIVELES.length) {
      this.mode = 'end';
      this.input.active = false;
      this.hud.hideAll();
      this.dialog.close();
      this.music.setMood('campo');
      const end = document.getElementById('end')!;
      end.hidden = false;
      (end.querySelector('button') as HTMLButtonElement).focus({ preventScroll: true });
      return;
    }
    // Sin menú entre niveles: una pantalla con el texto que los une y sigue solo.
    const next = NIVELES[n];
    this.mode = 'card';
    this.input.active = false;
    this.hud.hideAll();
    this.hud.chapter(next, NIVELES.length, () => this.load(next.n), () => this.startLevel());
  }

  /** Empieza el nivel cargado. */
  private startLevel(): void {
    this.music.setMood(LEVEL_MOOD[this.def.n] ?? 'campo');
    this.mode = 'play';
    this.input.active = true;
    this.hud.showQuest(true);
    this.snapCamera();
    this.level.begin();
  }

  restart(): void {
    document.getElementById('end')!.hidden = true;
    this.showCard(1);
  }

  /** Vuelve a la pantalla de título (para elegir nivel). */
  toTitle(): void {
    document.getElementById('end')!.hidden = true;
    document.getElementById('title')!.hidden = false;
    this.mode = 'title';
    this.music.setMood('campo');
  }

  // ---------- Ciclo ----------

  /** dt: tiempo de juego (puede ir en cámara lenta). rdt: tiempo real. */
  update(dt: number, rdt: number): void {
    if (!this.auto) this.tick(dt, rdt);
  }

  private tick(dt: number, rdt: number): void {
    if (!this.level) return;
    if (this.slowT > 0) this.slowT -= rdt;
    if (this.manualHold > 0) this.manualHold -= rdt;
    this.T += dt;
    setFocus(this.pl.p, this.pl.x, this.pl.z, this.dialog.open);
    setWind(this.T);
    setWalker(this.pl.x, this.pl.z, this.mode === 'play' ? this.pl.moving : 0);
    if (this.mode === 'play') {
      this.updatePlayer(dt, rdt);
      this.level.update(dt, rdt);
    } else {
      animatePerson(this.pl.p, 0, dt, this.T);
    }
    this.level.world.update(this.T);
    this.dialog.update(rdt);
    this.hud.hold(this.dialog.open);
    this.hud.update(rdt);
    this.updateUi();
    this.updateCamera(rdt);
  }

  /** Empuja (x, z) fuera de los obstáculos del mundo y de los del nivel (sin juntarlos en una lista nueva). */
  private resolve(x: number, z: number, r: number): [number, number] {
    const lists = this.colLists;
    lists[0] = this.level.world.colliders;
    lists[1] = this.level.colliders?.() ?? NO_COLLIDERS;
    for (let it = 0; it < 2; it++) {
      for (const all of lists) {
        for (const c of all) {
          const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz), m = c.r + r;
          if (d < m && d > 1e-4) { x = c.x + (dx / d) * m; z = c.z + (dz / d) * m; }
        }
      }
    }
    return this.level.world.clamp(x, z);
  }

  private updatePlayer(dt: number, rdt: number): void {
    const pl = this.pl;
    let { x: ix, y: iy } = this.input.axis();
    const free = !this.dialog.open && (this.level.canMove?.() ?? true);
    if (!free) ix = iy = 0;
    const mag = Math.min(1, Math.hypot(ix, iy));
    pl.moving = 0;
    if (mag > 0.08) {
      // Relativo a la cámara: "arriba" en el joystick es alejarse de la cámara.
      const fx = -Math.sin(this.camYaw), fz = -Math.cos(this.camYaw), rx = Math.cos(this.camYaw), rz = -Math.sin(this.camYaw);
      let mx = fx * -iy + rx * ix, mz = fz * -iy + rz * ix;
      const l = Math.hypot(mx, mz);
      mx /= l; mz /= l;
      const v = WALK_SPEED * mag * pl.speed * (this.level.world.speedAt?.(pl.x, pl.z) ?? 1);
      [pl.x, pl.z] = this.resolve(pl.x + mx * v * dt, pl.z + mz * v * dt, 0.45);
      pl.yaw = lerpAngle(pl.yaw, Math.atan2(mx, mz), 1 - Math.exp(-dt * 12));
      pl.moving = mag * Math.min(1, pl.speed * 1.5);
      this.followCamera(-iy / mag, mag, rdt);
    }
    pl.p.g.position.set(pl.x, H(pl.x, pl.z), pl.z);
    pl.p.g.rotation.y = pl.yaw;
    animatePerson(pl.p, pl.moving, dt, this.T);
    // Un paso cada medio ciclo de las piernas. Con la armadura (más lento) suenan pesados.
    const half = Math.floor(pl.p.phase / Math.PI);
    if (half !== this.stepHalf) {
      this.stepHalf = half;
      if (pl.moving > 0.1) this.music.paso(pl.speed < 0.8);
    }
  }

  /**
   * Al caminar, la cámara vuelve sola detrás de David y gira con él. No sigue si el jugador está
   * moviendo la cámara (ni un momento después) ni cuando camina hacia la cámara, para no dar vueltas.
   */
  private followCamera(forward: number, mag: number, rdt: number): void {
    if (this.camDragging || this.manualHold > 0 || forward < -0.35) return;
    const k = 1 - Math.exp(-rdt * 2.4 * mag);
    this.camYaw = lerpAngle(this.camYaw, this.pl.yaw + Math.PI, k);
    this.camPitch += (CAM_PITCH0 - this.camPitch) * (1 - Math.exp(-rdt * 1.2 * mag));
  }

  private snapCamera(): void {
    this.camYaw = this.pl.yaw + Math.PI - 0.35;
    this.camPitch = CAM_PITCH0;
    this.exploreShot();
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
  }

  private action(): void {
    if (this.mode !== 'play') return;
    if (this.dialog.open) return this.dialog.advance();
    const own = this.level.action?.();
    if (own) return own.run();
    if (this.near) this.level.interact(this.near.id);
  }

  // ---------- Interfaz y cámara ----------

  /**
   * Lo que el botón usaría ahora: el objetivo al alcance más cercano. Si la flecha guía señala a alguien que está
   * al alcance, gana ese aunque otro quede un poco más cerca (Eliab entre sus hermanos, por ejemplo).
   */
  private findNear(): Target | null {
    const g = this.level.guide?.() ?? null;
    let best: Target | null = null, bd = Infinity;
    for (const t of this.level.targets()) {
      let d = Math.hypot(t.x - this.pl.x, t.z - this.pl.z);
      if (d >= (t.r ?? 3.2)) continue;
      if (g && Math.abs(g.x - t.x) < 0.6 && Math.abs(g.z - t.z) < 0.6) d -= GUIDE_BONUS;
      if (d < bd) { bd = d; best = t; }
    }
    return best;
  }

  private updateUi(): void {
    if (this.mode !== 'play') { this.hud.action(null); this.hud.joystick(false); this.hud.hidePrompt(); this.hud.hideGuide(); return; }
    const open = this.dialog.open;
    const own = open ? null : this.level.action?.() ?? null;
    const found = !open && !own ? this.findNear() : null;
    this.near = found ? Object.assign(this.nearCopy, found) : null;
    this.hud.action(open ? 'Seguir' : own ? own.label : this.near ? this.near.verb : null);
    this.hud.joystick(!open && (this.level.canMove?.() ?? true));

    this.updateGuide(open);
    const n = this.near;
    if (!n) { this.hud.hidePrompt(); return; }
    const v = this.tmp.set(n.x, H(n.x, n.z) + (n.y ?? 2.85), n.z).project(this.camera);
    if (v.z > 1) { this.hud.hidePrompt(); return; }
    this.hud.prompt(((v.x + 1) / 2) * this.stage.clientWidth, ((1 - v.y) / 2) * this.stage.clientHeight, n.name, n.verb);
  }

  /** La flecha que señala el próximo objetivo: en el borde si está fuera de la pantalla. */
  private updateGuide(open: boolean): void {
    const g = open || this.near ? null : this.level.guide?.() ?? null;
    if (!g || Math.hypot(g.x - this.pl.x, g.z - this.pl.z) < 4.5) { this.hud.hideGuide(); return; }
    const v = this.tmp.set(g.x, H(g.x, g.z) + 1.6, g.z).project(this.camera);
    const w = this.stage.clientWidth, h = this.stage.clientHeight;
    const behind = v.z > 1;
    // Detrás de la cámara la proyección sale invertida.
    let dx = (behind ? -v.x : v.x) * w / 2, dy = -(behind ? -v.y : v.y) * h / 2;
    const top = 120, bottom = 170, side = 30;
    const sx = w / 2 + dx, sy = h / 2 + dy;
    if (!behind && sx > side && sx < w - side && sy > top && sy < h - bottom) {
      this.hud.guide(sx, sy - 34, null);
      return;
    }
    if (behind && Math.abs(dy) < 1) dy = 1;
    // Al borde: el punto del rectángulo seguro en la dirección del objetivo.
    const cy = (top + h - bottom) / 2, k = Math.min((w / 2 - side) / Math.max(Math.abs(dx), 1e-3), (Math.max(cy - top, 1)) / Math.max(Math.abs(dy), 1e-3));
    this.hud.guide(w / 2 + dx * k, cy + dy * k, Math.atan2(dy, dx));
  }

  private exploreShot(): void {
    const ty = H(this.pl.x, this.pl.z) + 1.6, p = this.camPitch, h = Math.cos(p) * CAM_DIST;
    this.camPos.set(this.pl.x + Math.sin(this.camYaw) * h, ty + Math.sin(p) * CAM_DIST + 0.4, this.pl.z + Math.cos(this.camYaw) * h);
    // Al bajar la cámara, la mirada sube: así se ven las laderas y los montes.
    this.look.set(this.pl.x, ty + Math.max(0, CAM_PITCH0 - p) * 3.5, this.pl.z);
  }

  /**
   * Si una loma o una orilla queda entre la cámara y David (al bajar a un arroyo, por ejemplo),
   * sube la cámara lo justo para seguir viéndolo.
   */
  private clearView(): void {
    const ax = this.pl.x, az = this.pl.z, ay = H(ax, az) + 1.3, c = this.camPos;
    let lift = 0;
    for (let i = 1; i <= 8; i++) {
      const t = i / 9, x = ax + (c.x - ax) * t, z = az + (c.z - az) * t, y = ay + (c.y - ay) * t;
      const need = H(x, z) + 0.6 - y;
      if (need > 0) lift = Math.max(lift, need / t);
    }
    c.y += Math.min(lift, 14);
    this.clearSolids();
  }

  /**
   * Si una carpa, una casa o una roca grande queda entre David y la cámara, acerca la cámara hasta delante del
   * obstáculo (sin bajarla), para que nunca quede adentro. Solo cuentan los obstáculos de 1 m de radio o más:
   * los troncos y las piedras chicas no tapan.
   */
  private clearSolids(): void {
    const px = this.pl.x, pz = this.pl.z, c = this.camPos, py = H(px, pz) + 1.3;
    const dx = c.x - px, dz = c.z - pz, len2 = dx * dx + dz * dz;
    if (len2 < 1e-4) return;
    let tmin = 1;
    for (const o of this.level.world.colliders) {
      if (o.r < 1) continue;
      const r = o.r + 0.35, ox = o.x - px, oz = o.z - pz;
      if (ox * ox + oz * oz < r * r) continue; // David está pegado o adentro: no cuenta.
      // Primer punto del segmento David→cámara que entra en el círculo del obstáculo.
      const b = (ox * dx + oz * dz) / len2, cc = (ox * ox + oz * oz - r * r) / len2, disc = b * b - cc;
      if (disc <= 0) continue;
      const t = b - Math.sqrt(disc);
      if (t <= 0 || t >= tmin) continue;
      // Si a esa distancia la cámara ya pasa por encima del obstáculo, no hace falta acercarla.
      const y = py + (c.y - py) * t, top = H(o.x, o.z) + Math.min(4.2, o.r * 1.1 + 0.4);
      if (y > top) continue;
      tmin = t;
    }
    if (tmin < 1) {
      const t = Math.max(tmin - 0.06, 0.3);
      c.x = px + dx * t;
      c.z = pz + dz * t;
      // Cuanto más se acerca, más sube: mira a David desde arriba, por encima de quien esté cerca.
      c.y += (1 - t) * 3.2;
    }
  }

  /** Oculta las copas que tapan a David (ver `canopyCull`). */
  private cullTrees(): void {
    const c = this.camera.position;
    canopyCull(c.x, c.y, c.z, this.pl.x, H(this.pl.x, this.pl.z) + 1.3, this.pl.z);
  }

  private updateCamera(rdt: number): void {
    if (this.mode === 'title') {
      // David de espaldas, mirando hacia el sol: el cielo arriba y el título abajo, con un vaivén muy lento.
      const d = this.level.world.sun.dir, sway = Math.sin(this.T * 0.05) * 0.22;
      let fx = d.x, fz = d.z;
      const l = Math.hypot(fx, fz) || 1;
      fx /= l; fz /= l;
      const c = Math.cos(sway), s = Math.sin(sway), rx = fx * c - fz * s, rz = fx * s + fz * c;
      const ty = H(this.pl.x, this.pl.z);
      this.pl.p.g.rotation.y = this.pl.yaw = Math.atan2(rx, rz);
      this.camPos.set(this.pl.x - rx * 9, ty + 2.1, this.pl.z - rz * 9);
      this.clearView();
      // La cámara va a la altura de la cabeza de David y mira un poco hacia abajo: así el horizonte y David quedan en el tercio de arriba, sobre el título.
      // En pantallas más bajas (360×640) el título empieza más arriba: la mirada baja un poco más.
      const low = Math.max(0, this.camera.aspect - 0.46) * 45;
      this.look.set(this.pl.x + rx * 40, ty - 11 - low, this.pl.z + rz * 40);
      this.camera.position.lerp(this.camPos, 1 - Math.exp(-rdt * 2));
      this.camera.lookAt(this.look);
      this.cullTrees();
      this.level.world.sun.place(this.pl.x, this.pl.z);
      return;
    }
    if (this.mode === 'end') {
      // Vuelta lenta alrededor de David.
      const a = this.T * 0.08 + 2.2, ty = H(this.pl.x, this.pl.z);
      this.camPos.set(this.pl.x + Math.sin(a) * 22, ty + 9, this.pl.z + Math.cos(a) * 22);
      this.camera.position.lerp(this.camPos, 1 - Math.exp(-rdt * 2));
      this.camera.lookAt(this.pl.x, ty + 2, this.pl.z);
      this.level.world.sun.place(this.pl.x, this.pl.z);
      return;
    }
    const shot = this.mode === 'play' ? this.level.camera?.() : null;
    let rate = 6;
    if (shot) {
      this.camPos.copy(shot.pos);
      this.look.copy(shot.look);
      rate = shot.rate ?? 3;
    } else {
      this.exploreShot();
      this.clearView();
    }
    const ground = H(this.camPos.x, this.camPos.z) + 1.4;
    if (this.camPos.y < ground) this.camPos.y = ground;
    this.camera.position.lerp(this.camPos, 1 - Math.exp(-rdt * rate));
    if (this.shakeT > 0) {
      this.shakeT -= rdt;
      this.camera.position.x += (Math.random() - 0.5) * this.shakeT * 0.5;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeT * 0.5;
    }
    this.camera.lookAt(this.look);
    this.cullTrees();
    this.level.world.sun.place(this.pl.x, this.pl.z);
    if ((this.lodT -= rdt) <= 0) { this.lodT = 0.25; shadowLod(this.pl.x, this.pl.z); }
  }

  // ---------- Pruebas ----------

  /** Atajos para pruebas automáticas (solo con ?debug en la URL). */
  /** Carga el nivel n y lo empieza sin la tarjeta (atajos de prueba). */
  private playNow(n: number): void {
    document.getElementById('title')!.hidden = true;
    document.getElementById('end')!.hidden = true;
    this.hud.cancelChapter();
    this.load(n);
    this.hud.closeCard();
    this.mode = 'play';
    this.input.active = true;
    this.hud.showQuest(true);
    this.music.setMood(LEVEL_MOOD[n] ?? 'campo');
    this.level.begin();
  }

  private autoHost(): AutoHost {
    const self = this; // eslint-disable-line @typescript-eslint/no-this-alias
    return {
      get mode() { return self.mode; },
      get levelNumber() { return self.levelNumber; },
      get level() { return self.level; },
      dialog: self.dialog,
      input: self.input,
      get player() { return self.pl; },
      get camYaw() { return self.camYaw; },
      get timeScale() { return self.timeScale; },
      get auto() { return self.auto; },
      set auto(v) { self.auto = v; },
      playNow: (n) => self.playNow(n),
      tick: (dt, rdt) => self.tick(dt, rdt),
      press: () => self.action(),
      near: () => self.near,
      busy: () => self.hud.fading,
    };
  }

  debugApi() {
    const self = this; // eslint-disable-line @typescript-eslint/no-this-alias
    return {
      get mode() { return self.mode; },
      get level() { return self.levelNumber; },
      get dialogOpen() { return self.dialog.open; },
      get player() { return { x: self.pl.x, z: self.pl.z }; },
      get targets() { return self.level.targets().map((t) => ({ id: t.id, x: t.x, z: t.z })); },
      get actionLabel() { return self.level.action?.()?.label ?? null; },
      get info() { return self.level.debug?.() ?? {}; },
      action: () => self.action(),
      interact: (id: string) => self.level.interact(id),
      teleport: (x: number, z: number) => { self.pl.x = x; self.pl.z = z; },
      /** Carga el nivel n y lo empieza sin la tarjeta. */
      play: (n: number) => self.playNow(n),
      /** Juega solo el nivel n y devuelve cuánto duró cada etapa (ver src/game/autoplay.ts). */
      autoplay: async (n: number, o?: AutoOptions) => {
        const r = await runAutoplay(self.autoHost(), n, o);
        console.table(r.tramos);
        return r;
      },
      /** Juega solo el episodio entero, con las pantallas entre niveles. */
      autoplayAll: async (o?: AutoOptions) => {
        const rs = await runAutoplayAll(self.autoHost(), NIVELES.length, o);
        console.table(rs.map((r) => ({ nivel: r.nivel, ok: r.ok, motivo: r.motivo, total: r.total, trabas: r.trabas })));
        return rs;
      },
      skipDialog: () => { for (let i = 0; i < 40 && self.dialog.open; i++) self.dialog.advance(), self.dialog.advance(); },
      level$: () => self.level,
      /** Prende el audio y toca un efecto, para probarlo: `sfx('rugido')`. */
      sfx: (n: 'paso' | 'cayado' | 'rugido' | 'balido' | 'lanzar' | 'piedra' | 'caida' | 'grito') => { self.music.start(); if (n === 'piedra') self.music.piedra(true); else self.music[n](); return self.music.state; },
      /** La escena, para inspeccionarla desde la consola. */
      scene: () => self.scene,
      /** Gira la cámara de exploración (para capturas desde un lado elegido). */
      cam: (yaw: number, pitch?: number) => { self.camYaw = yaw; if (pitch !== undefined) self.camPitch = pitch; },
      get music() { return self.music.state; },
      /** Avanza el juego s segundos en pasos de 1/30 (sirve con la pestaña oculta). */
      step: (s: number) => { for (let i = 0; i < s * 30; i++) self.tick((1 / 30) * self.timeScale, 1 / 30); },
    };
  }
}

import type { Point } from '../world/ground';
import type { Level, Target } from '../levels/types';
import type { Dialog } from './dialog';
import type { Input } from './input';

/**
 * Recorrido automático de prueba (solo con `?debug`): juega un nivel solo, como lo haría una persona,
 * y mide cuánto dura cada etapa. Sirve de prueba de humo después de cada cambio.
 *
 * Camina hacia la flecha guía (`guide()`) con el joystick, habla con quien la flecha señala, toca el botón
 * cuando el nivel tiene una acción y lee cada línea de diálogo el tiempo que tardaría alguien en leerla.
 * Lo que no sale de la flecha (apuntar, el momento del golpe) lo indica cada nivel con `bot()`.
 */

/** Lo que el recorrido necesita del juego (se lo presta `Game.debugApi`). */
export interface AutoHost {
  readonly mode: string;
  readonly levelNumber: number;
  readonly level: Level;
  readonly dialog: Dialog;
  readonly input: Input;
  readonly player: { x: number; z: number; moving: number };
  readonly camYaw: number;
  readonly timeScale: number;
  /** Mientras es true, el ciclo normal no avanza el juego: lo avanza el recorrido. */
  auto: boolean;
  /** Carga el nivel n y lo empieza sin tarjeta. */
  playNow(n: number): void;
  tick(dt: number, rdt: number): void;
  /** Lo mismo que tocar el botón de acción. */
  press(): void;
  /** El objetivo que el botón usaría ahora (el más cercano al alcance). */
  near(): Target | null;
  /** Hay una transición de la interfaz en curso (fundido): va en tiempo real y hay que esperarla. */
  busy(): boolean;
}

export interface Tramo {
  etapa: string;
  /** Segundos de juego en la etapa. */
  s: number;
  /** De esos, con un diálogo abierto. */
  dialogo: number;
  /** Sin diálogo y con David quieto (escenas, esperas). */
  quieto: number;
  /** David caminando. */
  camina: number;
}

export interface AutoReport {
  nivel: number;
  ok: boolean;
  motivo: string;
  total: number;
  tramos: Tramo[];
  /** Veces que David se trabó contra algo y tuvo que rodearlo. */
  trabas: number;
  /** Dónde se trabó (las primeras). */
  trabasEn: string[];
  avisos: string[];
}

export interface AutoOptions {
  /** Esperar en cada línea lo que tarda una persona en leerla (true) o pasar los diálogos enseguida. */
  leer?: boolean;
  /** Segundos de juego antes de rendirse. */
  limite?: number;
  /** No cargar el nivel: seguir con el que ya está en juego (para encadenar niveles). */
  continuar?: boolean;
  /** Detenerse al llegar a esta etapa (para probar una escena en particular). */
  hasta?: string;
}

const F = 1 / 30;
/** Más que esto en una misma etapa se toma como atascado. */
const STUCK_STAGE = 150;
const ZERO = { x: 0, y: 0 };

/** Lectura cómoda: la máquina de escribir (70 letras por segundo) o unas 3,5 palabras por segundo, lo que sea más. */
export function readTime(text: string): number {
  const words = text.split(/\s+/).length;
  return Math.max(text.length / 70 + 0.5, words * 0.28 + 0.6);
}

function stageOf(level: Level): string {
  const s = level.debug?.().stage;
  return typeof s === 'string' ? s : '';
}

const round = (v: number) => Math.round(v * 10) / 10;

export async function runAutoplay(h: AutoHost, n: number, o: AutoOptions = {}): Promise<AutoReport> {
  const leer = o.leer ?? true, limite = o.limite ?? 900;
  if (!o.continuar) h.playNow(n);
  const rep: AutoReport = { nivel: n, ok: false, motivo: 'límite de tiempo', total: 0, tramos: [], trabas: 0, trabasEn: [], avisos: [] };
  const warned = new Set<string>();
  const warn = (msg: string) => { if (!warned.has(msg)) { warned.add(msg); rep.avisos.push(msg); } };

  let cur: Tramo = { etapa: stageOf(h.level), s: 0, dialogo: 0, quieto: 0, camina: 0 };
  rep.tramos.push(cur);
  let T = 0;
  // Lectura de la línea actual.
  let line: unknown = null, lineWait = 0;
  // Para no tocar el botón en cada cuadro.
  let pressCool = 0;
  // Trabas: si empuja el joystick y David casi no se mueve en un rato, rodea lo que tenga adelante.
  let stuckT = 0, detour = 0, detourSign = 1;
  const anchor: Point = { x: NaN, z: NaN };
  const dir = { x: 0, y: 0 };

  h.auto = true;
  try {
    outer: while (T < limite) {
      for (let f = 0; f < 30; f++) {
        if (h.mode !== 'play' || h.levelNumber !== n) { rep.ok = true; rep.motivo = 'completo'; break outer; }
        // Un fundido dura lo mismo para cualquiera: se espera sin contarlo.
        if (h.busy()) { await new Promise((r) => setTimeout(r, 50)); continue; }
        const dl = h.dialog, lv = h.level, p = h.player;
        pressCool -= F;
        if (dl.open) {
          h.input.bot = ZERO;
          cur.dialogo += F;
          if (dl.current !== line) { line = dl.current; lineWait = leer && dl.current ? readTime(dl.current.text) : 0; }
          if ((lineWait -= F) <= 0) {
            const l0 = dl.current;
            dl.advance();
            if (dl.open && dl.current === l0) dl.advance();
            line = null;
          }
        } else {
          const hint = lv.bot?.() ?? null;
          const own = lv.action?.() ?? null;
          if (own && (hint?.act ?? true) && pressCool <= 0) {
            hint?.prep?.();
            h.press();
            pressCool = 0.25;
          }
          const goal = hint && hint.go !== undefined ? hint.go : lv.guide?.() ?? null;
          h.input.bot = ZERO;
          if (goal && !dl.open) {
            // ¿La flecha señala a alguien con quien hablar o algo que recoger?
            let match: Target | null = null;
            for (const t of lv.targets()) if (Math.hypot(t.x - goal.x, t.z - goal.z) < 0.6) { match = t; break; }
            const dx = goal.x - p.x, dz = goal.z - p.z, d = Math.hypot(dx, dz);
            const arrive = match ? (match.r ?? 3.2) * 0.75 : 0.6;
            if (match && d < arrive) {
              if (!own && pressCool <= 0) {
                const near = h.near();
                if (near && near.id === match.id) h.press();
                else {
                  warn(`El botón apunta a «${near?.name ?? 'nada'}» y la flecha a «${match.name}» (${cur.etapa})`);
                  lv.interact(match.id);
                }
                pressCool = 0.5;
              }
            } else if (d > arrive) {
              const canMove = lv.canMove?.() ?? true;
              if (!canMove || Number.isNaN(anchor.x) || Math.hypot(p.x - anchor.x, p.z - anchor.z) > 0.8) {
                anchor.x = p.x; anchor.z = p.z; stuckT = 0;
              } else if ((stuckT += F) > 1.2 && detour <= 0) {
                detour = 1; detourSign = -detourSign; stuckT = 0; rep.trabas++;
                if (rep.trabasEn.length < 12) rep.trabasEn.push(`${cur.etapa} (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`);
              }
              let ang = Math.atan2(dx, dz);
              if (detour > 0) { ang += detourSign * 1.2; detour -= F; }
              // Del mundo al joystick, que es relativo a la cámara.
              const mx = Math.sin(ang), mz = Math.cos(ang), cy = h.camYaw;
              const fx = -Math.sin(cy), fz = -Math.cos(cy), rx = Math.cos(cy), rz = -Math.sin(cy);
              dir.x = mx * rx + mz * rz;
              dir.y = -(mx * fx + mz * fz);
              h.input.bot = dir;
            }
          }
          if (p.moving > 0.05) cur.camina += F; else cur.quieto += F;
        }
        h.tick(F * h.timeScale, F);
        T += F;
        cur.s += F;
        const e = stageOf(h.level);
        if (e !== cur.etapa && h.levelNumber === n) {
          cur = { etapa: e, s: 0, dialogo: 0, quieto: 0, camina: 0 };
          rep.tramos.push(cur);
          if (o.hasta && e === o.hasta) { rep.ok = true; rep.motivo = `llegó a «${e}»`; break outer; }
        }
        if (cur.s > STUCK_STAGE) { rep.motivo = `atascado en «${cur.etapa}»`; break outer; }
      }
      // Deja respirar al navegador (y a los temporizadores de la interfaz).
      await new Promise((r) => setTimeout(r, 0));
    }
  } finally {
    h.input.bot = null;
    h.auto = false;
  }
  rep.total = round(T);
  for (const t of rep.tramos) { t.s = round(t.s); t.dialogo = round(t.dialogo); t.quieto = round(t.quieto); t.camina = round(t.camina); }
  return rep;
}

/** Juega el episodio entero de corrido, pasando por las pantallas entre niveles. */
export async function runAutoplayAll(h: AutoHost, total: number, o: AutoOptions = {}): Promise<AutoReport[]> {
  const out: AutoReport[] = [];
  for (let n = 1; n <= total; n++) {
    if (n > 1) {
      // Espera la pantalla que une los niveles (va en tiempo real) y que arranque el siguiente.
      const t0 = performance.now();
      while (!(h.mode === 'play' && h.levelNumber === n)) {
        if (performance.now() - t0 > 15000) { out.push({ nivel: n, ok: false, motivo: 'no arrancó después de la pantalla entre niveles', total: 0, tramos: [], trabas: 0, trabasEn: [], avisos: [] }); return out; }
        await new Promise((r) => setTimeout(r, 100));
      }
    }
    const r = await runAutoplay(h, n, { ...o, continuar: n > 1 });
    out.push(r);
    if (!r.ok) break;
  }
  return out;
}

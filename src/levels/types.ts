import type * as THREE from 'three';
import type { World, Collider, Point } from '../world/ground';
import type { Look, Person } from '../actors/person';
import type { Hud } from '../game/hud';
import type { Dialog } from '../game/dialog';
import type { Mood, Music } from '../game/music';

/** Efectos de sonido que pueden pedir los niveles. */
export type Sounds = Pick<Music, 'paso' | 'cayado' | 'rugido' | 'balido' | 'honda' | 'lanzar' | 'piedra' | 'caida'>;

/** Algo con lo que el jugador puede interactuar si está cerca (hablar, recoger, etc.). */
export interface Target {
  id: string;
  name: string;
  verb: string;
  x: number;
  z: number;
  /** Altura de la etiqueta sobre el suelo. */
  y?: number;
  /** Distancia para alcanzarlo. */
  r?: number;
}

/** Toma de cámara fija o guiada por el nivel (escenas, apuntar con la honda). */
export interface CamShot {
  pos: THREE.Vector3;
  look: THREE.Vector3;
  /** Qué tan rápido se acerca a la toma (más alto = más rápido). */
  rate?: number;
}

export interface PlayerApi {
  x: number;
  z: number;
  yaw: number;
  readonly person: Person;
  /** Multiplicador de velocidad (la armadura o la carga frenan). */
  speed: number;
  /** Último valor de avance (0 quieto, 1 corriendo). */
  readonly moving: number;
  setLook(look: Look): void;
  teleport(x: number, z: number, yaw?: number): void;
}

/**
 * Pista para el recorrido automático de prueba (`__game.autoplay`, solo con `?debug`):
 * adónde caminar y cuándo tocar el botón cuando lo genérico (seguir la flecha guía) no alcanza.
 */
export interface BotHint {
  /** Punto al que caminar. Si falta, se usa `guide()`. */
  go?: Point | null;
  /** true: tocar el botón de acción ahora. false: no tocarlo aunque haya acción. Si falta, se toca cuando hay acción. */
  act?: boolean;
  /** Algo que preparar antes de tocar (por ejemplo, apuntar la honda). */
  prep?: () => void;
}

/** Lo que el juego le presta a cada nivel. */
export interface LevelCtx {
  readonly hud: Hud;
  readonly dialog: Dialog;
  readonly player: PlayerApi;
  readonly camera: THREE.PerspectiveCamera;
  readonly lowEnd: boolean;
  /** Tiempo de juego acumulado. */
  readonly T: number;
  quest(text: string, progress?: [number, number] | null): void;
  /** Termina el nivel y pasa al siguiente. */
  complete(): void;
  /** Cámara lenta durante unos segundos. */
  slow(secs: number): void;
  shake(secs: number): void;
  /** Funde a negro, ejecuta `mid` y vuelve. */
  fade(mid: () => void): void;
  /** Vuelve la cámara detrás del jugador (después de un teletransporte). */
  snapCamera(): void;
  /** Cambia el clima de la música (calma, camino, tensión). */
  mood(m: Mood): void;
  /** Grito de guerra de un ejército, de lejos. */
  grito(): void;
  /** Efectos de sonido. */
  readonly sound: Sounds;
}

export interface Level {
  world: World;
  start: { x: number; z: number; yaw: number };
  look: Look;
  /** Se llama cuando el jugador cierra la tarjeta del nivel. */
  begin(): void;
  update(dt: number, rdt: number): void;
  targets(): Target[];
  interact(id: string): void;
  /** Obstáculos que se mueven (animales, personajes). */
  colliders?(): Collider[];
  camera?(): CamShot | null;
  /** Hacia dónde ir ahora (una flecha lo señala si queda fuera de la pantalla). */
  guide?(): Point | null;
  /** Acción del botón cuando no hay nada cerca (golpear, lanzar...). */
  action?(): { label: string; run(): void } | null;
  /** Si es false, el joystick no mueve a David. */
  canMove?(): boolean;
  /** Si `start` devuelve true, el arrastre es del nivel (apuntar) y no mueve la cámara. */
  drag?: { start(): boolean; move(dx: number, dy: number): void; end(cancelled: boolean): void };
  debug?(): Record<string, unknown>;
  /** Pista para el recorrido automático de prueba (ver `BotHint`). */
  bot?(): BotHint | null;
}

export interface LevelDef {
  n: number;
  titulo: string;
  ref: string;
  resumen: string;
  /** Texto que une este nivel con el anterior (se muestra al pasar de uno a otro). */
  entrada?: { texto: string; ref?: string };
  create(ctx: LevelCtx): Level;
}

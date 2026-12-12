import type { LevelDef } from './types';
import type { Mood } from '../game/music';
import { nivel1 } from './nivel1';
import { nivel2 } from './nivel2';
import { nivel3 } from './nivel3';
import { nivel4 } from './nivel4';
import { EPISODIO1 } from '../content/episodio1';

/** Pantalla final de un episodio: una línea por nivel y una cita. */
export interface Final {
  recorrido: { texto: string; ref: string }[];
  cita: string;
  nota: string;
}

/** Un episodio: una historia de la Biblia contada en varios niveles. */
export interface Episodio {
  /** Identificador estable: se usa en el guardado. No cambiarlo. */
  id: string;
  titulo: string;
  ref: string;
  /** Texto corto de la pantalla de título. */
  descripcion: string;
  /** Clima de la música al empezar cada nivel (uno por nivel). */
  climas: Mood[];
  niveles: LevelDef[];
  final: Final;
}

/** Los episodios, en el orden en que se muestran en el título. */
export const EPISODIOS: Episodio[] = [
  { ...EPISODIO1, niveles: [nivel1, nivel2, nivel3, nivel4] },
];

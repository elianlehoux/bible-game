import type { Look } from '../actors/person';
import { DAVID, ISAI, PASTOR } from './comun';
import { ELENCO, GOLIAT, ABNER } from './nivel4';

/** Aspecto de cada personaje que habla, para dibujar su retrato en el diálogo (el narrador lleva un rollo). */
export const RETRATO_LOOK: Record<string, Look> = {
  David: DAVID, Isaí: ISAI, Pastor: PASTOR, Goliat: GOLIAT, Abner: ABNER,
  ...Object.fromEntries(ELENCO.map((c) => [c.name, c.look])),
};

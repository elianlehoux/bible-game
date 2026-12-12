// Progreso guardado en el navegador, por episodio.
// Antes de haber episodios se guardaba en `honda.nivel`. Ese valor pasa al episodio «honda» la primera vez y
// la clave vieja se deja como está, por si alguien vuelve a una versión anterior.

import type { Episodio } from '../levels';
import { clamp } from '../util/math';

const OLD_KEY = 'honda.nivel';
const EP_KEY = 'honda.episodio';
const key = (ep: Episodio) => `honda.${ep.id}.nivel`;

function raw(ep: Episodio): number {
  try {
    let v = localStorage.getItem(key(ep));
    if (v === null && ep.id === 'honda') {
      v = localStorage.getItem(OLD_KEY);
      if (v !== null) localStorage.setItem(key(ep), v);
    }
    return Number(v) || 1;
  } catch { return 1; }
}

/** Nivel más alto desbloqueado del episodio. */
export function savedLevel(ep: Episodio): number {
  return clamp(raw(ep), 1, ep.niveles.length);
}
/** El episodio ya se terminó al menos una vez. */
export function episodeDone(ep: Episodio): boolean {
  return raw(ep) > ep.niveles.length;
}
export function saveLevel(ep: Episodio, n: number): void {
  try { if (n > raw(ep)) localStorage.setItem(key(ep), String(n)); } catch { /* sin almacenamiento */ }
}
/** El último episodio elegido en el título. */
export function savedEpisode(list: Episodio[]): Episodio {
  try { return list.find((e) => e.id === localStorage.getItem(EP_KEY)) ?? list[0]; } catch { return list[0]; }
}
export function saveEpisode(ep: Episodio): void {
  try { localStorage.setItem(EP_KEY, ep.id); } catch { /* sin almacenamiento */ }
}

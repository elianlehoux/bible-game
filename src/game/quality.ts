/** Calidad gráfica elegida en la pantalla de título. */
export type Calidad = 'auto' | 'alta' | 'ahorro';

const KEY = 'honda.calidad';
const ORDEN: Calidad[] = ['auto', 'alta', 'ahorro'];
export const NOMBRE: Record<Calidad, string> = { auto: 'Automática', alta: 'Alta', ahorro: 'Ahorro' };

export function loadCalidad(): Calidad {
  try {
    const v = localStorage.getItem(KEY) as Calidad | null;
    return v && ORDEN.includes(v) ? v : 'auto';
  } catch { return 'auto'; }
}

export function saveCalidad(c: Calidad): void {
  try { localStorage.setItem(KEY, c); } catch { /* sin almacenamiento */ }
}

export function nextCalidad(c: Calidad): Calidad {
  return ORDEN[(ORDEN.indexOf(c) + 1) % ORDEN.length];
}

/** Teléfono chico o de pocos núcleos: se arranca con menos detalle. */
export function looksLowEnd(): boolean {
  return Math.min(screen.width, screen.height) < 500 || (navigator.hardwareConcurrency ?? 8) <= 4;
}

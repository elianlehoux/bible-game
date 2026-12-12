import type { Look } from '../actors/person';

// Retratos del diálogo dibujados en SVG a partir del mismo `Look` que usan los personajes en 3D:
// la túnica, la piel, el pelo, la barba y lo que llevan en la cabeza. Sin imágenes externas.

const BRONZE = '#b6853f';

/** Cara y hombros del personaje, en un círculo de 52 × 52. */
export function portraitSvg(o: Look): string {
  const skin = o.skin ?? '#c68b61', hair = o.hair ?? '#3a2a20', tunic = o.tunic;
  const parts: string[] = [];
  // Hombros y cuello.
  parts.push(`<path d="M6 52 Q8 38 26 37 Q44 38 46 52Z" fill="${tunic}"/>`, `<rect x="22" y="31" width="8" height="8" fill="${skin}"/>`);
  if (o.cape) parts.push(`<path d="M6 52 Q7 41 14 39 L12 52Z M46 52 Q45 41 38 39 L40 52Z" fill="${o.cape}"/>`);
  if (o.armor) parts.push(`<path d="M12 52 Q13 41 26 40 Q39 41 40 52Z" fill="${BRONZE}"/>`);
  // Cabeza.
  parts.push(`<ellipse cx="26" cy="23" rx="10.5" ry="12" fill="${skin}"/>`);
  if (!o.helmet && !o.feathers) parts.push(`<path d="M15 22 Q15 9 26 9 Q37 9 37 22 Q35 15 26 15 Q17 15 15 22Z" fill="${hair}"/>`);
  if (o.beard) {
    parts.push(`<path d="M16 25 Q16 38 26 39 Q36 38 36 25 Q33 31 26 31 Q19 31 16 25Z" fill="${hair}"/>`);
    parts.push(`<path d="M21 29 Q26 27 31 29 Q26 31 21 29Z" fill="${hair}"/>`);
  }
  // Ojos y cejas.
  parts.push(`<rect x="20" y="21" width="3" height="3.4" rx="1" fill="#1a1410"/><rect x="29" y="21" width="3" height="3.4" rx="1" fill="#1a1410"/>`);
  parts.push(`<path d="M19 18.5 L24 18 M28 18 L33 18.5" stroke="${o.helmet || o.feathers ? '#3a2a20' : hair}" stroke-width="1.6" stroke-linecap="round"/>`);
  // Lo que lleva en la cabeza.
  if (o.helmet) {
    const c = o.helmet === 'bronze' ? BRONZE : o.helmet;
    parts.push(`<path d="M14 20 Q14 7 26 7 Q38 7 38 20 L35 17 Q26 13 17 17Z" fill="${c}"/>`);
    if (o.crest) parts.push(`<path d="M24 7 Q26 0 28 7Z" fill="${o.crest}"/><rect x="24.5" y="1" width="3" height="7" fill="${o.crest}"/>`);
  }
  if (o.feathers) {
    let f = '';
    for (let i = 0; i < 7; i++) { const x = 15 + i * 3.7; f += `<path d="M${x} 15 L${x + 1.4} 3 L${x + 2.8} 15Z" fill="#efe3c4"/>`; }
    parts.push(f, `<rect x="14" y="14" width="24" height="4" fill="#9c2f22"/>`);
  }
  if (o.crown) parts.push(`<path d="M15 14 L15 7 L19 11 L22.5 6 L26 11 L29.5 6 L33 11 L37 7 L37 14Z" fill="#e2b445"/>`);
  return `<svg viewBox="0 0 52 52" width="100%" height="100%" aria-hidden="true">${parts.join('')}</svg>`;
}

/** El narrador: un rollo abierto. */
export function scrollSvg(): string {
  return `<svg viewBox="0 0 52 52" width="100%" height="100%" aria-hidden="true">
<rect x="13" y="13" width="26" height="26" fill="#e9dcb8"/>
<rect x="9" y="10" width="6" height="32" rx="3" fill="#b89a62"/><rect x="37" y="10" width="6" height="32" rx="3" fill="#b89a62"/>
<path d="M17 19 H35 M17 24 H35 M17 29 H33 M17 34 H30" stroke="#7a6a4a" stroke-width="1.4"/></svg>`;
}

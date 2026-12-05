import { L, NARRADOR as N, type Line } from './comun';

// Nivel 3: el camino de Belén al valle de Ela (1 Samuel 17:20). Mientras David camina, el narrador
// cuenta lo que estaba pasando en el valle (1 S 17:1–11, 16). Al llegar a la loma se oye el grito de
// guerra: el ejército sale a formar.

/** Une la salida de Belén con el camino. */
export const ENTRADA = {
  texto: 'David se levantó de madrugada, dejó las ovejas al cuidado de un guarda, tomó la carga y se fue, como Isaí le había mandado.',
  ref: '1 Samuel 17:20',
};

export const MISIONES = {
  camino: 'Lleva la carga a tus hermanos, al campamento de Israel',
  corre: 'El ejército sale a formar: baja al campamento',
};

export const ZONAS = {
  camino: { nombre: 'Camino a Ela', sub: 'Bajando de los montes de Judá' },
  loma: { nombre: 'Valle de Ela', sub: 'Con el valle en medio' },
};

export interface Tramo { z: number; lineas: { text: string; ref?: string }[] }

/**
 * Lo que cuenta el narrador a medida que David avanza (z decrece hacia el valle). Está pensado para
 * que entre en la caminata; lo último se oye en la loma, mirando el valle.
 */
export const RELATO: Tramo[] = [
  { z: -6, lineas: [{ text: 'Los filisteos habían juntado sus ejércitos para la guerra y acamparon entre Soco y Azeca.', ref: '1 S 17:1' }] },
  { z: -45, lineas: [{ text: 'Saúl e Israel acamparon en el valle de Ela: cada ejército sobre un monte, con el valle en medio.', ref: '1 S 17:2–3' }] },
  { z: -92, lineas: [{ text: 'Del campamento filisteo salía un paladín, Goliat de Gat, de seis codos y un palmo, armado de bronce.', ref: '1 S 17:4–7' }] },
  { z: -138, lineas: [{ text: 'Desafiaba a Israel a mandarle un hombre para pelear con él, y Saúl y todo Israel tenían mucho miedo.', ref: '1 S 17:8–11' }] },
  { z: -186, lineas: [{ text: 'Durante cuarenta días, por la mañana y por la tarde, el filisteo salía a desafiarlos.', ref: '1 S 17:16' }] },
];

export const DIALOGOS = {
  grito: [
    L(N, 'Desde la loma, David oye el grito de guerra: el ejército de Israel sale a formar para la batalla.', '1 S 17:20'),
    L(N, 'Israel y los filisteos se ponen en orden de batalla, un ejército frente al otro.', '1 S 17:21'),
  ],
} satisfies Record<string, Line[]>;

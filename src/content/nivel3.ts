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

/** Lo que cuenta el narrador a medida que David avanza (z decrece hacia el valle). */
export const RELATO: Tramo[] = [
  { z: 0, lineas: [{ text: 'Belén queda atrás. El camino baja de los montes de Judá hacia el valle de Ela.' }] },
  { z: -22, lineas: [{ text: 'Los filisteos habían juntado sus ejércitos para la guerra y acamparon entre Soco y Azeca.', ref: '1 S 17:1' }] },
  {
    z: -58, lineas: [
      { text: 'Saúl y los hombres de Israel acamparon en el valle de Ela y se pusieron en orden de batalla.', ref: '1 S 17:2' },
      { text: 'Los filisteos estaban sobre un monte y los israelitas sobre otro, con el valle en medio.', ref: '1 S 17:3' },
    ],
  },
  {
    z: -98, lineas: [
      { text: 'Del campamento filisteo salía un paladín llamado Goliat, de Gat. Medía seis codos y un palmo.', ref: '1 S 17:4' },
      { text: 'Llevaba casco y cota de malla de bronce, y la punta de su lanza pesaba seiscientos siclos de hierro.', ref: '1 S 17:5–7' },
    ],
  },
  {
    z: -136, lineas: [
      { text: 'Se paraba y gritaba a los escuadrones de Israel: «Escojan a uno de ustedes que venga a pelear conmigo».', ref: '1 S 17:8' },
      { text: 'Al oírlo, Saúl y todo Israel se turbaron y tuvieron mucho miedo.', ref: '1 S 17:11' },
    ],
  },
  { z: -164, lineas: [{ text: 'Durante cuarenta días, por la mañana y por la tarde, el filisteo salía a desafiarlos.', ref: '1 S 17:16' }] },
];

export const DIALOGOS = {
  grito: [
    L(N, 'Desde la loma, David oye el grito de guerra: el ejército de Israel sale a formar para la batalla.', '1 S 17:20'),
    L(N, 'Israel y los filisteos se ponen en orden de batalla, un ejército frente al otro.', '1 S 17:21'),
  ],
} satisfies Record<string, Line[]>;

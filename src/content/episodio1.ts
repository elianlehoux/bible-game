// Datos del episodio 1, «La honda de David» (1 Samuel 17): textos del título y de la pantalla final.
// Los niveles están en `src/levels/` y se juntan con estos datos en `src/levels/index.ts`.

import type { Mood } from '../game/music';

/** Texto de la pantalla final: un repaso del episodio, en orden, y la cita. */
const FINAL = {
  recorrido: [
    { texto: 'David cuidaba las ovejas de su padre y las libró del león.', ref: '1 S 17:34–35' },
    { texto: 'Isaí lo mandó con provisiones para sus hermanos.', ref: '1 S 17:17–18' },
    { texto: 'De madrugada fue al valle de Ela, donde el filisteo desafiaba a Israel.', ref: '1 S 17:20–23' },
    { texto: 'Con una honda y una piedra venció al gigante.', ref: '1 S 17:49–50' },
  ],
  cita: 'La batalla es del Señor, y él no salva con espada ni con lanza.',
  nota: '1 Samuel 17:47 (adaptado). Lee la historia completa en 1 Samuel 17.',
};

export const EPISODIO1 = {
  id: 'honda',
  titulo: 'La honda de David',
  ref: '1 Samuel 17',
  descripcion: 'Cuida el rebaño de tu padre, lleva la comida a tus hermanos por los montes de Judá y enfrenta al gigante en el valle de Ela. Cuatro niveles.',
  /** Clima de la música al empezar cada nivel. */
  climas: ['campo', 'campo', 'camino', 'camino'] as Mood[],
  final: FINAL,
};

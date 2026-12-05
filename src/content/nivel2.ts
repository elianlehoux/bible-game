import { L, NARRADOR as N, type Line } from './comun';

// Nivel 2: el encargo de Isaí (1 Samuel 17:12–20).

/** Une el final del nivel 1 (la noche en el redil) con la mañana siguiente. */
export const ENTRADA = {
  texto: 'Los tres hijos mayores de Isaí habían seguido a Saúl a la guerra. David iba y venía para apacentar las ovejas de su padre en Belén.',
  ref: '1 Samuel 17:13–15',
};

export const MISIONES = {
  isai: 'Tu padre Isaí te llama: ve a la casa',
  carga: 'Toma la carga que te da tu padre',
  pastor: 'Deja las ovejas al cuidado del guarda, en el redil',
  partir: 'Toma el camino del oeste hacia el valle de Ela',
};

export const ITEMS = [
  { id: 'grano', nombre: 'Grano tostado', aviso: 'Un efa de grano tostado' },
  { id: 'panes', nombre: 'Diez panes', aviso: 'Diez panes para tus hermanos' },
  { id: 'quesos', nombre: 'Diez quesos', aviso: 'Diez quesos para el jefe de mil' },
] as const;

export const DIALOGOS = {
  intro: [
    L(N, 'Es temprano. David está con el rebaño, junto al redil.'),
    L(N, 'Desde la casa, su padre Isaí lo llama.'),
  ],
  isai: [
    L(N, 'Los tres hijos mayores de Isaí, Eliab, Abinadab y Sama, se fueron a la guerra con Saúl.', '1 S 17:13'),
    L('Isaí', 'David, toma para tus hermanos este efa de grano tostado y estos diez panes, y llévalos pronto al campamento.', '1 S 17:17'),
    L('Isaí', 'Y estos diez quesos llévalos al jefe de mil. Mira cómo están tus hermanos y tráeme una señal de ellos.', '1 S 17:18'),
    L('Isaí', 'Están con Saúl y con todo Israel en el valle de Ela, peleando contra los filisteos.', '1 S 17:19'),
    L('Isaí', 'Aquí está la carga. Deja las ovejas con alguien que las cuide.'),
  ],
  isaiDespues: [L('Isaí', 'Llévalo pronto al campamento, hijo.', '1 S 17:17')],
  pastor: [
    L('David', 'Mi padre me manda al campamento. ¿Puedes cuidar las ovejas?'),
    L('Pastor', 'Ve tranquilo, David. Yo cuido el rebaño.'),
    L(N, 'David deja las ovejas al cuidado de un guarda.', '1 S 17:20'),
  ],
  pastorDespues: [L('Pastor', 'Las ovejas están bien. Ve con cuidado por el camino.')],
} satisfies Record<string, Line[]>;

export const AVISOS = {
  falta: (que: string) => `Todavía falta: ${que}`,
  pastor: 'dejar las ovejas con el guarda',
  carga: 'tomar la carga en el patio',
  isai: 'ir a ver a tu padre',
};

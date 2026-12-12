# Rendimiento

Mediciones con `?debug&perf` en 375×812, proporción de píxeles 1,6. El medidor (`src/util/perf.ts`) muestra fps,
ms por cuadro, draw calls, triángulos, geometrías y texturas.

Los fps solo valen en un teléfono real o con la ventana del navegador visible: en una pestaña oculta el navegador
frena los cuadros. Los números de escena (draws, triángulos, memoria) no dependen de eso.

## Línea base (2026-12-11, antes del bloque B)

Cada vista se alcanzó con `__game.autoplay(n, { leer: false, hasta })`, jugando los niveles en orden sin recargar.

| Vista | Draw calls | Triángulos | Geometrías | Texturas |
|---|---|---|---|---|
| Nivel 1, pelea con el león | 202 | 53,3k | 86 | 7 |
| Nivel 2, el pastor | 252 | 58,6k | 111 | 9 |
| Nivel 3, mirador | 156 | 65,1k | 74 | 11 |
| Nivel 4, el gigante a la vista | 261 | 55,7k | 60 | 14 |
| Nivel 4, apuntando con la honda | 491 | 61,8k | 75 | 17 |

Bundle: 668,6 kB (178,3 kB con gzip).

### Lo que salta a la vista

- **Apuntar con la honda duplica los draw calls** (261 → 491). Hay que ver qué se suma: los puntos de la trayectoria,
  las sombras o el cambio de cámara. Es el momento que más tiene que andar fluido.
- **Las texturas solo crecen** al pasar de un nivel a otro (7 → 17), mientras que las geometrías suben y bajan.
  Parece que al descargar un nivel no se liberan sus texturas (tarea B6).
- Los draw calls rondan 150–260. Para un teléfono de gama media conviene bajar de 150: hay que juntar las piezas de
  cada personaje y los objetos repetidos (B3).

## Después de B3 y B6 (2026-12-12)

| Vista | Draw calls (antes → después) | Geometrías | Texturas |
|---|---|---|---|
| Nivel 1, pelea | 202 → 180 | 80 | 7 → 4 |
| Nivel 2, el pastor | 252 → 193 | 112 | 9 → 3 |
| Nivel 3, mirador | 156 → 130 | 91 | 11 → 3 |
| Nivel 4, el gigante a la vista | 261 → 142 | 90 | 14 → 4 |
| Nivel 4, apuntando con la honda | 491 → 233 | 90 | 17 → 4 |

- **B3, personajes.**
  - Cada parte rígida del cuerpo (pierna, brazo, torso, cabeza, y la lanza dentro del brazo) es una sola malla con color por vértice.
  - Lo de metal va aparte, porque brilla distinto.
  - Por persona se pasa de 13–20 draws a unos 6, y se cuentan dos veces: la pasada normal y la de sombras.
  - Las geometrías ahora son propias de cada persona (hay más), pero se liberan al quitarla y al cambiar de nivel.
- **B6, liberar memoria.**
  - `disposeScene` también libera las texturas de los materiales y el mapa de sombras del sol.
  - Antes, cada vez que se cargaba un nivel quedaban 2–3 texturas de GPU sin liberar.
  - Comprobado recargando cada nivel dos veces: los números no cambian.

## Después de B4 (2026-12-12)

Descubrimiento: tres cuartos de los draw calls eran de la pasada de sombras. Al apuntar con la honda había 233 draws
con sombras y 64 sin ellas.

| Vista | Base | B3 | B4 |
|---|---|---|---|
| Nivel 1, pelea | 202 | 180 | 104 |
| Nivel 2, el pastor | 252 | 193 | 68 |
| Nivel 3, mirador | 156 | 130 | 88 |
| Nivel 4, Saúl | — | 175 | 139 |
| Nivel 4, el gigante a la vista | 261 | 142 | 58 |
| Nivel 4, apuntando con la honda | 491 | 233 | 133 |

- **Sombras por distancia.** Los personajes a más de 22 m de David no hacen sombra (`shadowLod`, cada 0,25 s). Goliat
  siempre la hace.
- **Objetos estáticos fusionados.** `bake()` (`src/util/merge.ts`) junta las mallas de un grupo que no se mueve:
  - casas: 8 → 1;
  - tiendas: 4–5 → 1, con la bandera aparte porque flamea;
  - fogata: 10 → 1, con las llamas aparte;
  - bagaje: 9 → 1;
  - ovejas: 6 → 1;
  - mojones: 4 → 1.
- **Lo que no se cambió:**
  - Achicar la caja de sombras casi no ahorra (de ±36 a ±22 m: 233 → 197) y deja sombras cortadas en el borde.
  - Actualizar el mapa de sombras cada dos cuadros puede verse como parpadeo al caminar. Queda para B8, solo si un
    teléfono real lo necesita.

## Carga (B7, 2026-12-12)

- three.js va en su propio archivo (`manualChunks` en `vite.config.ts`):
  - `three-*.js`: 561 kB, 139 kB con gzip;
  - código del juego: 116 kB, 43 kB con gzip.

  El navegador baja los dos en paralelo, y three.js cambia muy poco entre versiones del juego.
- **No se cargan los niveles con `import()`.** Lo que se ahorraría es una parte de esos 43 kB, y el título ya dibuja
  de fondo el nivel guardado. A cambio habría que volver asíncronos el título, las pantallas entre niveles, los atajos
  y el recorrido automático. Se puede retomar cuando haya varios episodios: ahí sí conviene cargar cada episodio
  aparte.
- Sin conexión: el service worker guarda en caché todo lo que se descarga, así que también guarda el archivo nuevo de
  three.js. El cambio de versión de la caché sigue borrando todo, como antes.
- Con `?perf`, la consola anota cuándo se vio el primer cuadro: 426 ms en el servidor de desarrollo, en la Mac.
- En el servidor de desarrollo dentro de una worktree, las fuentes daban 403 porque están fuera de la carpeta del
  proyecto. `server.fs.allow` las habilita, y ahora las capturas usan la letra real.

## Cierre del bloque B (2026-12-12)

| Vista | Draw calls antes | Draw calls después | Texturas antes → después |
|---|---|---|---|
| Nivel 1, pelea | 202 | 105 (−48 %) | 7 → 4 |
| Nivel 2, el pastor | 252 | 68 (−73 %) | 9 → 3 |
| Nivel 3, mirador | 156 | 88 (−44 %) | 11 → 3 |
| Nivel 4, el gigante a la vista | 261 | 58 (−78 %) | 14 → 4 |
| Nivel 4, apuntando con la honda | 491 | 134 (−73 %) | 17 → 4 |

Los triángulos no cambian (51–65k): el costo estaba en la cantidad de draw calls, no en la geometría.

Recorrido automático leyendo cada línea: los 4 niveles completos, con los mismos tiempos que la línea base
(104, 63, 61 y 185 s).

Pendiente para un teléfono real: medir los fps con `?perf`. En el panel del navegador no se pueden medir porque está
oculto.

## Bloque C, gráficos (2026-12-12)

Mismas vistas que al cierre del bloque B, con la calidad automática:

| Vista | Draw calls al cerrar B | Draw calls al cerrar C |
|---|---|---|
| Nivel 1, pelea | 105 | 101 |
| Nivel 2, el pastor | 68 | 73 |
| Nivel 3, mirador | 88 | 91 |
| Nivel 4, junto a Saúl | 133 | 146 |
| Nivel 4, el gigante a la vista | 58 | 63 |
| Nivel 4, apuntando con la honda | 134 | 139 |

- Lo que suma:
  - montes lejanos (2);
  - retamas (1 y su sombra);
  - pájaros, humo y polvo (1 cada uno);
  - mariposas en Belén (1).
- Lo que resta:
  - la cabeza y el cuerpo del león fusionados por material (la melena nueva había subido la pelea a 131);
  - el agua ya no recalcula normales en la CPU en cada cuadro.
- Los párpados no suman: solo se dibujan durante el parpadeo.
- Lo que cuesta GPU y no se ve en los draw calls:
  - el viento en el vertex shader del pasto, las copas y las retamas;
  - el shader del agua.
  Los dos son baratos, pero hay que medir los fps en un teléfono real con `?perf`.


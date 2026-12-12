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

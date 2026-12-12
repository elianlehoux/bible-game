# ADR-0002: Nombre de la colección de episodios

- **Estado:** propuesto (no decidido: lo decide el usuario)
- **Fecha:** 2026-12-12
- **Participantes:** (por completar)

## Contexto

Desde F0 el juego tiene episodios (`EPISODIOS` en `src/levels/index.ts`). Por ahora hay uno solo, «La honda de David» (1 Samuel 17), y su nombre es también el del juego: el título de la pantalla inicial, el `name` del manifiesto de la PWA y el `<title>` de la página.

El plan suma más episodios: «El ungido» (1 Samuel 16), Jonás y otros candidatos (`docs/episodios/candidatos.md`). Cuando haya más de uno, «La honda de David» queda como nombre de un episodio y la colección necesita un nombre propio. También hace falta uno para las tiendas (Capacitor) y para compartir el link.

Mientras tanto, el código ya trata el nombre del episodio como un dato (`Episodio.titulo`). El `<h1>` y el manifiesto siguen fijos con «La honda de David».

## Opciones

1. **Seguir con «La honda de David»** como nombre de todo y mostrar cada episodio como subtítulo.
   - A favor: no cambia nada y el nombre ya circula.
   - En contra: no describe a Jonás ni a Daniel.
2. **Un nombre de colección nuevo**, corto y en español, que no sea el de ningún episodio. Por ejemplo, «Relatos de la Biblia» o «Historias del Libro» (son ejemplos: falta revisar marcas registradas y si el nombre está libre en las tiendas).
   - A favor: escala a cualquier episodio.
   - En contra: hay que elegirlo, revisar que esté libre y cambiar el manifiesto, el ícono y el texto de compartir.
3. **Una app por episodio**, cada una con su nombre.
   - A favor: cada historia tiene su página en la tienda.
   - En contra: multiplica el trabajo de publicación y el progreso no se comparte entre episodios.

## Decisión

Pendiente.

Mientras no se decida, el título general sigue siendo «La honda de David». Cuando haya un segundo episodio, la pantalla de título muestra la lista de episodios (hoy oculta) y, arriba del título, la referencia del episodio elegido.

## Consecuencias

- Las opciones 1 y 2 entran en el código que hay: el `id` del episodio no depende del nombre, así que el guardado no se pierde aunque cambie el título.
- Si se elige la 2, hay que cambiar `public/manifest.webmanifest`, el `<title>` y el `<h1>` de `index.html`, los íconos y el texto de compartir, y subir el caché del service worker.
- La opción 3 obligaría a separar el código en varias compilaciones. No está preparado para eso.

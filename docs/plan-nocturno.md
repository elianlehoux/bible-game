# Plan de trabajo autónomo — "La honda de David" y episodios nuevos

Escrito el viernes 11 de diciembre de 2026. Claude trabaja solo y se activa a las **2:05** y a las **7:10** del sábado 12, hasta agotar el uso disponible antes de las **16:00** del sábado.

Este archivo es la **fuente de verdad** entre activaciones. Cada activación lo lee entero, retoma lo que quedó a medias y, al terminar cada tarea, lo actualiza (marca la casilla y escribe en la bitácora del final). Si se terminan todas las tareas, se agregan tareas nuevas al final con el mismo nivel de detalle.

---

## 0. Protocolo de cada activación (seguir en orden)

1. **Ubicarse.**
   - Trabajar solo en la worktree `.claude/worktrees/project-status-ee8866`, nunca en el checkout principal.
   - Correr `git status -sb`, `git log --oneline -5`, `gh pr list --state all --limit 15`.
   - Leer la **bitácora** del final de este archivo: la última entrada dice qué quedó a medias.
2. **Retomar antes de empezar algo nuevo.**
   - Si hay una tarea marcada `[~]` (en curso), terminarla primero.
   - Si hay cambios sin commit en la worktree, revisarlos con `git diff`:
     - si están bien, terminarlos y hacer commit;
     - si no se entienden, hacer un commit WIP en la rama y anotarlo.
   - **Nunca usar `git stash` sin nombre.**
3. **Elegir la siguiente tarea.**
   - Tomar la primera `[ ]` en el orden de la sección 3.
   - Saltar las tareas marcadas *bloqueada* y anotar por qué.
   - Marcarla `[~]` y escribir en la bitácora: «empiezo Xn».
4. **Ramas y PR.**
   - Cada **bloque** (A, B, C, …) va en su propia rama `claude/<bloque>-<tema>`, apilada sobre la rama del bloque anterior.
   - La base inicial es `claude/plan-nocturno`, que sale de `claude/nivel4-revision` (PR #5).
   - Si al despertar algún PR de la cadena #2–#5 ya está unido en `main`:
     - hacer `git fetch`;
     - rebasear la rama actual sobre `origin/main` solo si es trivial;
     - si no lo es, seguir apilado y anotarlo.
   - Un commit por tarea terminada. Los mensajes van en español, con el formato de los anteriores (`feat:`, `fix:`, `perf:`, `docs:`) y terminan con `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
   - Al cerrar un bloque:
     - hacer `git push -u origin <rama>`;
     - abrir un PR con `gh pr create --base <rama del bloque anterior>`, con cuerpo en español y estas secciones: *Cambios*, *Mediciones* (si aplica), *Prueba*, la indicación «Unir en orden después de #N» y al final la línea `🤖 Generated with [Claude Code](https://claude.com/claude-code)`.
   - **No unir PRs.** El usuario los une a mano.
5. **Ciclo de cada tarea.** No saltear pasos.
   1. Leer el código afectado entero.
   2. Jugar el tramo en el panel del navegador, en tamaño de teléfono (`resize_window` en `mobile`, 375×812), con `?debug`.
   3. Anotar los problemas concretos, con medición (segundos, fps, draw calls) y una captura.
   4. Arreglar.
   5. Volver a jugar **todo** el nivel afectado de punta a punta y comprobar que llega al nivel siguiente.
   6. Correr `npm run build`; tiene que pasar.
   7. Subir el número de `const CACHE` en `public/sw.js` (va por `honda-v10`; el próximo es `honda-v11`). Se sube una vez por PR, no por commit.
   8. Hacer el commit, marcar `[x]` en este archivo y escribir en la bitácora qué se midió, qué se cambió y qué quedó pendiente.
6. **Al final de la activación**, o si se acerca el límite de uso:
   - dejar todo en commit;
   - escribir en la bitácora el estado exacto: rama, tarea, qué falta;
   - volver el panel a `desktop`.
7. **Reglas que no se rompen:**
   - No poner claves de API en la app.
   - No tomar como decidido nada que figure como "propuesto" en `docs/decisiones/`. Si una tarea necesita una decisión, escribir un ADR "propuesto" y seguir con otra tarea.
   - No inventar versículos. Toda paráfrasis lleva libro, capítulo y versículo. Solo se usan traducciones de dominio público (RV1909, KJV, WEB).
   - No interpretar doctrinalmente: contar lo que dice el texto.
   - No usar recursos de terceros (audio, imágenes, modelos) sin una licencia clara. Lo preferido es lo generado por código.
   - No tocar `.claude/` ni `AGENTS.md`, y no subirlos al repo.

---

## 1. Estándar de detalle (lo que el usuario fue pidiendo en las revisiones)

Cada tarea se revisa contra esta lista antes de darla por terminada. Sale de las revisiones de los niveles 1 a 4.

**Cómo se siente al jugar**
- [ ] El movimiento no se siente "raro". Nada se teletransporta: los empujones y retrocesos son suaves. *(León, PR #2.)*
- [ ] Las persecuciones y peleas tienen ritmo legible:
  - una carrera inicial;
  - una ventana de acción clara (el anillo cambia de color);
  - un aviso si el jugador se apura ("espera");
  - una consecuencia visible si falla.
- [ ] Ninguna escena termina sola, al instante o sin que el jugador la vea. *(Caso del león que salía al lado de David.)*
- [ ] Los tiempos muertos están medidos. Cada tramo tiene sus segundos en la bitácora y nada obliga a esperar más que lo que se camina. *(Nivel 3: el relato duraba 71 s para una caminata de 32 s.)*

**Lo que se ve en pantalla**
- [ ] La cámara no queda tapada por David, por árboles ni por lanzas; se usa una toma propia cuando hace falta. *(Pelea con el león; desafío de Goliat.)*
- [ ] Ningún cartel tapa la acción importante: avisos (toasts), título del lugar, diálogos. *(Título "Campamento filisteo" sobre Goliat.)*
- [ ] Los avisos no se acumulan en fila para salir después fuera de contexto; los de respuesta inmediata salen al instante. *(Piedras, tiro errado.)*
- [ ] El texto de la misión dice siempre lo que pasa ahora: nada viejo y nada adelantado. *("Episodio completado" al pegar la piedra.)*
- [ ] Lo que dice un cartel coincide con lo que se ve. *("David corre" con David quieto.)*
- [ ] El personaje que se nombra en el texto está en la escena. *(Abner.)*
- [ ] La flecha guía apunta a lo que corresponde en cada etapa.

**Fidelidad al texto**
- [ ] La historia va en el orden del texto bíblico. *(Encargo de Isaí, PR #3.)*
- [ ] Las mecánicas salen de la historia, no son obstáculos arbitrarios.
- [ ] Cada línea de narración o diálogo bíblico lleva su referencia, y la referencia es la correcta.

**Rendimiento, terminación y prueba**
- [ ] Se piensa en un teléfono de gama media:
  - nada de objetos nuevos en cada cuadro;
  - `mat()` compartido;
  - `InstancedMesh` para lo repetido.
- [ ] La música va con el clima de la escena (`campo`, `camino`, `tension`, `silencio`).
- [ ] El nivel encadena bien con el siguiente: tarjeta de entrada, guardado y pantalla final.
- [ ] Se probó en 375×812 con capturas. El panel se deja en `desktop` al terminar.

---

## 2. Recetas de prueba (copiar y pegar en `javascript_tool`)

```js
// Ayudantes (volver a definir después de cada recarga de Vite: tras editar, esperar 2,5 s)
const g = window.__game;
window.walkTo = (x, z, speed = 1, stop = 2.2) => { let t = 0; for (let i = 0; i < 2000; i++) { const p = g.player; const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d < stop || g.dialogOpen) break; const s = Math.min(d, 6.4 * speed / 30); g.teleport(p.x + dx / d * s, p.z + dz / d * s); g.step(1/30); t += 1/30; } return +t.toFixed(1); };
window.adv = (until) => { const dl = g.level$().ctx.dialog; for (let i = 0; i < 60 && dl.open; i++) { if (until && document.getElementById('dlgName').textContent === until) break; dl.advance(); dl.advance(); } return document.getElementById('dlgName').textContent; };
// Caminar con teclado (cuando importa pl.moving, por ejemplo la armadura del nivel 4)
window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' })); /* g.step(...) */ window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }));
```

- `g.play(n)` carga el nivel n sin tarjeta.
- `g.step(s)` avanza s segundos de juego, en pasos de 1/30 s.
- Los `setTimeout` del juego van en tiempo real: hay que esperar con `await new Promise(r => setTimeout(r, ms))`.
- Antes de una captura, esperar 300–500 ms reales; si no, sale el cuadro anterior.
- `g.info` muestra el estado del nivel (`debug()`). En el nivel 4: `g.info.aimAt(0, g.info.solve())` apunta y acierta.
- La URL en la red local para probar en el teléfono es `http://192.168.1.87:5173`.

---

## 3. Tareas (en orden)

Estado: `[ ]` pendiente · `[~]` en curso · `[x]` hecha · *bloqueada* (con motivo).

### Bloque A — Arranque y recorrido completo (rama `claude/a-recorrido`)

- [x] **A1. Estado de la cadena de PR.**
  - Revisar si los PR #2–#5 se unieron.
  - Si se unieron: rebasear `claude/plan-nocturno` sobre `origin/main`.
  - Verificar que GitHub Pages publicó (`gh run list --workflow web.yml --limit 3`).
- [x] **A2. Recorrido automático en `?debug`.**
  - Agregar `__game.autoplay(n)`: juega solo el nivel n con las recetas de la sección 2 (caminar a cada objetivo, pasar diálogos, ejecutar acciones, apuntar con `solve()`).
  - Devuelve una tabla `{tramo, segundos}` y el estado final.
  - Conviene que cada nivel exporte su "guion de prueba" desde `debug()` para que el recorrido no dependa de coordenadas copiadas.
  - Sirve de prueba de humo después de cada cambio.
  - Probar los 4 niveles y anotar los tiempos de cada tramo en la bitácora como **línea base**.
- [x] **A3. Pasada del episodio entero de corrido (1→4), como jugador nuevo.**
  - Borrar `localStorage`, empezar desde la pantalla de título y pasar por las 4 tarjetas de entrada.
  - Medir el tiempo total. La meta de la hoja de ruta es 10–15 min.
  - Revisar:
    - el guardado: cerrar a mitad del nivel 3 y volver;
    - "Elegir nivel";
    - "Jugar otra vez";
    - el botón de música;
    - la pantalla completa.
  - Anotar cada cosa rara con captura y arreglar en esta misma tarea las que sean chicas.
- [x] **A4. Pantallas fuera del juego en el teléfono.**
  - Revisar título, tarjetas y pantalla final en 375×812 y en 360×640 (teléfono chico).
  - Comprobar que respetan las zonas seguras (`--safe-t`) y que ningún texto se corta.
  - Comprobar que todos los botones miden al menos 44 px.

### Bloque B — Rendimiento (rama `claude/b-rendimiento`). Medir antes y después de cada cambio.

- [x] **B1. Medidor en pantalla con `?perf`.**
  - Una cajita con fps (promedio de 1 s), ms por cuadro, `renderer.info.render.calls`, `triangles`, `memory.geometries/textures` y la proporción de píxeles actual.
  - Solo aparece con `?perf` y no crea objetos en cada cuadro: actualiza `textContent` cada 0,5 s.
- [x] **B2. Línea base.**
  - Crear `docs/rendimiento.md` con una tabla por nivel: draw calls, triángulos, geometrías, texturas, fps en el panel.
  - Anotar las vistas peores:
    - nivel 4 con todo el valle a la vista;
    - nivel 3 en el mirador;
    - nivel 1 en la pelea.
  - Registrar el tamaño del bundle: hoy 663 kB, 176 kB con gzip.
- [x] **B3. Personajes.**
  - `src/actors/person.ts` crea unas 31 piezas `new THREE.*` por persona.
  - Compartir las geometrías entre personas (caché por forma y tamaño) y los materiales con `mat()`.
  - Evaluar unir las piezas rígidas del torso en una sola geometría por persona (`mergeGeometries`) y dejar sueltas solo las articulaciones animadas.
  - Medir draw calls antes y después en el nivel 4, que tiene 12 personas o más.
- [x] **B4. Sombras.**
  - Revisar `src/world/sky.ts`: mapa de 2048, o 1024 en gama baja.
  - Ajustar la cámara de sombra para que siga a David con un encuadre justo.
  - Hacer que los objetos estáticos lejanos no proyecten sombra (`castShadow` solo cerca).
  - Evaluar `shadowMap.autoUpdate = false` con actualización cada 2 cuadros en gama baja.
  - Comparar capturas: que no se vea peor.
- [x] **B5. Objetos nuevos por cuadro.**
  - Buscar `new THREE.Vector3`, `.clone()`, closures y arrays creados dentro de `update()` o `step()`:
    - `sling.ts` tiene 12 apariciones, revisar los `clone()` de `finish`;
    - niveles 1 y 4;
    - `game.ts`.
  - Pasar a vectores reutilizables. `Array.filter/map` en `targets()` y `colliders()` también crea objetos en cada cuadro: usar listas reutilizadas.
- [x] **B6. Liberar memoria al cambiar de nivel.**
  - Comprobar con `renderer.info.memory` que al pasar 1→2→3→4→1 la cantidad de geometrías y texturas no crece.
  - Si crece, recorrer la escena vieja con `dispose()` de geometrías, materiales que no sean de `mat()` y texturas, y vaciar las cachés por nivel.
- [x] **B7. Bundle y carga.**
  - Cargar cada nivel con `import()` dinámico (`create` asíncrono o un cargador en `game.ts`), para que el primer cuadro cargue menos.
  - Revisar que el service worker siga precargando todo (modo sin conexión).
  - Medir el tiempo hasta la pantalla de título en `npm run preview` con la red limitada (DevTools no está disponible: usar `performance.now()` en `main.ts` y escribirlo en la consola con `?perf`).
- [x] **B8. Calidad adaptable.**
  - Hoy `lowEnd` mira el tamaño de pantalla y los núcleos, y baja la proporción de píxeles si el promedio cae de 40 fps.
  - Agregar un segundo escalón: menos pasto (`grass` n × 0,6), sombras a 1024 y niebla más cercana.
  - Agregar una opción en la pantalla de título: "Calidad: automática / alta / ahorro", guardada en `localStorage`.
- [x] **B9. Cerrar el bloque.** Repetir las mediciones de B2 en `docs/rendimiento.md` (antes y después) y correr el recorrido automático de A2 en los 4 niveles.

### Bloque C — Gráficos (rama `claude/c-graficos`). Después de cada tarea, mirar `?perf`: no perder más de 10 % de fps.

- [x] **C1. Luz y cielo por hora.**
  - Hoy hay tres cielos: tarde (nivel 1), mañana (nivel 2), amanecer (nivel 3); el nivel 4 usa otro.
  - Revisar que la hora coincida con el texto:
    - 17:20: «se levantó de mañana»;
    - el nivel 4 sigue el mismo día.
  - Agregar luz hemisférica de cielo y suelo si falta. Ajustar `toneMappingExposure` por nivel.
  - Agregar un degradado de bruma en el horizonte que oculte el borde del mapa.
- [x] **C2. Terreno con más vida.**
  - Variación de color por vértice (tierra, pasto seco, caliza) según pendiente y altura, sin texturas.
  - Bordes del camino más suaves.
  - Lecho del arroyo de Ela con cantos rodados chicos instanciados, que ayudan a que las 5 piedras lisas se lean como "elegidas entre muchas" (1 S 17:40).
- [x] **C3. Agua.**
  - Hilo de agua del arroyo en `valle/` con un shader barato: desplazamiento de UV, brillo del sol y espuma en los bordes.
  - Comprobar en gama baja.
- [x] **C4. Personajes más expresivos.**
  - Ojos con pupila y cejas.
  - Parpadeo cada 3–6 s al azar.
  - Respiración en reposo (escala del torso ±1 %).
  - Brazos que se balancean al caminar.
  - Manos.
  - Barba con volumen.
  - Al hablar, la cabeza se mueve un poco y mira al interlocutor.
  - Revisar en los 4 niveles que no quede nada flotando.
- [x] **C5. Goliat según el texto.**
  - Casco de bronce, cota de malla con escamas (relieve en la coraza) (17:5).
  - Grebas de bronce y jabalina de bronce entre los hombros (17:6).
  - Lanza "como un rodillo de telar" con punta de hierro (17:7).
  - Escudero delante con el escudo (17:7, 41).
  - Revisar la escala: seis codos y un palmo, unos 2,9 m.
- [x] **C6. León.**
  - Melena con más volumen (dos capas).
  - Ojos.
  - Polvo al correr.
  - Huellas en el suelo durante la persecución, que se desvanecen en 3 s, con pocas instancias.
- [x] **C7. Vegetación.**
  - Separar las siluetas de olivo (tronco retorcido, copa gris verdosa) y terebinto (copa ancha).
  - Arbustos de retama.
  - Movimiento con el viento en pasto y copas mediante el vertex shader de `InstancedMesh` (`onBeforeCompile`), con amplitud chica.
- [x] **C8. Ambiente.**
  - Humo de las fogatas (sprites reciclados).
  - Pájaros lejanos en vuelo circular (2–3 instancias).
  - Polvo al caminar.
  - Mariposas en Belén.
  - Antorchas o brasas al anochecer si alguna escena es de noche.
  - Todo con pocas instancias y desactivable en gama baja.
- [x] **C9. Retratos del diálogo.**
  - Hoy el retrato es la inicial.
  - Dibujar retratos simples en SVG o canvas, generados desde el mismo `Look` (color de túnica, piel, barba, casco, corona) para David, Isaí, Eliab, Saúl, Goliat, el narrador (un rollo) y los soldados.
  - Sin imágenes externas.
- [x] **C10. Pantalla de título.**
  - Composición más cuidada: David de espaldas mirando el valle al atardecer, y el título con la tipografía Marcellus ya incluida.
  - Comprobar que se lea en 360 px.
- [x] **C11. Cámara.**
  - Que no atraviese carpas ni casas (empujar hacia adelante si un colisionador queda entre David y la cámara).
  - Suavizar los cambios de toma en las escenas.
  - Revisar el desafío del nivel 4, el mirador del nivel 3 y la salida del nivel 2.
- [x] **C12. Cerrar el bloque.**
  - Capturas antes y después de cada nivel en el PR, guardadas en `docs/capturas/` en tamaño chico (menos de 150 kB cada una).
  - Mediciones de `?perf`.

### Bloque D — Sonido (rama `claude/d-sonido`). Todo generado con WebAudio, sin archivos de terceros.

- [x] **D1. Efectos.**
  - Zumbido de la honda que gira.
  - Golpe de piedra.
  - Rugido del león (ruido filtrado con envolvente).
  - Balido de oveja.
  - Pasos (más lentos con la armadura).
  - Golpe del cayado.
  - Grito del ejército al caer Goliat (17:52).
  - Mezclar con la música existente (`src/game/music.ts`) y respetar el botón de silencio.
- [x] **D2. Música por escena.**
  - Revisar que cada cambio de `mood` sea oportuno: tensión al aparecer el león y en el desafío, silencio en el instante del tiro, campo en la victoria.
  - Agregar un fundido suave entre climas si falta.
- [x] **D3. Volumen y accesibilidad.**
  - Control separado de música y efectos en el título.
  - Sin sonido hasta el primer toque (política de los navegadores).

### Bloque E — Texto bíblico de respaldo (rama `claude/e-textos`)

- [x] **E1. Traer el texto de la RV1909.**
  - Bajar 1 Samuel 16, 17 y 18:1–5 de Wikisource (dominio público) y guardarlo en `docs/textos/1-samuel-rv1909.md`, con la URL de origen y la fecha de descarga.
  - Si no se puede bajar, anotarlo como bloqueada y seguir.
- [x] **E2. Cotejar cada línea con referencia.**
  - En `src/content/nivel1-4.ts`, comparar cada `L(..., ref)` con el versículo.
  - Hacer una tabla en `docs/textos/cotejo-episodio1.md` con las columnas: línea del juego, referencia, ¿es fiel?, comentario.
  - Corregir las referencias mal puestas y las paráfrasis que digan más que el texto. Hay que revisar en particular:
    - «Ya van cuarenta días, mañana y tarde» (17:16);
    - las cifras del soldado sobre el peso de la cota (17:5);
    - «Eliab era alto» (16:7).
  - Las líneas inventadas sin referencia (diálogos de ambiente) tienen que ser neutras y no poner palabras en boca de personajes bíblicos que contradigan el texto.
- [x] **E3. Omisiones conscientes.**
  - Documentar en `docs/textos/cotejo-episodio1.md` qué se omite y por qué. Por ejemplo, 17:51 (la espada y la cabeza) y 17:54 se dejan fuera por la edad del público.
  - Que el omitir no cambie el sentido.

### Bloque F — Episodios nuevos (una rama por episodio)

El proceso para cada episodio es obligatorio y en este orden:

1. Texto en `docs/textos/`.
2. Documento de diseño `docs/episodios/epN-<nombre>.md` con:
   - beats numerados, cada uno con su versículo;
   - niveles (3–5, de 2–4 min cada uno);
   - mecánica de cada nivel, justificada por el texto;
   - personajes con su `Look`;
   - lugares;
   - qué se omite y por qué;
   - música por escena.
3. Contenido en `src/content/epN/`.
4. Mundo en `src/world/`.
5. Lógica en `src/levels/epN/`.
6. Prueba completa según la sección 1.
7. PR.

Cada nivel nuevo tiene que estar al nivel de detalle de los 4 actuales después de sus revisiones: guía, misión al día, tomas de cámara propias en las escenas, tiempos medidos y cierre que encadena.

- [x] **F0. Episodios en la arquitectura** (rama `claude/f0-episodios`).
  - Hoy `NIVELES` es la lista de un solo episodio.
  - Crear `EPISODIOS: { id, titulo, ref, niveles: LevelDef[], final }[]` en `src/levels/index.ts`.
  - Mover `FINAL` de `comun.ts` dentro del episodio 1.
  - Hacer el guardado por episodio en `localStorage`, migrando el guardado actual sin perder el progreso.
  - En la pantalla de título, elegir el episodio y después el nivel.
  - Ajustar la pantalla final para que lea el `final` del episodio.
  - Comprobar que el episodio 1 queda exactamente igual (correr A2).
  - El cambio de nombre del juego, si hiciera falta, **no se decide**: el título general sigue siendo "La honda de David" y se agrega un subtítulo por episodio. Escribir un ADR "propuesto" sobre el nombre de la colección.
- [ ] **F1. Episodio 2 — «El ungido» (1 Samuel 16)** (rama `claude/f1-ungido`).
  - **Por qué este:** reutiliza Belén, Isaí, Eliab, las ovejas y la música de campo, y cuenta lo que pasa *antes* de Goliat. Tiene dos mecánicas nuevas que salen del texto: elegir sin mirar la apariencia y tocar el arpa.
  - **Beats propuestos** (ajustar al cotejar el texto):
    1. **Samuel va a Belén** (16:1–5).
       - Se juega como Samuel, con un becerro.
       - Los ancianos del pueblo salen temerosos («¿Es pacífica tu venida?», 16:4).
       - Samuel los santifica y llama a Isaí y a sus hijos al sacrificio.
       - Mecánica: guiar al becerro por el camino hasta el pueblo (pastoreo suave, como las ovejas).
    2. **Los hijos de Isaí** (16:6–10).
       - Pasan siete hijos delante de Samuel, empezando por Eliab.
       - Mecánica: al acercarse a cada hijo se ve su porte (alto, fuerte) y el jugador puede "ungir". Si elige por la apariencia, aparece el versículo 16:7, «el hombre mira lo que está delante de sus ojos, mas Jehová mira el corazón» (citar RV1909 textual), y sigue.
       - No hay castigo: es para que se entienda el texto.
       - Nombres que da el texto: Eliab, Abinadab, Samma (16:6–9). Los demás sin nombre (1 Cr 2:13–15 da más; no usarlo sin cotejar).
    3. **Buscar a David al campo** (16:11–12).
       - «¿Se han acabado los mozos?»; «Queda aún el menor, que apacienta las ovejas».
       - Se juega como un siervo, o como Eliab enviado, que va al campo a buscar a David entre las ovejas (reusar el campo del nivel 1, de día).
       - David vuelve: «rubio, de hermoso parecer y de buen aspecto» (16:12). Ajustar su `Look` si hace falta, sin cambiar el de los otros niveles.
    4. **La unción** (16:13).
       - Escena: Samuel toma el cuerno de aceite y lo unge en medio de sus hermanos.
       - Plano cerrado y música suave.
       - Narración: «desde aquel día en adelante el espíritu de Jehová tomó a David» (16:13). Citarlo textual, sin interpretarlo.
    5. **El arpa ante Saúl** (16:14–23).
       - Los siervos de Saúl buscan a alguien que toque el arpa. Uno recomienda a David, «hijo de Isaí de Belén, que sabe tocar» (16:18).
       - Isaí lo manda con un asno cargado de pan, un odre de vino y un cabrito (16:20).
       - Mecánica: ritmo. Tocar las cuerdas cuando las notas llegan a la línea; la música es la del juego, con la escala de `music.ts`.
       - Al tocar bien, Saúl «tenía refrigerio y estaba mejor» (16:23).
       - No mostrar ni dramatizar «el espíritu malo» más allá del texto: el narrador lo cita y la escena se centra en la música.
  - **Mundo:**
    - Belén de día (reusar `createBelen` con otra hora);
    - un campo de ovejas;
    - la casa de Saúl en Gabaa: interior simple o patio con columnas. Es un mapa nuevo chico.
  - **Personajes nuevos:** Samuel (anciano, manto, cuerno de aceite), ancianos de Belén, siervos de Saúl, el becerro, el asno.
  - **Encadenar:** la pantalla final de este episodio invita a jugar «La honda de David», que pasa a ser el episodio 3 en orden cronológico. El orden de la lista lo decide el usuario: dejar el episodio 1 primero y anotarlo.
  - **Tareas internas** (marcar a medida que se hacen):
    - [ ] F1.1 Texto de 1 S 16 (sale de E1).
    - [ ] F1.2 Documento de diseño.
    - [ ] F1.3 Contenido.
    - [ ] F1.4 Samuel y el becerro.
    - [ ] F1.5 Nivel 1.
    - [ ] F1.6 Nivel 2 (los hijos).
    - [ ] F1.7 Nivel 3 (el campo).
    - [ ] F1.8 Nivel 4 (la unción).
    - [ ] F1.9 Mundo de Gabaa.
    - [ ] F1.10 Nivel 5 (el arpa, mecánica de ritmo).
    - [ ] F1.11 Pantalla final del episodio.
    - [ ] F1.12 Pasada completa y revisión con la lista de la sección 1.
    - [ ] F1.13 PR.
- [ ] **F2. Episodio 3 — «Jonás» (Jonás 1–4)** (rama `claude/f2-jonas`). Primero solo el documento de diseño; construirlo si queda tiempo después de F1.
  - Beats:
    1. Jonás huye a Jope y se embarca hacia Tarsis (1:1–3).
    2. La tormenta. Los marineros echan la carga (1:4–5). Mecánica: tirar la carga por la borda con el barco que se mueve.
    3. Echan suertes y Jonás pide que lo echen al mar (1:7–15).
    4. El gran pez, tres días (1:17). Escena: interior oscuro; oración en tono de relato (2:1–10), citada y resumida con referencias.
    5. Nínive. Jonás proclama y la ciudad se arrepiente (3:1–10). Mecánica: recorrer la ciudad (día de camino, 3:4) llevando el mensaje.
    6. La calabacera y el gusano (4:5–11). Escena final con la pregunta de Dios, citada.
  - Mundo nuevo: mar con oleaje (shader barato), barco, puerto, ciudad.
  - Más trabajo de gráficos: planificar el agua aparte y medir el rendimiento.
- [ ] **F3. Lista de candidatos siguientes.** Solo un documento, `docs/episodios/candidatos.md`.
  - Para cada candidato, la mecánica que sale del texto y lo que se reutiliza:
    - Daniel en el foso de los leones (Dn 6): reutiliza el león.
    - Josué y Jericó (Jos 6): siete vueltas, ritmo y marcha.
    - El cruce del mar Rojo (Ex 14).
    - José y sus hermanos (Gn 37).
    - Nehemías reconstruye el muro (Neh 2–6): construcción.
    - La oveja perdida (Lc 15:3–7): reutiliza ovejas y campo.
  - Ordenarlos por costo y beneficio.

### Bloque G — Segunda pasada de detalle a los niveles 1–4 (rama `claude/g-pulido`)

- [ ] **G1. Nivel 4, apuntar.**
  - Los puntos de la trayectoria muestran casi todo el tiro (18 puntos × 0,027 s ≈ 13 m, con Goliat a 12 m), así que acertar es trivial.
  - Probar mostrar solo el primer 60 % del recorrido.
  - Medir cuántos tiros tarda alguien que apunta "a ojo": simular desvíos de ±20 px y contar.
  - Meta: 1–3 tiros.
- [ ] **G2. Nivel 4, la carrera de David (17:48).**
  - El texto dice que David «se dio prisa y corrió al combate».
  - Que David avance corriendo unos metros hacia Goliat al empezar a apuntar, con la cámara siguiéndolo, y después se plante.
  - Ajustar la base de la honda (`setBasis`) cuando termine de correr.
- [ ] **G3. Nivel 4, la armadura.**
  - Caminar con la armadura de Saúl: balanceo y pasos cortos, con el casco que se mueve, para que se sienta pesada además de lenta.
- [ ] **G4. Nivel 1, revisión fresca** con la lista de la sección 1 (después de los cambios de los bloques B y C).
- [ ] **G5. Nivel 2, revisión fresca.**
- [ ] **G6. Nivel 3, revisión fresca.**
- [ ] **G7. Nivel 4, revisión fresca.**
- [ ] **G8. Accesibilidad.**
  - Tamaño de texto del diálogo (opción grande).
  - Contraste de la misión sobre el cielo claro.
  - `prefers-reduced-motion`: menos sacudidas de cámara (`shake`).
  - Joystick del lado izquierdo o derecho (opción).

### Bloque H — Documentación y cierre (rama `claude/h-docs`)

- [ ] **H1.** Actualizar `docs/hoja-de-ruta.md` con lo hecho: fase 2 y episodios nuevos. Sin cambiar lo que está "por decidir".
- [ ] **H2.** Actualizar `README` con cómo jugar, `?debug`, `?perf` y el recorrido automático.
- [ ] **H3.** Resumen final para el usuario en la bitácora:
  - qué PR hay;
  - en qué orden unirlos;
  - qué quedó pendiente;
  - qué decisiones le tocan a él.

### Si se termina todo

Agregar tareas nuevas al final de esta sección, con el mismo detalle (qué, dónde, por qué y cómo se prueba), en este orden:

1. Construir F2 (Jonás).
2. Diseñar el siguiente candidato de F3.
3. Más pulido de gráficos según las capturas.

---

## 4. Bitácora

Formato: `AAAA-MM-DD HH:MM — tarea — qué se hizo / midió — estado — rama/commit — qué sigue`.

- 2026-12-11 21:50 — Plan escrito. Rama `claude/plan-nocturno` (sale de `claude/nivel4-revision`, PR #5). PRs #2–#5 abiertos, sin unir. Activaciones programadas para las 2:05 y las 7:10 del 12/12. Sigue: **A1**.
- 2026-12-11 22:10 — A1 — PRs #2–#5 abiertos, sin unir; sus compilaciones en CI pasan. Hecha.
- 2026-12-11 23:05 — A2 — Recorrido automático: `__game.autoplay(n, {leer, hasta, limite})` y `__game.autoplayAll()` (src/game/autoplay.ts). Usan joystick virtual, flecha guía, botón y lectura de cada línea; los niveles dan pistas con `bot()`. Hecha.
  - Línea base (segundos de juego con lectura cómoda):
    | Nivel | Total | Diálogo | Quieto | Caminando |
    |---|---|---|---|---|
    | 1 | 106 | 35 | 36 | 34 |
    | 2 | 63 | 42 | 4 | 17 |
    | 3 | 61 | 11 | 12 | 38 |
    | 4 | 185 | 150 | 8 | 26 |
  - Total del episodio: unos 7 min, más las pantallas entre niveles. La meta es 10–15.
  - El nivel 4 es 81 % lectura: tenerlo en cuenta en G7.
  - Arreglos que salieron de la prueba:
    - El botón elegía al más cercano y no a quien señala la flecha: Sama en vez de Eliab; Abinadab en vez del soldado. Ahora gana el que señala la flecha si está al alcance (`GUIDE_BONUS`).
    - Los `setTimeout` del nivel 4 pasan a tiempo de juego (`src/util/later.ts`).
    - Los atajos `play` y `autoplay` cortan la pantalla entre niveles pendiente.
    - El mapa de la guía del nivel 4 ya no se crea en cada cuadro.
  - Pendiente menor: en el nivel 4, David se traba una vez al salir del bagaje hacia Eliab (cerca de -22.6, -21.5).
  - Sigue: A3.
- 2026-12-11 23:40 — A3 — Hecha.
  - Pasada completa desde la pantalla de título, con el guardado borrado: título → tarjeta → niveles 1 a 4 → pantalla final.
  - Unos 7 min de juego, más unos 10 s por cada pantalla entre niveles. Queda por debajo de la meta de 10–15 min.
  - Funciona bien:
    - el guardado: se cerró a mitad del nivel 3 y al volver ofrece «Seguir: nivel 3»;
    - «Elegir nivel»;
    - la música: apaga y prende, y recuerda la elección.
  - Arreglo: con el episodio terminado, el título decía «Seguir: nivel 4». Ahora dice «Jugar de nuevo» y empieza en el nivel 1 (`episodeDone()`).
  - Pantalla completa: el botón está, pero no se puede probar en el navegador emulado. Queda para el teléfono real.
- 2026-12-11 23:55 — A4 — Hecha.
  - Botones de nivel: medían 30 px de alto. Ahora están en dos columnas parejas de 44 px o más.
  - Botones de música y pantalla completa: de 42 a 44 px.
  - Pantalla final en 360×640:
    - «Fin del episodio» quedaba debajo de los botones de arriba;
    - «Elegir nivel» quedaba cortado abajo.
  - Arreglo: se reserva lugar arriba, el contenido se centra con `safe center` y en pantallas bajas los dos botones van lado a lado.
  - Comprobado en 375×812 y 360×640.
  - Caché del service worker: `honda-v11`.
  - Sigue: cerrar el bloque A (PR) y empezar B1.
- 2026-12-12 00:10 — B1 — Medidor `?perf` hecho (`src/util/perf.ts`).
  - Muestra fps, ms, draws, triángulos, geometrías, texturas y la proporción de píxeles.
  - Con `?debug` también queda en `__game.perf`.
- 2026-12-12 00:15 — B2 — Línea base en `docs/rendimiento.md`. Hallazgos:
  - Apuntar con la honda llega a 491 draws.
  - Las texturas crecen de un nivel a otro (7 → 17): probable fuga, para B6.
  - Cada persona tiene 13–20 mallas y todas hacen sombra, incluso los ojos: para B3.
  - Los fps no se pueden medir con el panel oculto.
  - Sigue: B3.
- 2026-12-12 00:40 — B3 y B6 — Hechas. Las cifras de antes y después están en `docs/rendimiento.md`.
  - B3: las partes de cada persona van fusionadas. Al apuntar, los draw calls bajan de 491 a 233; con el gigante a la vista, de 261 a 142.
  - B6: se liberan las texturas y el mapa de sombras al cambiar de nivel. Las texturas ya no crecen (quedan en 3–4).
  - Comprobado:
    - las capturas de David y de Goliat se ven igual que antes;
    - `autoplayAll` completa los 4 niveles sin avisos.
  - Sigue: B4 (sombras: que solo hagan sombra las cosas grandes y cercanas).
- 2026-12-12 02:25 — B4 — Hecha.
  - Personajes lejanos sin sombra, y casas, tiendas, ovejas, fogata y bagaje fusionados (`bake`).
  - Draw calls: el pastor 187 → 68, la pelea 180 → 104, apuntando 174 → 133, el gigante 87 → 58. Tabla en `docs/rendimiento.md`.
  - Capturas de David, las ovejas, el redil y las tiendas: se ven igual.
  - `autoplayAll` completa los 4 niveles.
  - Al volver, el servidor de desarrollo estaba caído y hubo que reiniciarlo con preview_start "web".
  - Sigue: B5.
- 2026-12-12 02:50 — B5 — Hecha.
  - `targets()` y `colliders()` de los niveles 1, 2 y 4 rellenan listas reutilizadas (`src/util/pool.ts`, `Reuse`) en vez de crear objetos en cada cuadro.
  - `resolve` ya no concatena los cientos de obstáculos del mundo con los del nivel en cada cuadro.
  - `penned()` y `got()` cuentan sin `filter`.
  - Los ids de las piedras se arman una sola vez.
  - Game guarda una copia del objetivo al alcance, porque los objetos de `targets()` se reutilizan.
  - Quedan sin tocar, por chicos y fuera del camino caliente:
    - los `clone()` de `sling.finish`, que corren una vez por tiro;
    - las tuplas de `resolve`/`clamp`.
  - `autoplayAll` completa los 4 niveles sin avisos.
  - Sigue: B7.
- 2026-12-12 03:10 — B7 — Hecha.
  - three.js va en un archivo aparte: 139 kB con gzip, y el juego 43 kB con gzip.
  - La carga de niveles con `import()` queda descartada por ahora; el motivo está en `docs/rendimiento.md`.
  - Con `?perf` se anota el tiempo hasta el primer cuadro.
  - Arreglo: en la worktree, el servidor de desarrollo rechazaba las fuentes (403). Las capturas anteriores de esta noche usaban la letra de reemplazo.
  - Sigue: B8.
- 2026-12-12 03:35 — B8 — Hecha.
  - En el título hay un botón «Calidad: Automática / Alta / Ahorro» (`src/game/quality.ts`). Se guarda en `localStorage` y se aplica recargando.
  - En automática, la calidad baja en dos escalones:
    1. si va a menos de 40 fps, baja la proporción de píxeles a 1;
    2. si 4 s después sigue lento, `game.lowEnd = true` y los niveles siguientes salen con menos pasto y la sombra en 1024.
  - La niebla no se acercó: no ahorra nada si no se acorta también el plano lejano de la cámara, y eso cambiaría lo que se ve del valle.
  - Comprobado: el botón mide 44 px, entra en 360×640 y rota las tres opciones (Alta deja la proporción de píxeles en 2, Ahorro en 1).
  - Ojo: con el panel oculto los fps salen en 1, así que la calidad automática se pone en ahorro durante las pruebas. No afecta los draw calls, pero sí la cantidad de pasto.
- 2026-12-12 03:45 — B9 — Bloque B cerrado.
  - Draw calls entre −44 % y −78 % según la vista; apuntando con la honda, de 491 a 134.
  - Las texturas ya no se acumulan.
  - El recorrido automático completa los 4 niveles con los tiempos de siempre.
  - Caché del service worker: `honda-v12`.
  - PR del bloque B, apilado sobre el del bloque A (#6).
  - Sigue: bloque C (rama `claude/c-graficos`), empezando por C1.
- 2026-12-12 07:30 — C1 — Hecha.
  - Horas cotejadas con el texto:
    - nivel 1, atardecer;
    - nivel 2, mañana (17:17);
    - nivel 3, madrugada (17:20, «de madrugada»);
    - nivel 4, el mismo día con sol del oeste.
    No hizo falta cambiarlas.
  - Montes lejanos en la bruma: dos anillos de cerros sin luz que siguen a David y tapan el borde del mapa contra el cielo. Cuestan 2 draw calls y 480 triángulos.
  - La luz de cielo (hemisférica) toma el tono del cielo de cada hora.
  - El medidor `?perf` pasó arriba a la derecha, porque tapaba la narración.
  - No se tocó la exposición por nivel: con las capturas no hizo falta.
  - `autoplayAll` completa los 4 niveles; en el nivel 4 sigue la traba de siempre, cerca de (−22.6, −21.5).
  - Sigue: C2.
- 2026-12-12 08:05 — C2 y C3 — Hechas. Además, dos arreglos de cámara de C11 que aparecieron al probar.
  - C2:
    - Los bordes del camino y del lecho se funden con el pasto en 1–1,6 m (`softEdge`, con azar por triángulo para que no sea una línea).
    - Manchones de caliza y de tierra en el pasto (`patches`) en los 3 mapas.
    - Los cantos rodados del lecho ya estaban: 420 instancias, 260 en gama baja.
  - C3:
    - El agua es un shader propio: ondas que corren con la corriente, brillo del sol, orillas más claras con espuma y niebla.
    - El vaivén pasó al vertex shader. Antes se movían los vértices y se recalculaban las normales en la CPU en cada cuadro.
  - Arreglos de cámara:
    - Al salir de la tienda de Saúl (etapa «piedras») la cámara quedaba adentro de la carpa y la pantalla se veía toda violeta. Ahora `clearSolids` acerca la cámara y la sube cuando una carpa, una casa o una roca grande (radio de 1 m o más) queda en medio.
    - Bajo el terebinto, junto al arroyo, la cámara quedaba dentro de la copa y la pantalla se llenaba de hojas. Ahora la copa que tiene la cámara adentro se oculta (`canopyCull`) y vuelve al salir.
  - Pendiente: al salir de la tienda, Saúl queda grande en primer plano un momento. Las personas no cuentan como obstáculo para la cámara.
  - `autoplayAll`: los 4 niveles completos.
  - Sigue: C4.
- 2026-12-12 08:40 — C4 — Hecha.
  - Ya estaban: ojos, manos, respiración y brazos que se balancean.
  - Agregado:
    - blanco de los ojos y cejas;
    - barba con bigote y patillas;
    - parpadeo cada 3–6 s;
    - la cabeza gira hacia David cuando está a menos de 6 m (hasta ±57°) y asiente un poco si hay un diálogo abierto (`setFocus` en Game).
  - Los párpados son una malla aparte que solo se dibuja durante el parpadeo, y solo a menos de 14 m. Los draw calls quedaron igual: 135 apuntando con la honda.
  - Nuevo atajo de prueba: `__game.cam(yaw, pitch)` gira la cámara.
  - `autoplayAll`: los 4 niveles completos.
  - Sigue: C5.
- 2026-12-12 09:00 — C5 — Hecha.
  - Ya estaban:
    - casco de bronce, coraza, grebas;
    - lanza grande con punta de hierro (17:7);
    - escudero con el escudo delante (17:7, 41).
  - Agregado: cota de escamas en relieve (17:5), cuatro hileras alternadas fusionadas en el torso. No suma draw calls.
  - No agregado: lo que lleva «entre sus hombros» (17:6). Unas traducciones dicen jabalina de bronce y la RV1909 dice escudo. Queda para el cotejo de E2, para no contradecir el texto que cita el juego.
  - Escala: 1,95 veces la de David. Si David mide 1,6 m, Goliat da unos 3,1 m; el texto da unos 2,9 m. Se deja así porque David es joven.
  - Sigue: C6.
- 2026-12-12 09:25 — C6 — Hecha.
  - Melena en dos capas: una exterior más oscura que cae sobre el cuello, una gola bajo la cara y 9 mechones alrededor.
  - Los ojos ya estaban.
  - Huellas: `Fx.print` usa una `InstancedMesh` de 18 instancias que se reciclan. Cada huella se achica y desaparece a los 3 s. Durante la persecución se dejaron 44, con 6 a la vez como máximo.
  - Polvo al correr: `Fx.kick`, apagado en gama baja.
  - Arreglo menor: `Fx.dust` ya no crea arreglos por partícula.
  - Nivel 1 completo en el recorrido automático: 71 s, sin trabas.
  - Sigue: C7.
- 2026-12-12 09:55 — C7 — Hecha.
  - Olivo y terebinto con siluetas distintas:
    - olivo: tronco corto, grueso y retorcido, copa baja y aplastada;
    - terebinto: tronco más alto, copa ancha y abierta.
  - Retamas (`broom`): matas de varas en abanico, una `InstancedMesh` por mapa (+1 draw call). Hay 26–40 por mapa, menos en gama baja.
  - Viento: el pasto, las copas y las retamas se mecen en el vertex shader. Usan materiales propios (`swaying`), así no se toca el `mat()` compartido; cada instancia tiene su fase según la posición, y el reloj va en `setWind`.
  - Las sombras no se mecen: la diferencia no se nota.
  - Sin errores de shader en la consola. `autoplayAll`: los 4 niveles completos.
  - Sigue: C8.
- 2026-12-12 10:20 — C8 — Hecha (`src/world/ambient.ts`).
  - Humo de la fogata del campamento de Israel: 18 partículas recicladas que suben y se las lleva el viento.
  - Tres pájaros lejanos en círculo que aletean de a ratos (1 draw call) en los 3 mapas.
  - Ocho mariposas cerca del redil, en Belén.
  - Polvo bajo los pies de David al caminar rápido (`setWalker`).
  - No hay escenas de noche, así que no hacen falta antorchas.
  - En gama baja solo quedan los pájaros. En total suma 2–4 draw calls por mapa y ningún objeto nuevo por cuadro.
  - Para probarlo hay que poner la calidad en «Alta» (con el panel oculto, la automática baja a ahorro).
  - Con calidad alta, `autoplayAll` completa los 4 niveles y la consola no muestra errores.
  - Sigue: C9.
- 2026-12-12 10:50 — C9 — Hecha.
  - Retratos en SVG (`src/game/portrait.ts`) dibujados a partir del mismo `Look` de cada personaje: túnica, piel, pelo, barba, casco (de bronce con penacho en Goliat), plumas filisteas, corona, capa y coraza.
  - El narrador tiene un rollo. Cada retrato se dibuja una sola vez y se guarda.
  - Todos los que hablan en el episodio tienen retrato (`src/content/retratos.ts`).
  - En teléfonos el retrato estaba oculto (`max-width: 560px`). Ahora va chico, de 34 px, junto al nombre, y el texto sigue usando todo el ancho.
  - Revisados los 13 retratos en una lámina de prueba.
  - Visto al pasar: en la etapa «saul» del nivel 4, los árboles del campamento tapan a David desde la cámara. Queda para C11.
  - Sigue: C10.
- 2026-12-12 12:52 — C10 — Hecha.
  - En el título, la cámara ya no da vueltas por arriba: muestra a David de espaldas, mirando hacia el sol (`SunRig.dir`), con un vaivén muy lento.
  - La cámara va a la altura de su cabeza y mira un poco hacia abajo, así David queda en el tercio de arriba, sobre el título. En pantallas más bajas mira un poco más hacia abajo (según `camera.aspect`).
  - Partida nueva (nivel 1, al atardecer): sol, lomas y David a contraluz. En 375×812 queda bien. En 360×640 David roza la línea «1 Samuel 17», pero el texto se lee.
  - La tipografía Marcellus ya estaba aplicada.
  - Sigue: C11.
- 2026-12-12 12:54 — C11 — Hecha.
  - La cámara no entra en carpas, casas ni rocas grandes (`clearSolids`, que se agregó en C2/C3).
  - Las copas que tienen la cámara adentro, o que se cruzan entre la cámara y David, se ocultan (`canopyCull`) y queda solo el tronco.
  - Comprobado en la etapa «saul» del nivel 4: antes los árboles del campamento tapaban a David, ahora se lo ve. También bajo el terebinto del arroyo.
  - Los cambios de toma ya se suavizaban (`rate` de cada toma), así que no se tocaron. El mirador del nivel 3 y la salida del nivel 2 no tienen obstáculos entre la cámara y David.
  - Queda: las personas no cuentan como obstáculo (Saúl en primer plano al salir de la tienda).
  - `autoplayAll`: los 4 niveles completos.
  - Sigue: C12.
- 2026-12-12 12:57 — C12 — Bloque C cerrado.
  - Mediciones en `docs/rendimiento.md`: entre −4 y +13 draw calls según la vista. La pelea con el león quedó por debajo del bloque B al fusionar sus piezas.
  - Capturas en `docs/capturas/` (antes y después donde había, todas de menos de 35 kB).
  - Caché del service worker: `honda-v13`.
  - PR del bloque C, apilado sobre #7.
  - Sigue: bloque D (sonido), en la rama `claude/d-sonido`.
- 2026-12-12 13:02 — D1 — Hecha (rama `claude/d-sonido`, apilada sobre `claude/c-graficos`).
  - Efectos en `Music` (WebAudio, sin archivos):
    - pasos (con la armadura, más graves y con un tintineo de bronce);
    - golpe del cayado;
    - rugido del león (ruido grave con temblor);
    - balidos de vez en cuando mientras se junta el rebaño;
    - zumbido de la honda mientras gira;
    - silbido al soltar la piedra;
    - golpe de la piedra (hueco en el blanco, apagado en la tierra);
    - caída del gigante;
    - grito del ejército de Israel (17:52), que antes solo sonaba en el nivel 3.
  - Los efectos van por su propio bus de volumen. El botón de silencio ahora actúa sobre la salida general, así que apaga la música y los efectos.
  - Nuevo atajo de prueba `__game.sfx(nombre)`: los 8 efectos suenan sin errores.
  - `autoplayAll`: los 4 niveles completos. En el nivel 1 hubo 2 trabas en una corrida: el león se mueve al azar y otras corridas dieron 0.
- 2026-12-12 13:03 — D2 y D3 — Hechas. Bloque D cerrado.
  - D2, música del nivel 4:
    - antes era «tensión» todo el nivel;
    - ahora es «camino» en el campamento y «tensión» cuando Goliat sale a desafiar y desde que David sale a su encuentro (etapa «gigante»);
    - silencio en el instante del tiro (solo se oye la piedra), vuelve la tensión si falla y suena «campo» en la victoria.
    - Los niveles 1 a 3 ya cambiaban bien (tensión con el león y con el grito, campo al vencerlo).
  - D2, fundido entre climas: al cambiar de clima se corta la frase en curso, así el nuevo entra después de una pausa. El bordón ya tenía fundido.
  - D3: botones «Música» y «Efectos» en el título, que rotan entre 100, 60, 30 y 0 %. Se guardan en `honda.volumen`, y al tocar «Efectos» suena un balido de prueba. El audio sigue sin arrancar hasta el primer toque. En el teléfono los tres ajustes ocupan dos líneas.
  - Caché del service worker: `honda-v14`.
  - PR apilado sobre el del bloque C.
- 2026-12-12 13:03 — E1 — Hecha (rama `claude/e-textos`, apilada sobre `claude/d-sonido`).
  - `docs/textos/1-samuel-rv1909.md`: 1 Samuel 16, 17 y 18:1–5 de Wikisource (86 versículos), con la URL y la fecha.
  - Se conserva la ortografía de 1909 y solo se quitaron las marcas de wiki.
- 2026-12-12 13:05 — E2 y E3 — Hechas. Bloque E cerrado.
  - `docs/textos/cotejo-episodio1.md`:
    - las 54 líneas con referencia contra la RV1909, y contra la KJV donde la RV1909 se aparta del hebreo;
    - las decisiones de traducción (bronce como la KJV y el hebreo, aunque la RV1909 dice acero; «jefe de mil»; «valle de Ela»);
    - la tabla de omisiones (17:51, 54 y 57 por la edad del público, más 17:44, 17:46 en parte y 17:47).
  - Cuatro correcciones en `src/content/nivel4.ts`:
    - 17:24, «retroceden» pasa a «huyen de él»;
    - Abinadab: se agrega 17:11 a la referencia;
    - 17:29, «¿No es solo una pregunta?» pasa a «¿No fueron solo palabras?»;
    - 17:52, «grita de alegría» pasa a «lanza el grito de guerra».
  - Las dos líneas del plan («cuarenta días» y lo que Goliat lleva entre los hombros) se revisaron y no hubo que cambiar nada. La primera está bien citada; lo segundo es una omisión del modelo que no contradice ninguna versión.
  - Para el usuario: decidir si se deja «Esa noche, ninguna oveja se perdió» (cierre del nivel 1, sin referencia) y si se suma 17:47 al diálogo final.
  - Caché del service worker: `honda-v15`.
- 2026-12-12 13:20 — F0 — Hecha (rama `claude/f0-episodios`, apilada sobre `claude/e-textos`).
  - Archivos:
    - `EPISODIOS` en `src/levels/index.ts`, con los tipos `Episodio` y `Final`;
    - los datos del episodio 1 (título, referencia, descripción, climas de la música por nivel y la pantalla final, que antes era `FINAL` en `comun.ts`) en `src/content/episodio1.ts`;
    - el guardado en `src/game/save.ts`.
  - Guardado por episodio en `honda.<id>.nivel`. Lo que había en `honda.nivel` pasa solo al episodio «honda» y la clave vieja queda sin tocar. Probado con tres guardados: partida a medias en 3 («Seguir: nivel 3»), partida nueva («Jugar») y episodio terminado («Jugar de nuevo»).
  - Título: lista de episodios (oculta mientras haya uno solo), y la referencia, la descripción y los niveles los toma del episodio elegido (`honda.episodio`). La pantalla final lee el título, el repaso y la cita del episodio.
  - A2: `autoplayAll` completa el episodio 1 (73/21/50/36 s) y la pantalla final es igual que antes.
  - ADR-0002 «Nombre de la colección», en estado **propuesto**: no se decide.
  - `CLAUDE.md` actualizado (dónde se suma un nivel nuevo). Caché del service worker: `honda-v16`.


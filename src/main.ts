import '@fontsource/figtree/400.css';
import '@fontsource/figtree/600.css';
import '@fontsource/figtree/700.css';
import '@fontsource/marcellus/400.css';
import './styles.css';
import * as THREE from 'three';
import { PerfMeter } from './util/perf';
import { VOL_STEPS } from './game/music';
import { loadCalidad, saveCalidad, nextCalidad, looksLowEnd, NOMBRE } from './game/quality';
import { Game } from './game/game';
import { EPISODIOS, type Episodio } from './levels';
import { savedLevel, episodeDone, savedEpisode, saveEpisode } from './game/save';

const $ = (id: string) => document.getElementById(id)!;

function fail(msg: string): void {
  $('title').hidden = true;
  const f = $('fail');
  f.hidden = false;
  f.querySelector('p')!.textContent = msg;
}

function createRenderer(): THREE.WebGLRenderer | null {
  try {
    return new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  } catch {
    return null;
  }
}

function main(): void {
  const stage = $('stage');
  const renderer = createRenderer();
  if (!renderer) return fail('Este navegador no tiene WebGL activado, y el juego lo necesita.');

  // Calidad: "alta" y "ahorro" son fijas; "automática" arranca según el teléfono y baja sola si va lento.
  const calidad = loadCalidad();
  const lowEnd = calidad === 'ahorro' || (calidad === 'auto' && looksLowEnd());
  const maxRatio = calidad === 'ahorro' ? 1 : calidad === 'alta' ? 2 : lowEnd ? 1.6 : 1.75;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxRatio));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  stage.prepend(renderer.domElement);
  renderer.domElement.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    fail('El teléfono liberó la memoria gráfica. Recarga la página para seguir jugando.');
  });

  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 700);
  const resize = () => {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w / h < 0.85 ? 64 : 50; // más ángulo con el teléfono en vertical
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(stage);
  resize();

  // De fondo en el título se ve el nivel donde quedó el jugador.
  const game = new Game(camera, stage, lowEnd);
  game.setEpisode(savedEpisode(EPISODIOS));
  game.load(savedLevel(game.ep));

  const begin = (n: number) => {
    $('title').hidden = true;
    game.showCard(n);
  };
  const play = $('playBtn') as HTMLButtonElement;
  play.disabled = false;
  // Con el episodio terminado, el botón principal vuelve a empezar desde el primer nivel.
  play.addEventListener('click', () => begin(episodeDone(game.ep) ? 1 : savedLevel(game.ep)));
  // Primero se elige el episodio (la lista se oculta mientras haya uno solo) y después el nivel.
  const epList = $('episodes'), list = $('levels');
  const epButtons = EPISODIOS.map((ep) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = ep.titulo;
    b.addEventListener('click', () => chooseEpisode(ep));
    epList.append(b);
    return b;
  });
  epList.hidden = EPISODIOS.length < 2;
  let buttons: HTMLButtonElement[] = [];
  /** Los niveles se desbloquean a medida que se completan. */
  const refreshLevels = () => {
    const ep = game.ep, r = savedLevel(ep);
    play.textContent = episodeDone(ep) ? 'Jugar de nuevo' : r > 1 ? `Seguir: nivel ${r}` : 'Jugar';
    ep.niveles.forEach((def, i) => {
      buttons[i].disabled = def.n > r;
      buttons[i].title = def.n > r ? 'Completa el nivel anterior para desbloquearlo' : def.ref;
    });
    EPISODIOS.forEach((e, i) => epButtons[i].setAttribute('aria-pressed', String(e === ep)));
  };
  /** Muestra los textos y los niveles del episodio elegido. */
  const showEpisode = () => {
    const ep = game.ep;
    $('titleRef').textContent = ep.ref;
    $('titleDesc').textContent = ep.descripcion;
    buttons = ep.niveles.map((def) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = `${def.n}. ${def.titulo}`;
      b.addEventListener('click', () => begin(def.n));
      return b;
    });
    list.replaceChildren(...buttons);
    refreshLevels();
  };
  const chooseEpisode = (ep: Episodio) => {
    if (ep === game.ep) return;
    saveEpisode(ep);
    game.setEpisode(ep);
    game.load(savedLevel(ep));
    showEpisode();
  };
  showEpisode();

  // Botón de calidad: rota entre automática, alta y ahorro. Se aplica recargando (todavía en el título).
  const qb = $('qualityBtn') as HTMLButtonElement;
  qb.textContent = `Calidad: ${NOMBRE[calidad]}`;
  qb.addEventListener('click', () => {
    saveCalidad(nextCalidad(calidad));
    location.reload();
  });
  $('againBtn').addEventListener('click', () => game.restart());
  $('menuBtn').addEventListener('click', () => {
    refreshLevels();
    game.toTitle();
    (buttons[0] as HTMLButtonElement).focus({ preventScroll: true });
  });

  // Música: arranca con el primer toque (antes el navegador no deja sonar).
  const startMusic = () => game.music.start();
  document.addEventListener('pointerdown', startMusic, { once: true });
  document.addEventListener('keydown', startMusic, { once: true });
  const mb = $('musicBtn') as HTMLButtonElement;
  mb.setAttribute('aria-pressed', String(!game.music.muted));
  mb.addEventListener('click', () => {
    game.music.start();
    mb.setAttribute('aria-pressed', String(!game.music.toggle()));
  });

  // Volumen de la música y de los efectos, por separado: cada toque baja un paso (100, 60, 30, 0 %) y vuelve a empezar.
  const mvb = $('musicVolBtn') as HTMLButtonElement, fvb = $('fxVolBtn') as HTMLButtonElement;
  const pct = (v: number) => `${Math.round(v * 100)} %`;
  const nextVol = (v: number) => VOL_STEPS[(VOL_STEPS.findIndex((x) => Math.abs(x - v) < 0.01) + 1) % VOL_STEPS.length];
  const showVol = () => { mvb.textContent = `Música: ${pct(game.music.musicVol)}`; fvb.textContent = `Efectos: ${pct(game.music.fxVol)}`; };
  showVol();
  mvb.addEventListener('click', () => { game.music.setVolumes(nextVol(game.music.musicVol), game.music.fxVol); showVol(); });
  fvb.addEventListener('click', () => {
    game.music.start();
    game.music.setVolumes(game.music.musicVol, nextVol(game.music.fxVol));
    showVol();
    game.music.balido(); // para oír el volumen nuevo
  });

  const fs = $('fsBtn') as HTMLButtonElement;
  if (stage.requestFullscreen) {
    fs.hidden = false;
    fs.addEventListener('click', () => {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      else stage.requestFullscreen().catch(() => {});
    });
  }

  if (new URLSearchParams(location.search).has('debug')) {
    (window as unknown as { __game: ReturnType<Game['debugApi']> }).__game = game.debugApi();
  }

  const meter = new URLSearchParams(location.search).has('perf') ? new PerfMeter(renderer) : null;
  const dbg = (window as unknown as { __game?: Record<string, unknown> }).__game;
  if (meter && dbg) dbg.perf = meter.last;

  // Calidad automática, en dos escalones. Si en los primeros 4 s de juego va a menos de 40 fps, baja la resolución.
  // Si en los 4 s siguientes sigue lento, los niveles que se carguen después salen con menos pasto y sombras más
  // chicas (lo mismo que un teléfono de gama baja).
  let perfT = 0, perfFrames = 0, perfDone = calidad !== 'auto', perfStep = 0;
  let last = performance.now(), lastMeter = last;
  let firstShown = false;
  const loop = (now: number) => {
    const rdt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const t0 = meter ? performance.now() : 0;
    game.update(rdt * game.timeScale, rdt);
    renderer.render(game.scene, camera);
    if (meter) {
      meter.frame((now - lastMeter) / 1000, performance.now() - t0);
      // Cuánto tardó en verse el primer cuadro desde que se empezó a cargar la página.
      if (!firstShown) { firstShown = true; console.info(`[perf] primer cuadro a los ${Math.round(performance.now())} ms`); }
    }
    lastMeter = now;
    if (!perfDone && game.mode === 'play') {
      perfT += rdt;
      perfFrames++;
      if (perfT > 4) {
        const slow = perfFrames / perfT < 40;
        perfT = 0; perfFrames = 0;
        if (!slow) perfDone = true;
        else if (perfStep === 0 && renderer.getPixelRatio() > 1) { perfStep = 1; renderer.setPixelRatio(1); resize(); }
        else { perfDone = true; game.lowEnd = true; }
        if (slow) console.info(`[perf] va lento: escalón ${perfStep}${game.lowEnd ? ', ahorro desde el próximo nivel' : ''}`);
      }
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

// ---------- App instalable (PWA) ----------

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function setupInstall(): void {
  const btn = $('installBtn') as HTMLButtonElement;
  let deferred: BeforeInstallPromptEvent | null = null;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as BeforeInstallPromptEvent;
    btn.hidden = false;
  });
  btn.addEventListener('click', async () => {
    if (!deferred) return;
    await deferred.prompt();
    await deferred.userChoice;
    deferred = null;
    btn.hidden = true;
  });
  // iPhone y iPad no avisan: se agrega desde Compartir → Agregar a inicio.
  const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (/iPhone|iPad|iPod/.test(navigator.userAgent) && !standalone) $('iosHint').hidden = false;

  if (import.meta.env.PROD && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('./sw.js').catch(() => { /* sin modo offline */ });
  }
}

setupInstall();
main();

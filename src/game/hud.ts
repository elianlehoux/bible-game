import type { LevelDef } from '../levels/types';

// Capa de interfaz en HTML encima del canvas: misión, avisos, nombres flotantes, botón de acción,
// tarjeta de cada nivel y fundido entre escenas.

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Falta el elemento #${id}`);
  return el as T;
};

export class Hud {
  private quest = $('quest');
  private questText = $('questText');
  private questBar = $('questBar');
  private areaEl = $('area');
  private toastEl = $('toast');
  private promptEl = $('prompt');
  private guideEl = $('guide');
  private aimEl = $('aimHint');
  private joyEl = $('joy');
  private actEl = $<HTMLButtonElement>('act');
  private timerEl = $('timer');
  private cardEl = $('levelCard');
  private fadeEl = $('fade');
  private chapEl = $('chapter');
  /** Cambia cada vez que empieza o se corta una pantalla entre niveles: así se ignoran los pasos viejos. */
  private chapGen = 0;
  private toastT = 0;
  private toastQueue: { text: string; t: number }[] = [];
  private relatoEl = $('relato');
  private relatoQueue: { text: string; ref?: string }[] = [];
  private relatoT = 0;
  private held = false;
  private areaT = 0;
  private cardDone: (() => void) | null = null;

  constructor() {
    $('cardBtn').addEventListener('click', () => {
      const f = this.cardDone;
      this.closeCard();
      f?.();
    });
  }

  showQuest(show: boolean): void { this.quest.hidden = !show; }

  /** Texto de la misión y, si hay, el avance (por ejemplo 3 de 5). */
  setQuest(text: string, progress: [number, number] | null): void {
    this.questText.textContent = text;
    this.questBar.hidden = progress === null;
    if (!progress) return;
    const [n, total] = progress;
    while (this.questBar.children.length < total) this.questBar.append(document.createElement('i'));
    while (this.questBar.children.length > total) this.questBar.lastElementChild!.remove();
    [...this.questBar.children].forEach((el, k) => el.classList.toggle('on', k < n));
  }

  /** Reloj del nivel 3 (segundos restantes), o null para ocultarlo. */
  timer(secs: number | null, label = ''): void {
    this.timerEl.hidden = secs === null;
    if (secs === null) return;
    const s = Math.max(0, Math.ceil(secs));
    this.timerEl.textContent = `${label}${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    this.timerEl.classList.toggle('low', s <= 20);
  }

  card(def: LevelDef, total: number, onStart: () => void): void {
    $('cardKicker').textContent = `Nivel ${def.n} de ${total}`;
    $('cardTitle').textContent = def.titulo;
    $('cardText').textContent = def.resumen;
    $('cardRef').textContent = def.ref;
    this.cardEl.hidden = false;
    this.cardDone = onStart;
    $<HTMLButtonElement>('cardBtn').focus({ preventScroll: true });
  }

  /**
   * Paso entre niveles: funde a una pantalla oscura con el texto que une un nivel con el otro.
   * `onBlack` se llama ya a oscuras (para cargar el nivel nuevo); `onDone`, al volver a la imagen.
   */
  chapter(def: LevelDef, total: number, onBlack: () => void, onDone: () => void): void {
    const el = this.chapEl, gen = ++this.chapGen;
    $('chapKicker').textContent = `Nivel ${def.n} de ${total}`;
    $('chapTitle').textContent = def.titulo;
    $('chapText').textContent = def.entrada?.texto ?? def.resumen;
    $('chapRef').textContent = def.entrada?.ref ?? def.ref;
    el.hidden = false;
    requestAnimationFrame(() => el.classList.add('on'));
    const words = (def.entrada?.texto ?? def.resumen).split(/\s+/).length;
    let left = false;
    const leave = () => {
      if (left || gen !== this.chapGen) return;
      left = true;
      el.removeEventListener('click', leave);
      el.classList.remove('on');
      setTimeout(() => { if (gen !== this.chapGen) return; el.hidden = true; onDone(); }, 600);
    };
    setTimeout(() => {
      if (gen !== this.chapGen) return;
      onBlack();
      // Se puede saltar tocando, pero no antes de un momento (para no saltarlo sin querer).
      setTimeout(() => el.addEventListener('click', leave), 1200);
      setTimeout(leave, Math.max(4500, 1500 + words * 330));
    }, 650);
  }

  /** Corta la pantalla entre niveles si está en curso (los atajos de prueba cargan otro nivel). */
  cancelChapter(): void {
    this.chapGen++;
    this.chapEl.classList.remove('on');
    this.chapEl.hidden = true;
  }

  closeCard(): void {
    this.cardEl.hidden = true;
    this.cardDone = null;
  }

  /** Hay un fundido a negro en curso (va en tiempo real). */
  get fading(): boolean { return this.fadeEl.classList.contains('on'); }

  /** Funde a negro, llama a `mid` y vuelve a mostrar la escena. */
  fade(mid: () => void): void {
    this.fadeEl.classList.add('on');
    setTimeout(() => {
      mid();
      requestAnimationFrame(() => this.fadeEl.classList.remove('on'));
    }, 380);
  }

  /**
   * Aviso breve. Dura lo suficiente para leerlo (según el largo) y, si ya hay uno en pantalla,
   * espera su turno en vez de taparlo. Con `now` se muestra enseguida (una caída, un golpe).
   */
  toast(text: string, secs = 2.4, now = false): void {
    const t = Math.max(secs, 1.4 + text.split(/\s+/).length * 0.3);
    if (!now && (this.held || (!this.toastEl.hidden && this.toastT > 0.3))) {
      if (this.toastEl.textContent !== text && !this.toastQueue.some((q) => q.text === text)) this.toastQueue.push({ text, t });
      return;
    }
    this.showToast(text, t);
  }

  /**
   * Relato del narrador que se lee mientras se camina (no detiene el juego). Las líneas se
   * muestran de a una, el tiempo justo para leerlas.
   */
  relato(lines: { text: string; ref?: string }[]): void {
    this.relatoQueue.push(...lines);
  }

  /** Queda relato por mostrar. */
  get relatoBusy(): boolean { return this.relatoT > 0 || this.relatoQueue.length > 0; }

  private updateRelato(dt: number): void {
    if (this.held) return;
    if (this.relatoT > 0 && (this.relatoT -= dt) <= 0) this.relatoEl.hidden = true;
    if (this.relatoT <= 0 && this.relatoQueue.length) {
      const l = this.relatoQueue.shift()!;
      $('relatoText').textContent = l.text;
      $('relatoRef').textContent = l.ref ?? '';
      this.relatoEl.hidden = false;
      this.relatoT = 2.2 + l.text.split(/\s+/).length * 0.33;
    }
  }

  /** Mientras hay un diálogo abierto, los avisos esperan (no se leen dos cosas a la vez). */
  hold(on: boolean): void {
    if (on === this.held) return;
    this.held = on;
    this.toastEl.style.visibility = on ? 'hidden' : '';
    this.relatoEl.style.visibility = on ? 'hidden' : '';
  }

  private showToast(text: string, t: number): void {
    this.toastEl.textContent = text;
    this.toastEl.hidden = false;
    this.toastT = t;
  }

  area(name: string, sub?: string): void {
    this.areaEl.textContent = name;
    if (sub) {
      const s = document.createElement('small');
      s.textContent = sub;
      this.areaEl.append(s);
    }
    this.areaEl.classList.remove('fade');
    this.areaT = 2.6;
  }

  /** Esconde el título del lugar antes de tiempo (para que no tape una escena). */
  hideArea(): void {
    this.areaEl.classList.add('fade');
    this.areaT = 0;
  }

  /** Nombre flotante sobre un personaje, en coordenadas de pantalla. */
  prompt(x: number, y: number, name: string, verb: string): void {
    this.promptEl.hidden = false;
    this.promptEl.replaceChildren();
    const b = document.createElement('b');
    b.textContent = name;
    this.promptEl.append(b, document.createTextNode(` · ${verb}`));
    this.promptEl.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
  }

  hidePrompt(): void { this.promptEl.hidden = true; }

  /**
   * Flecha hacia el objetivo. Con ángulo, va en el borde de la pantalla y apunta hacia él; sin
   * ángulo, flota sobre el objetivo y apunta hacia abajo.
   */
  guide(x: number, y: number, angle: number | null): void {
    const el = this.guideEl;
    el.hidden = false;
    el.classList.toggle('over', angle === null);
    el.style.transform = `translate(${x}px, ${y}px) rotate(${angle ?? Math.PI / 2}rad)`;
  }

  hideGuide(): void { this.guideEl.hidden = true; }

  aim(html: string | null): void {
    this.aimEl.hidden = html === null;
    if (html !== null) this.aimEl.innerHTML = html;
  }

  action(label: string | null): void {
    this.actEl.hidden = label === null;
    if (label !== null && this.actEl.textContent !== label) this.actEl.textContent = label;
  }

  joystick(show: boolean): void { this.joyEl.hidden = !show; }

  update(dt: number): void {
    this.updateRelato(dt);
    if (this.held) return;
    if (this.toastT <= 0 && this.toastEl.hidden && this.toastQueue.length) {
      const next = this.toastQueue.shift()!;
      this.showToast(next.text, next.t);
    }
    if (this.toastT > 0 && (this.toastT -= dt) <= 0) {
      this.toastEl.hidden = true;
      const next = this.toastQueue.shift();
      if (next) this.showToast(next.text, next.t);
    }
    if (this.areaT > 0 && (this.areaT -= dt) <= 0) this.areaEl.classList.add('fade');
  }

  hideAll(): void {
    this.quest.hidden = true;
    this.hidePrompt();
    this.aim(null);
    this.action(null);
    this.joystick(false);
    this.toastEl.hidden = true;
    this.toastQueue.length = 0;
    this.relatoQueue.length = 0;
    this.relatoT = 0;
    this.relatoEl.hidden = true;
    this.hideArea();
    this.timer(null);
  }
}

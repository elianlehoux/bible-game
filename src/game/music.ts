// Música de fondo hecha en el navegador (Web Audio), sin archivos ni licencias: una lira (el kinor
// que tocaba David, 1 S 16:23) sobre un bordón grave, y un pandero en los momentos de tensión.
// No pretende ser música "auténtica" de la época, que no se conoce; usa modos antiguos (dórico y
// frigio) que suenan a esa región. Se genera con pocas notas por segundo para no cargar el teléfono.

export type Mood = 'campo' | 'camino' | 'tension' | 'silencio';

const KEY = 'honda.musica';
const VOL_KEY = 'honda.volumen';
/** Pasos del control de volumen (se rota con cada toque). */
export const VOL_STEPS = [1, 0.6, 0.3, 0];
const D2 = 73.42;
/** Semitonos desde Re de cada modo (dos octavas). */
const DORICO = [0, 2, 3, 5, 7, 9, 10, 12, 14, 15, 17, 19];
const FRIGIO = [0, 1, 3, 5, 7, 8, 10, 12, 13, 15, 17, 19];

interface MoodDef { scale: number[]; beat: number; rest: number; drone: number; drum: boolean }
const MOODS: Record<Exclude<Mood, 'silencio'>, MoodDef> = {
  campo: { scale: DORICO, beat: 0.42, rest: 0.35, drone: 0.05, drum: false },
  camino: { scale: DORICO, beat: 0.5, rest: 0.45, drone: 0.06, drum: false },
  tension: { scale: FRIGIO, beat: 0.36, rest: 0.25, drone: 0.07, drum: true },
};

export class Music {
  private ac: AudioContext | null = null;
  private master!: GainNode;
  private wet!: GainNode;
  private droneGain!: GainNode;
  /** Salida general (el botón de silencio actúa acá) y bus de efectos, con su propio volumen. */
  private out!: GainNode;
  private fx!: GainNode;
  /** Zumbido de la honda mientras gira. */
  private whirl: { src: AudioBufferSourceNode; g: GainNode } | null = null;
  /** Volumen de la música y de los efectos, de 0 a 1 (D3). */
  musicVol = 1;
  fxVol = 1;
  private buffers = new Map<number, AudioBuffer>();
  private noise!: AudioBuffer;
  /** Ruido más largo (2 s) para los efectos: el del pandero dura 0,2 s. */
  private fxNoise!: AudioBuffer;
  private mood: Mood = 'campo';
  private next = 0;
  private step = 0;
  /** Posición de la melodía en la escala (índice). */
  private deg = 7;
  private phraseLeft = 6;
  private timer = 0;
  muted: boolean;

  constructor() {
    let off = false;
    try {
      off = localStorage.getItem(KEY) === 'off';
      const v = (localStorage.getItem(VOL_KEY) ?? '').split(',').map(Number);
      if (v.length === 2 && v.every((x) => x >= 0 && x <= 1)) [this.musicVol, this.fxVol] = v;
    } catch { /* sin almacenamiento */ }
    this.muted = off;
  }

  /** Se llama con un toque del jugador (los navegadores no dejan sonar antes). */
  start(): void {
    if (this.ac) { if (this.ac.state === 'suspended') void this.ac.resume(); return; }
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ac = (this.ac = new Ctor());
    this.out = ac.createGain();
    this.out.gain.value = this.muted ? 0 : 1;
    this.out.connect(ac.destination);
    this.master = ac.createGain();
    this.master.gain.value = 0.55 * this.musicVol;
    this.master.connect(this.out);
    this.fx = ac.createGain();
    this.fx.gain.value = 0.8 * this.fxVol;
    this.fx.connect(this.out);
    // Eco suave, como de valle.
    const rev = ac.createConvolver();
    rev.buffer = this.impulse(2.4);
    this.wet = ac.createGain();
    this.wet.gain.value = 0.32;
    this.wet.connect(rev).connect(this.master);
    this.noise = this.makeNoise();
    this.fxNoise = this.makeNoise(2);
    this.startDrone();
    this.next = ac.currentTime + 0.3;
    this.timer = window.setInterval(() => this.tick(), 200);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) void ac.suspend();
      else void ac.resume();
    });
  }

  toggle(): boolean {
    this.muted = !this.muted;
    try { localStorage.setItem(KEY, this.muted ? 'off' : 'on'); } catch { /* sin almacenamiento */ }
    if (this.ac) this.out.gain.setTargetAtTime(this.muted ? 0 : 1, this.ac.currentTime, 0.2);
    return this.muted;
  }

  /** Cambia el volumen de la música y de los efectos (0..1). */
  setVolumes(music: number, fx: number): void {
    this.musicVol = music;
    this.fxVol = fx;
    try { localStorage.setItem(VOL_KEY, `${music},${fx}`); } catch { /* sin almacenamiento */ }
    if (!this.ac) return;
    this.master.gain.setTargetAtTime(0.55 * music, this.ac.currentTime, 0.1);
    this.fx.gain.setTargetAtTime(0.8 * fx, this.ac.currentTime, 0.1);
  }

  // ---------- Efectos ----------
  // Todos hechos con ruido y osciladores, sin archivos. Ninguno suena si no hay audio o está en silencio.

  /** Ruido filtrado con envolvente: la base de pasos, golpes y rugidos. */
  private burst(t: number, len: number, type: BiquadFilterType, freq: number, q: number, vel: number, attack = 0.005): GainNode {
    const ac = this.ac!, src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = this.fxNoise;
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vel, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    src.connect(f).connect(g).connect(this.fx);
    src.start(t, Math.random() * 0.5);
    src.stop(t + len + 0.05);
    return g;
  }

  private tone(t: number, len: number, type: OscillatorType, f0: number, f1: number, vel: number): void {
    const ac = this.ac!, o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + len);
    g.gain.setValueAtTime(vel, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(this.fx);
    o.start(t);
    o.stop(t + len + 0.02);
  }

  private get live(): boolean { return !!this.ac && !this.muted && this.ac.state === 'running'; }

  /** Un paso en la tierra. Con la armadura de Saúl, más grave y con un tintineo de bronce. */
  paso(heavy = false): void {
    if (!this.live) return;
    const t = this.ac!.currentTime;
    this.burst(t, heavy ? 0.16 : 0.09, 'lowpass', heavy ? 420 : 900, 0.7, heavy ? 0.32 : 0.16);
    if (heavy) this.tone(t + 0.01, 0.12, 'triangle', 1900, 1500, 0.025);
  }

  /** Golpe seco de madera: el cayado contra el león. */
  cayado(): void {
    if (!this.live) return;
    const t = this.ac!.currentTime;
    this.burst(t, 0.12, 'bandpass', 950, 3, 0.6);
    this.tone(t, 0.14, 'sine', 230, 120, 0.4);
  }

  /** Rugido del león: ruido grave con un temblor rápido, que sube y baja. */
  rugido(): void {
    if (!this.live) return;
    const ac = this.ac!, t = ac.currentTime, len = 1.4;
    const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), am = ac.createGain();
    const lfo = ac.createOscillator(), lfoAmt = ac.createGain();
    src.buffer = this.fxNoise;
    f.type = 'lowpass'; f.Q.value = 4;
    f.frequency.setValueAtTime(220, t);
    f.frequency.linearRampToValueAtTime(520, t + 0.45);
    f.frequency.linearRampToValueAtTime(160, t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(1.1, t + 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    // Temblor de la garganta: modula el volumen unas 30 veces por segundo.
    lfo.frequency.value = 31; lfoAmt.gain.value = 0.45; am.gain.value = 0.55;
    lfo.connect(lfoAmt).connect(am.gain);
    src.connect(f).connect(am).connect(g).connect(this.fx);
    g.connect(this.wet);
    this.tone(t, len * 0.8, 'sawtooth', 95, 60, 0.08);
    src.start(t); lfo.start(t);
    src.stop(t + len + 0.05); lfo.stop(t + len + 0.05);
  }

  /** Balido de oveja: una voz nasal con vibrato. */
  balido(): void {
    if (!this.live) return;
    const ac = this.ac!, t = ac.currentTime, len = 0.55 + Math.random() * 0.2;
    const o = ac.createOscillator(), vib = ac.createOscillator(), vAmt = ac.createGain(), f = ac.createBiquadFilter(), g = ac.createGain();
    o.type = 'sawtooth';
    const f0 = 330 + Math.random() * 120;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.linearRampToValueAtTime(f0 * 0.9, t + len);
    vib.frequency.value = 7; vAmt.gain.value = f0 * 0.05;
    vib.connect(vAmt).connect(o.frequency);
    f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 2.5;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.12, t + 0.06);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(f).connect(g).connect(this.fx);
    o.start(t); vib.start(t);
    o.stop(t + len + 0.05); vib.stop(t + len + 0.05);
  }

  /** Zumbido de la honda que gira sobre la cabeza: ruido que late con cada vuelta. Se prende y se apaga. */
  honda(on: boolean): void {
    if (!on || !this.live) {
      if (this.whirl && this.ac) {
        const w = this.whirl;
        w.g.gain.setTargetAtTime(0.0001, this.ac.currentTime, 0.05);
        w.src.stop(this.ac.currentTime + 0.3);
      }
      this.whirl = null;
      return;
    }
    if (this.whirl) return;
    const ac = this.ac!, t = ac.currentTime;
    const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), am = ac.createGain(), lfo = ac.createOscillator(), lAmt = ac.createGain();
    src.buffer = this.fxNoise; src.loop = true;
    f.type = 'bandpass'; f.frequency.value = 520; f.Q.value = 1.4;
    // Unas dos vueltas por segundo, como el brazo de David (ver nivel 4).
    lfo.frequency.value = 2.1; lAmt.gain.value = 0.5; am.gain.value = 0.5;
    lfo.connect(lAmt).connect(am.gain);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.setTargetAtTime(0.16, t, 0.15);
    src.connect(f).connect(am).connect(g).connect(this.fx);
    src.start(t); lfo.start(t);
    src.onended = () => lfo.stop();
    this.whirl = { src, g };
  }

  /** Suelta la piedra: un silbido corto que se aleja. */
  lanzar(): void {
    this.honda(false);
    if (!this.live) return;
    const ac = this.ac!, t = ac.currentTime;
    const g = this.burst(t, 0.45, 'bandpass', 1800, 2, 0.22, 0.02);
    void g;
  }

  /** La piedra que pega: en el blanco suena hueco y fuerte; en la tierra, apagado. */
  piedra(hit: boolean): void {
    if (!this.live) return;
    const t = this.ac!.currentTime;
    if (hit) {
      this.tone(t, 0.35, 'sine', 160, 55, 0.7);
      this.burst(t, 0.2, 'lowpass', 700, 1, 0.5);
    } else {
      this.burst(t, 0.14, 'lowpass', 600, 1, 0.35);
    }
  }

  /** El gigante cae a tierra (1 S 17:49): un golpe grave y largo. */
  caida(): void {
    if (!this.live) return;
    const t = this.ac!.currentTime;
    this.tone(t, 0.9, 'sine', 70, 32, 0.9);
    this.burst(t, 0.8, 'lowpass', 300, 0.8, 0.7, 0.02);
  }

  setMood(m: Mood): void {
    if (m === this.mood) return;
    this.mood = m;
    // Corta la frase en curso: el clima nuevo entra después de una pausa y no a mitad de una melodía.
    this.phraseLeft = 0;
    if (!this.ac) return;
    const target = m === 'silencio' ? 0 : MOODS[m].drone;
    this.droneGain.gain.setTargetAtTime(target, this.ac.currentTime, 1.2);
  }

  // ---------- Sonidos ----------

  /** Bordón: dos voces graves (Re y La) con un filtro que respira despacio. */
  private startDrone(): void {
    const ac = this.ac!;
    this.droneGain = ac.createGain();
    this.droneGain.gain.value = 0;
    this.droneGain.gain.setTargetAtTime(this.mood === 'silencio' ? 0 : MOODS[this.mood].drone, ac.currentTime, 2);
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 420;
    const lfo = ac.createOscillator(), lfoAmt = ac.createGain();
    lfo.frequency.value = 0.07;
    lfoAmt.gain.value = 160;
    lfo.connect(lfoAmt).connect(lp.frequency);
    lfo.start();
    for (const [f, det] of [[D2, -4], [D2, 5], [D2 * 1.5, 0]] as const) {
      const o = ac.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.detune.value = det;
      o.connect(lp);
      o.start();
    }
    lp.connect(this.droneGain);
    this.droneGain.connect(this.master);
    this.droneGain.connect(this.wet);
  }

  /** Cuerda pulsada (Karplus-Strong): se calcula una vez por nota y se guarda. */
  private pluckBuffer(freq: number): AudioBuffer {
    const key = Math.round(freq * 100);
    const hit = this.buffers.get(key);
    if (hit) return hit;
    const ac = this.ac!, sr = ac.sampleRate, len = Math.floor(sr * 2.4);
    const buf = ac.createBuffer(1, len, sr), out = buf.getChannelData(0);
    const n = Math.max(2, Math.round(sr / freq)), ring = new Float32Array(n);
    for (let i = 0; i < n; i++) ring[i] = Math.random() * 2 - 1;
    let p = 0;
    for (let i = 0; i < len; i++) {
      const a = ring[p], b = ring[(p + 1) % n];
      ring[p] = (a + b) * 0.5 * 0.9965;
      out[i] = a;
      p = (p + 1) % n;
    }
    this.buffers.set(key, buf);
    return buf;
  }

  private pluck(freq: number, t: number, vel: number): void {
    const ac = this.ac!, src = ac.createBufferSource(), g = ac.createGain(), pan = ac.createStereoPanner();
    src.buffer = this.pluckBuffer(freq);
    g.gain.value = vel;
    pan.pan.value = (Math.random() - 0.5) * 0.5;
    src.connect(g).connect(pan);
    pan.connect(this.master);
    pan.connect(this.wet);
    src.start(t);
  }

  /** Pandero (tof): golpe grave con un poco de parche. */
  private drum(t: number, vel: number): void {
    const ac = this.ac!;
    const o = ac.createOscillator(), g = ac.createGain();
    o.frequency.setValueAtTime(110, t);
    o.frequency.exponentialRampToValueAtTime(48, t + 0.22);
    g.gain.setValueAtTime(vel, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + 0.4);
    const n = ac.createBufferSource(), ng = ac.createGain(), bp = ac.createBiquadFilter();
    n.buffer = this.noise;
    bp.type = 'bandpass';
    bp.frequency.value = 900;
    ng.gain.setValueAtTime(vel * 0.35, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    n.connect(bp).connect(ng).connect(this.master);
    n.start(t);
    n.stop(t + 0.15);
  }

  /** Grito de guerra lejano de un ejército (1 S 17:20): muchas voces, como un rugido que sube y baja. */
  grito(): void {
    const ac = this.ac;
    if (!ac || this.muted) return;
    const t = ac.currentTime + 0.05, len = 2.8;
    const src = ac.createBufferSource(), buf = ac.createBuffer(1, Math.floor(ac.sampleRate * len), ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    src.buffer = buf;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(0.5, t + 0.5);
    g.gain.setValueAtTime(0.5, t + 1.3);
    g.gain.exponentialRampToValueAtTime(0.001, t + len);
    // Dos formantes de voz ("aaa") que suben un poco de tono, como un grito.
    for (const [f0, q] of [[620, 6], [1150, 8]] as const) {
      const bp = ac.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = q;
      bp.frequency.setValueAtTime(f0 * 0.85, t);
      bp.frequency.linearRampToValueAtTime(f0 * 1.1, t + 0.9);
      bp.frequency.linearRampToValueAtTime(f0, t + len);
      src.connect(bp).connect(g);
    }
    g.connect(this.master);
    g.connect(this.wet);
    src.start(t);
    for (let i = 0; i < 3; i++) this.drum(t + 0.3 + i * 0.36, 0.3);
  }

  // ---------- Composición ----------

  /** Programa las notas de los próximos instantes. */
  private tick(): void {
    const ac = this.ac;
    if (!ac || ac.state !== 'running' || this.mood === 'silencio') { if (ac) this.next = Math.max(this.next, ac.currentTime + 0.1); return; }
    const m = MOODS[this.mood];
    while (this.next < ac.currentTime + 0.6) {
      const t = this.next;
      if (m.drum) {
        // Ritmo de 3 + 3 + 2.
        const s = this.step % 8;
        if (s === 0 || s === 3 || s === 6) this.drum(t, s === 0 ? 0.32 : 0.2);
      }
      this.melody(t, m);
      this.step++;
      this.next += m.beat;
    }
  }

  private melody(t: number, m: MoodDef): void {
    if (this.phraseLeft <= 0) {
      // Silencio entre frases; la frase siguiente empieza cerca del centro.
      if (Math.random() < 0.35) { this.phraseLeft = 5 + Math.floor(Math.random() * 6); this.deg = 4 + Math.floor(Math.random() * 4); }
      return;
    }
    if (Math.random() < m.rest) return;
    // Paso cortito por la escala, casi siempre de a grado; al final de la frase, vuelve a Re.
    const last = this.phraseLeft === 1;
    const r = Math.random();
    this.deg += r < 0.4 ? -1 : r < 0.8 ? 1 : r < 0.9 ? -2 : 2;
    this.deg = Math.max(2, Math.min(m.scale.length - 1, this.deg));
    const deg = last ? (this.deg > 8 ? 7 : 0) : this.deg;
    const f = D2 * 2 * Math.pow(2, m.scale[deg] / 12);
    this.pluck(f, t, 0.22 + Math.random() * 0.08);
    // A veces, una quinta abajo (como al rasguear la lira).
    if (last || Math.random() < 0.15) this.pluck(f / 1.5, t + 0.02, 0.12);
    this.phraseLeft--;
  }

  private impulse(secs: number): AudioBuffer {
    const ac = this.ac!, len = Math.floor(ac.sampleRate * secs), buf = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    }
    return buf;
  }

  private makeNoise(secs = 0.2): AudioBuffer {
    const ac = this.ac!, buf = ac.createBuffer(1, Math.floor(ac.sampleRate * secs), ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  /** Para las pruebas. */
  get state(): string { return this.ac ? `${this.ac.state}/${this.mood}/${this.muted ? 'mute' : 'on'}` : 'off'; }

  dispose(): void { window.clearInterval(this.timer); void this.ac?.close(); }
}

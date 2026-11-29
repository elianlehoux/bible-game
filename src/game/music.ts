// Música de fondo hecha en el navegador (Web Audio), sin archivos ni licencias: una lira (el kinor
// que tocaba David, 1 S 16:23) sobre un bordón grave, y un pandero en los momentos de tensión.
// No pretende ser música "auténtica" de la época, que no se conoce; usa modos antiguos (dórico y
// frigio) que suenan a esa región. Se genera con pocas notas por segundo para no cargar el teléfono.

export type Mood = 'campo' | 'camino' | 'tension' | 'silencio';

const KEY = 'honda.musica';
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
  private buffers = new Map<number, AudioBuffer>();
  private noise!: AudioBuffer;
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
    try { off = localStorage.getItem(KEY) === 'off'; } catch { /* sin almacenamiento */ }
    this.muted = off;
  }

  /** Se llama con un toque del jugador (los navegadores no dejan sonar antes). */
  start(): void {
    if (this.ac) { if (this.ac.state === 'suspended') void this.ac.resume(); return; }
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ac = (this.ac = new Ctor());
    this.master = ac.createGain();
    this.master.gain.value = this.muted ? 0 : 0.55;
    this.master.connect(ac.destination);
    // Eco suave, como de valle.
    const rev = ac.createConvolver();
    rev.buffer = this.impulse(2.4);
    this.wet = ac.createGain();
    this.wet.gain.value = 0.32;
    this.wet.connect(rev).connect(this.master);
    this.noise = this.makeNoise();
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
    if (this.ac) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.55, this.ac.currentTime, 0.2);
    return this.muted;
  }

  setMood(m: Mood): void {
    if (m === this.mood) return;
    this.mood = m;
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

  private makeNoise(): AudioBuffer {
    const ac = this.ac!, buf = ac.createBuffer(1, Math.floor(ac.sampleRate * 0.2), ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  /** Para las pruebas. */
  get state(): string { return this.ac ? `${this.ac.state}/${this.mood}/${this.muted ? 'mute' : 'on'}` : 'off'; }

  dispose(): void { window.clearInterval(this.timer); void this.ac?.close(); }
}

import type { WebGLRenderer } from 'three';

/**
 * Medidor de rendimiento en pantalla (solo con `?perf` en la URL).
 * Muestra fps (promedio de 1 s), ms por cuadro, draw calls, triángulos, geometrías, texturas y la proporción de
 * píxeles. No crea objetos en cada cuadro: junta números y actualiza el texto dos veces por segundo.
 */
export class PerfMeter {
  private el: HTMLPreElement;
  private frames = 0;
  private acc = 0;
  private work = 0;
  private textT = 0;
  private fps = 0;
  private ms = 0;
  /** Lo último medido, para leerlo desde la consola o el recorrido automático. */
  readonly last = { fps: 0, ms: 0, calls: 0, tris: 0, geos: 0, texs: 0, ratio: 1 };

  constructor(private renderer: WebGLRenderer) {
    this.el = document.createElement('pre');
    this.el.className = 'perf';
    document.body.append(this.el);
  }

  /** `dt`: segundos reales desde el cuadro anterior; `workMs`: lo que tardó actualizar y dibujar. */
  frame(dt: number, workMs: number): void {
    this.frames++;
    this.acc += dt;
    this.work += workMs;
    if (this.acc >= 1) {
      this.fps = this.frames / this.acc;
      this.ms = this.work / this.frames;
      this.frames = 0; this.acc = 0; this.work = 0;
    }
    if ((this.textT += dt) < 0.5) return;
    this.textT = 0;
    const info = this.renderer.info, L = this.last;
    L.fps = Math.round(this.fps); L.ms = +this.ms.toFixed(1);
    L.calls = info.render.calls; L.tris = info.render.triangles;
    L.geos = info.memory.geometries; L.texs = info.memory.textures;
    L.ratio = +this.renderer.getPixelRatio().toFixed(2);
    this.el.textContent =
      `${L.fps} fps · ${L.ms} ms\n${L.calls} draws · ${(L.tris / 1000).toFixed(1)}k tri\n` +
      `${L.geos} geo · ${L.texs} tex · x${L.ratio}`;
  }
}

/**
 * Llamadas diferidas en tiempo de juego (no en tiempo real como `setTimeout`):
 * respetan la cámara lenta, se detienen si el juego no avanza y se pueden medir en el recorrido automático.
 */
export class Later {
  private items: { t: number; fn: () => void }[] = [];

  /** Llama a `fn` dentro de `secs` segundos de juego. */
  add(secs: number, fn: () => void): void {
    this.items.push({ t: secs, fn });
  }

  update(dt: number): void {
    // Hacia atrás: una llamada puede agregar otra sin desordenar el recorrido.
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.t -= dt;
      if (it.t <= 0) {
        this.items.splice(i, 1);
        it.fn();
      }
    }
  }

  clear(): void {
    this.items.length = 0;
  }
}

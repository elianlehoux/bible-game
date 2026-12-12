/**
 * Lista que se vuelve a llenar en cada cuadro sin crear objetos nuevos: `begin()` la vacía y `next()` devuelve un
 * objeto reutilizado (o lo crea la primera vez) para que el llamador le escriba los campos.
 */
export class Reuse<T> {
  private pool: T[] = [];
  /** Lo armado en este cuadro. Se puede recorrer y pasar como arreglo común. */
  readonly list: T[] = [];

  constructor(private make: () => T) {}

  begin(): T[] {
    this.list.length = 0;
    return this.list;
  }

  next(): T {
    const i = this.list.length;
    const it = this.pool[i] ?? (this.pool[i] = this.make());
    this.list.push(it);
    return it;
  }
}

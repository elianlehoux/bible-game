import * as THREE from 'three';
import { H } from '../world/ground';
import { createCamino, px, LOMA, Z_START, Z_END, type Camino } from '../world/camino';
import { DAVID_CARGA } from '../content/comun';
import { DIALOGOS as D, ENTRADA, MISIONES, RELATO, ZONAS } from '../content/nivel3';
import type { Point } from '../world/ground';
import type { BotHint, CamShot, Level, LevelCtx, LevelDef, Target } from './types';

type Stage = 'camino' | 'mirador' | 'grito' | 'corre' | 'fin';

export const nivel3: LevelDef = {
  n: 3,
  titulo: 'Camino al valle de Ela',
  ref: '1 Samuel 17:1–21',
  resumen: 'Baja de madrugada de los montes de Judá con la carga para tus hermanos. En el camino se cuenta lo que pasa en el valle de Ela.',
  entrada: ENTRADA,
  create: (ctx) => new Viaje(ctx),
};

/**
 * El viaje: caminar de Belén a Ela mientras el narrador cuenta la historia. En la loma David se
 * detiene a mirar el valle mientras termina el relato; después se oye el grito de guerra, los dos
 * ejércitos salen a formar y David baja al campamento.
 */
class Viaje implements Level {
  world: Camino;
  start = { x: px(Z_START), z: Z_START, yaw: Math.PI };
  look = DAVID_CARGA;

  private stage: Stage = 'camino';
  private tramo = 0;
  private formar = 0;
  private endT = -1;
  private shot: CamShot = { pos: new THREE.Vector3(), look: new THREE.Vector3(), rate: 1.2 };

  constructor(private ctx: LevelCtx) {
    this.world = createCamino(ctx.lowEnd);
  }

  begin(): void {
    this.ctx.player.speed = 0.95;
    this.ctx.hud.area(ZONAS.camino.nombre, ZONAS.camino.sub);
    this.ctx.quest(MISIONES.camino);
  }

  targets(): Target[] { return []; }
  interact(): void { /* nada con qué interactuar */ }
  canMove(): boolean { return this.stage !== 'mirador' && this.stage !== 'grito' && this.endT < 0; }

  camera(): CamShot | null {
    const pl = this.ctx.player, y = H(pl.x, pl.z);
    if (this.stage === 'mirador' || this.stage === 'grito' || this.endT >= 0) {
      // Desde atrás y arriba de David: el valle, los dos campamentos y los ejércitos formando.
      this.shot.pos.set(pl.x + 2.5, y + 6, pl.z + 9);
      this.shot.look.set(px(-268), H(px(-268), -268) + 2, -268);
      this.shot.rate = 1.2;
      return this.shot;
    }
    return null;
  }

  update(dt: number): void {
    const pl = this.ctx.player;
    // El relato avanza con el camino.
    while (this.tramo < RELATO.length && pl.z < RELATO[this.tramo].z) this.ctx.hud.relato(RELATO[this.tramo++].lineas);

    if (this.stage === 'camino' && pl.z < LOMA) {
      // En la loma: David se detiene y se ve el valle mientras termina el relato.
      this.stage = 'mirador';
      this.ctx.hud.area(ZONAS.loma.nombre, ZONAS.loma.sub);
    }
    if (this.stage === 'mirador' && !this.ctx.hud.relatoBusy && !this.ctx.dialog.open) {
      // Se oye el grito de guerra (1 S 17:20).
      this.stage = 'grito';
      this.ctx.shake(0.3);
      this.ctx.mood('tension');
      this.ctx.grito();
      this.ctx.dialog.say(D.grito, () => {
        this.stage = 'corre';
        this.ctx.quest(MISIONES.corre);
        this.ctx.player.speed = 1.15;
      });
    }
    if (this.stage === 'grito' || this.stage === 'corre') {
      this.formar = Math.min(1, this.formar + dt / 6);
      this.world.formar(this.formar);
    }
    if (this.stage === 'corre' && pl.z < Z_END) {
      this.stage = 'fin';
      this.endT = 0;
    }
    if (this.endT >= 0 && (this.endT += dt) > 2.8) { this.endT = -2; this.ctx.complete(); }
  }

  private ahead: Point = { x: 0, z: 0 };

  /** Recorrido automático: seguir el camino hacia el norte (no hay flecha guía: el camino es la guía). */
  bot(): BotHint | null {
    const z = this.ctx.player.z - 10;
    this.ahead.x = px(z);
    this.ahead.z = z;
    return { go: this.ahead };
  }

  debug() {
    return { stage: this.stage, tramo: this.tramo, relato: this.ctx.hud.relatoBusy, formar: this.formar, loma: LOMA, end: Z_END };
  }
}

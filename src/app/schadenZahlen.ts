/**
 * Schadenszahlen: Jeder Schaden erscheint als kleine Zahl neben dem getroffenen Panzer, steigt
 * langsam auf und verblasst. Treffer am selben Panzer kurz hintereinander (Splitter, Flammen,
 * Wolken) werden zu einer Zahl zusammengezählt.
 *
 * Liegt außerhalb von sim/ und geht nicht in die Prüfsumme. Die Zeit läuft über die Ticks der Welt,
 * in der Pause bleiben die Zahlen also stehen.
 */
import type { Statistik } from './statistik';
import type { Tank } from '../sim/tank';
import type { Match } from '../sim/turn';
import type { Cause, World } from '../sim/world';

/** Treffer innerhalb dieser Ticks nach dem letzten werden zur selben Zahl addiert. */
export const ZAHL_SAMMELN = 30;
/** So lange bleibt eine Zahl nach ihrem letzten Treffer sichtbar, in Ticks. */
export const ZAHL_DAUER = 90;

export interface SchadenZahl {
  tankId: number;
  wert: number;
  /** Tick des ersten und des letzten Treffers. */
  start: number;
  zuletzt: number;
}

export class SchadenZahlen {
  zahlen: SchadenZahl[] = [];

  constructor(private readonly world: World) {}

  damage(_cause: Cause, target: Tank, loss: number): void {
    if (loss <= 0) return;
    const tick = this.world.tick;
    const z = this.zahlen.find((s) => s.tankId === target.id && tick - s.zuletzt <= ZAHL_SAMMELN);
    if (z) {
      z.wert += loss;
      z.zuletzt = tick;
    } else this.zahlen.push({ tankId: target.id, wert: loss, start: tick, zuletzt: tick });
  }

  /** Die Zahlen, die gerade zu sehen sind (alte werden dabei weggeräumt). */
  sichtbar(): SchadenZahl[] {
    const tick = this.world.tick;
    this.zahlen = this.zahlen.filter((z) => tick - z.zuletzt < ZAHL_DAUER);
    return this.zahlen;
  }
}

/** Hängt Statistik und Schadenszahlen zugleich als Beobachter an die Welt des Matches. */
export function beobachte(m: Match, statistik: Statistik): SchadenZahlen {
  const zahlen = new SchadenZahlen(m.world);
  m.world.observer = {
    shot: (id) => statistik.shot(id),
    damage: (cause, target, loss) => {
      statistik.damage(cause, target, loss);
      zahlen.damage(cause, target, loss);
    },
  };
  return zahlen;
}

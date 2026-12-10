/**
 * Schadenszahlen: Jeder einzelne Schaden erscheint als eigene kleine Zahl neben dem getroffenen
 * Panzer, steigt langsam auf und verblasst. Damit sich Treffer kurz hintereinander (Splitter,
 * Flammen, Wolken) nicht überdecken, bekommt jede neue Zahl eine freie Reihe etwas höher.
 *
 * Liegt außerhalb von sim/ und geht nicht in die Prüfsumme. Die Zeit läuft über die Ticks der Welt,
 * in der Pause bleiben die Zahlen also stehen.
 */
import type { Statistik } from './statistik';
import type { Tank } from '../sim/tank';
import type { Match } from '../sim/turn';
import type { Cause, World } from '../sim/world';

/** So lange bleibt eine Zahl sichtbar, in Ticks. */
export const ZAHL_DAUER = 90;
/** So viele Reihen übereinander gibt es je Panzer. */
export const ZAHL_REIHEN = 4;
/** Eine Reihe gilt als belegt, solange ihre Zahl jünger als so viele Ticks ist. */
export const ZAHL_BELEGT = 24;

export interface SchadenZahl {
  tankId: number;
  wert: number;
  /** Tick des Treffers. */
  start: number;
  /** Reihe 0 bis ZAHL_REIHEN - 1: die Zahl beginnt so viele Zeilen höher. */
  reihe: number;
}

export class SchadenZahlen {
  zahlen: SchadenZahl[] = [];

  constructor(private readonly world: World) {}

  damage(_cause: Cause, target: Tank, loss: number): void {
    if (loss <= 0) return;
    const tick = this.world.tick;
    const belegt = this.zahlen
      .filter((s) => s.tankId === target.id && tick - s.start < ZAHL_BELEGT)
      .map((s) => s.reihe);
    let reihe = 0;
    while (reihe < ZAHL_REIHEN && belegt.includes(reihe)) reihe++;
    if (reihe === ZAHL_REIHEN) reihe = belegt.length % ZAHL_REIHEN;
    this.zahlen.push({ tankId: target.id, wert: loss, start: tick, reihe });
  }

  /** Die Zahlen, die gerade zu sehen sind (alte werden dabei weggeräumt). */
  sichtbar(): SchadenZahl[] {
    const tick = this.world.tick;
    this.zahlen = this.zahlen.filter((z) => tick - z.start < ZAHL_DAUER);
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

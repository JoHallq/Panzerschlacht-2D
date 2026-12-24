/**
 * Schadenszahlen: Jeder einzelne Schaden erscheint als eigene kleine Zahl neben dem getroffenen
 * Panzer, steigt langsam auf und verblasst. Damit sich Treffer kurz hintereinander (Splitter,
 * Flammen, Wolken) nicht überdecken, bekommt jede neue Zahl eine freie Reihe etwas höher.
 *
 * Liegt außerhalb von sim/ und geht nicht in die Prüfsumme. Die Zeit läuft über die Ticks der Welt,
 * in der Pause bleiben die Zahlen also stehen.
 *
 * Holt ein Panzer eine Kiste, erscheint ihr Inhalt genauso, als Text in Cyan (+Waffe, +Item, +Rüstung).
 */
import { TEXTE } from '../i18n/de';
import { TECHTREE_TEXTE } from '../i18n/techtree';
import type { KistenInhalt } from '../sim/kisten';
import { weapon } from '../sim/weapons';
import { BossAnzeige } from './bossAnzeige';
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
  /** Inhalt einer Kiste statt einer Schadenszahl. */
  text?: string;
  /** Der Treffer war ein Krit (Tech-Tree): Text „KRIT n“, andere Farbe. */
  krit?: boolean;
  /** Tick des Treffers. */
  start: number;
  /** Reihe 0 bis ZAHL_REIHEN - 1: die Zahl beginnt so viele Zeilen höher. */
  reihe: number;
}

export class SchadenZahlen {
  zahlen: SchadenZahl[] = [];
  /** Schriftzüge, Schildblitz und Auftritt der Boss-Panzer (Etappe 4, Welle 3). */
  readonly boss = new BossAnzeige();

  private readonly world: World;

  constructor(match: Match) {
    this.world = match.world;
  }

  damage(_cause: Cause, target: Tank, loss: number, krit = false): void {
    if (loss > 0)
      this.neu(target.id, loss, krit ? `${TECHTREE_TEXTE.krit} ${loss}` : undefined, krit);
  }

  /** Inhalt einer geholten Kiste, ein Teil pro Zeile. */
  kiste(tankId: number, inhalt: readonly KistenInhalt[]): void {
    for (const teil of inhalt) this.neu(tankId, 0, kistenText(teil));
  }

  private neu(tankId: number, wert: number, text?: string, krit = false): void {
    const tick = this.world.tick;
    const belegt = this.zahlen
      .filter((s) => s.tankId === tankId && tick - s.start < ZAHL_BELEGT)
      .map((s) => s.reihe);
    let reihe = 0;
    while (reihe < ZAHL_REIHEN && belegt.includes(reihe)) reihe++;
    if (reihe === ZAHL_REIHEN) reihe = belegt.length % ZAHL_REIHEN;
    this.zahlen.push({
      tankId,
      wert,
      start: tick,
      reihe,
      ...(text ? { text } : {}),
      ...(krit ? { krit } : {}),
    });
  }

  /** Die Zahlen, die gerade zu sehen sind (alte werden dabei weggeräumt). */
  sichtbar(): SchadenZahl[] {
    const tick = this.world.tick;
    this.zahlen = this.zahlen.filter((z) => tick - z.start < ZAHL_DAUER);
    return this.zahlen;
  }
}

/** Anzeige eines Kisten-Teils: „+Kanonenkugel“, „+Schild“, „+40 RÜSTUNG“. */
export function kistenText(teil: KistenInhalt): string {
  if (teil.art === 'waffe') return `+${weapon(teil.id).name}`;
  if (teil.art === 'item') return `+${TEXTE.items[teil.id] ?? ''}`;
  return `+${teil.menge} ${TEXTE.ruestung}`;
}

/** Hängt Statistik und Schadenszahlen zugleich als Beobachter an die Welt des Matches. */
export function beobachte(m: Match, statistik: Statistik): SchadenZahlen {
  const zahlen = new SchadenZahlen(m);
  if (m.world.tanks.some((t) => t.boss)) zahlen.boss.auftrittStart = performance.now();
  m.world.observer = {
    shot: (id) => statistik.shot(id),
    damage: (cause, target, loss, krit) => {
      statistik.damage(cause, target, loss);
      zahlen.damage(cause, target, loss, krit);
    },
    kiste: (id, inhalt) => zahlen.kiste(id, inhalt),
    trickshot: (id, arten, target, loss) => statistik.trickshot(id, arten, target, loss),
    boss: (id, ereignis, _ziel, info) => zahlen.boss.ereignis(id, ereignis, m.world.tick, info),
  };
  return zahlen;
}

/**
 * Match-Statistik für den Ergebnis-Bildschirm: Schüsse, Treffer, Schaden ausgeteilt und eingesteckt.
 *
 * Liegt außerhalb von sim/ und geht nicht in die Prüfsumme. Sie beobachtet das Match nach jedem
 * Tick: Zu Beginn jedes Zugs merkt sie sich Leben plus Rüstung aller Panzer, am Ende des Auflösens
 * rechnet sie den Verlust aus. Aller Schaden eines Zugs gehört dem Schützen, auch die Explosion
 * zerstörter Panzer. Schaden am eigenen Team zählt nicht als ausgeteilt, aber als eingesteckt.
 */
import type { Tank } from '../sim/tank';
import type { Match, Phase } from '../sim/turn';

export interface PanzerStatistik {
  schuesse: number;
  /** Schüsse, die einem Gegner Schaden gemacht haben. */
  treffer: number;
  ausgeteilt: number;
  eingesteckt: number;
}

function bestand(t: Tank): number {
  return Math.max(0, t.hp) + t.armor;
}

export class Statistik {
  readonly werte = new Map<number, PanzerStatistik>();
  private phase: Phase;
  private current: number;
  /** Leben plus Rüstung je Panzer zu Beginn des Zugs. */
  private vorher = new Map<number, number>();
  private schuetze = -1;
  private schuesseBeiZugbeginn: number;

  constructor(match: Match) {
    for (const t of match.world.tanks) {
      this.werte.set(t.id, { schuesse: 0, treffer: 0, ausgeteilt: 0, eingesteckt: 0 });
    }
    this.phase = match.phase;
    this.current = match.current;
    this.schuesseBeiZugbeginn = match.world.shotsFired;
    this.merken(match);
  }

  von(id: number): PanzerStatistik {
    return this.werte.get(id) ?? { schuesse: 0, treffer: 0, ausgeteilt: 0, eingesteckt: 0 };
  }

  /** Nach jedem Tick aufrufen. */
  beobachte(match: Match): void {
    const alt = this.phase;
    const neu = match.phase;
    if (alt === 'plan' && neu !== 'plan') {
      this.schuetze = this.current;
      if (match.world.shotsFired > this.schuesseBeiZugbeginn) this.von(this.current).schuesse++;
    }
    if (alt !== 'plan' && neu !== 'resolve' && this.schuetze >= 0) {
      this.auswerten(match);
      this.schuetze = -1;
    }
    if (neu === 'plan' && (alt !== 'plan' || match.current !== this.current)) {
      this.schuesseBeiZugbeginn = match.world.shotsFired;
      this.merken(match);
    }
    this.phase = neu;
    this.current = match.current;
  }

  private merken(match: Match): void {
    for (const t of match.world.tanks) this.vorher.set(t.id, bestand(t));
  }

  private auswerten(match: Match): void {
    const tanks = match.world.tanks;
    const schuetze = tanks.find((t) => t.id === this.schuetze);
    let gegnerSchaden = 0;
    for (const t of tanks) {
      const verlust = (this.vorher.get(t.id) ?? bestand(t)) - bestand(t);
      if (verlust <= 0) continue;
      this.von(t.id).eingesteckt += verlust;
      if (schuetze && t.team !== schuetze.team) gegnerSchaden += verlust;
    }
    if (schuetze && gegnerSchaden > 0) {
      const s = this.von(schuetze.id);
      s.ausgeteilt += gegnerSchaden;
      s.treffer++;
    }
  }
}

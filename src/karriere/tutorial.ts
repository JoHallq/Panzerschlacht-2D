/**
 * Tutorial der ersten Mission (4.6): Hinweise nach Schritten, die auf die Eingabe des Spielers
 * reagieren. Jeder Schritt gilt als gemacht, sobald sich der passende Wert gegenüber dem Moment
 * ändert, in dem der Schritt an die Reihe kam (Winkel, Kraft, Waffe, Position) oder der erste
 * Schuss gefallen ist. Kein Zwang: Der Spieler kann jederzeit einfach spielen; die Hinweise lesen
 * nur mit und verschwinden, wenn der Schritt gemacht ist.
 */
import type { Statistik } from '../app/statistik';
import type { Match } from '../sim/turn';
import { FP_ONE } from '../sim/fixed';
import type { Spieler } from '../ui/spieler';

export const TUTORIAL_SCHRITTE = ['zielen', 'kraft', 'feuer', 'waffe', 'fahren', 'wind'] as const;
export type TutorialSchritt = (typeof TUTORIAL_SCHRITTE)[number];

/** Was der Spieler gerade eingestellt hat; Positionen in Pixeln. */
export interface TutorialStand {
  winkel: number;
  kraft: number;
  x: number;
  waffe: number;
  /** Eigene Schüsse seit Matchbeginn. */
  schuesse: number;
  tick: number;
  /** Plant der Spieler gerade (nur dann zählt Eingabe)? */
  ichDran: boolean;
}

/** Mindeständerung in Grad, Prozent und Pixeln, damit ein Schritt als gemacht gilt. */
export const MIN_WINKEL = 3;
export const MIN_KRAFT = 3;
export const MIN_FAHREN = 10;
/** Wie lange der Wind-Hinweis steht, in Ticks (10 s), wenn der Spieler nicht vorher schießt. */
export const WIND_DAUER = 600;

export class Tutorial {
  private index = 0;
  private basis: TutorialStand | null = null;

  /** Der Schritt, dessen Hinweis gerade steht; null, wenn alle gemacht sind. */
  schritt(): TutorialSchritt | null {
    return TUTORIAL_SCHRITTE[this.index] ?? null;
  }
  /** Zahl der gemachten Schritte. */
  erledigt(): number {
    return this.index;
  }

  /** Mit dem neuen Stand des Spielers abgleichen; geht auch mehrere Schritte auf einmal weiter. */
  aktualisiere(s: TutorialStand): void {
    for (let i = 0; i < TUTORIAL_SCHRITTE.length; i++) {
      const schritt = this.schritt();
      if (!schritt) return;
      if (schritt !== 'feuer' && !s.ichDran) return;
      this.basis ??= { ...s };
      if (!this.gemacht(schritt, s, this.basis)) return;
      this.index++;
      this.basis = null;
    }
  }

  private gemacht(schritt: TutorialSchritt, s: TutorialStand, b: TutorialStand): boolean {
    switch (schritt) {
      case 'zielen':
        return Math.abs(s.winkel - b.winkel) >= MIN_WINKEL;
      case 'kraft':
        return Math.abs(s.kraft - b.kraft) >= MIN_KRAFT;
      case 'feuer':
        return s.schuesse > 0;
      case 'waffe':
        return s.waffe !== b.waffe;
      case 'fahren':
        return Math.abs(s.x - b.x) >= MIN_FAHREN;
      case 'wind':
        return s.tick - b.tick >= WIND_DAUER || s.schuesse > b.schuesse;
    }
  }
}

/** Der Stand des lokalen Spielers aus dem laufenden Match. */
export function tutorialStand(match: Match, spieler: Spieler, statistik: Statistik): TutorialStand {
  const id = spieler.lokal;
  const z = spieler.zielVon(id);
  const t = match.world.tank(id)!;
  return {
    winkel: z.winkel,
    kraft: z.kraft,
    x: t.x / FP_ONE,
    waffe: spieler.waffeVon(id),
    schuesse: statistik.von(id).schuesse,
    tick: match.world.tick,
    ichDran: match.isActive(id) && match.phase === 'plan',
  };
}

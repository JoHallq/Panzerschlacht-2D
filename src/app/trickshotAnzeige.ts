/**
 * Zustand der Trickshot-Schriftzüge (4.7): Welche Art ist seit wann zu sehen? Liegt außerhalb von
 * sim/ und geht nicht in die Prüfsumme. Die Zeit läuft über die Ticks der Welt, in der Pause
 * bleiben die Schriftzüge also stehen.
 */
import type { TrickArt } from '../sim/trickshot';

/** So lange bleibt ein Schriftzug sichtbar, in Ticks. */
export const TRICK_DAUER = 110;
/** So viele Schriftzüge stehen höchstens zugleich untereinander. */
export const TRICK_MAX = 4;

export interface TrickEintrag {
  art: TrickArt;
  start: number;
}

export class TrickshotAnzeige {
  eintraege: TrickEintrag[] = [];

  neu(arten: readonly TrickArt[], tick: number): void {
    for (const art of arten) this.eintraege.push({ art, start: tick });
  }

  /** Die Schriftzüge, die gerade zu sehen sind (alte werden weggeräumt), die neuesten höchstens TRICK_MAX. */
  sichtbar(tick: number): TrickEintrag[] {
    this.eintraege = this.eintraege.filter((e) => tick - e.start < TRICK_DAUER);
    return this.eintraege.slice(-TRICK_MAX);
  }
}

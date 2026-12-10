/**
 * Vorläufig bis 2.8: Die Leiste unten zeigt fünf Plätze; mit Q und E blättert man seitenweise
 * durch alle Waffen, damit sich jede neue Waffe ausprobieren lässt. Danach ersetzen die
 * gezogenen Einmal-Waffen diese Seiten.
 */
import { WEAPONS } from '../sim/weapons';

export const PLAETZE = 5;
let seite = 0;

export function seitenAnzahl(): number {
  return Math.ceil(WEAPONS.length / PLAETZE);
}

export function aktuelleSeite(): number {
  return seite;
}

export function blaettern(richtung: number): void {
  const n = seitenAnzahl();
  seite = (((seite + richtung) % n) + n) % n;
}

/** Waffen-ids der Plätze auf der aktuellen Seite (die letzte Seite kann kürzer sein). */
export function sichtbareWaffen(): number[] {
  return WEAPONS.slice(seite * PLAETZE, (seite + 1) * PLAETZE).map((w) => w.id);
}

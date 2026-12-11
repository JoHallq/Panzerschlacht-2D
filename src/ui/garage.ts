/**
 * Der Bildschirm „Garage“ (4.5): hält das Aussehen, setzt Klicks und Tasten in Änderungen um und
 * speichert sofort ins Profil. Layout und Zeichnen: render/garage.ts.
 */
import { AUSSEHEN_FELDER, bereinigeAussehen, schalteAussehen } from '../render/aussehen';
import { garageLayout, zeichneGarage } from '../render/garage';
import type { Knopf } from '../render/menu';
import { aktuellesProfil, sichereProfil } from '../profil/aktuell';
import type { Aussehen } from '../profil/profil';

export type GarageAktion = 'zurueck' | null;

export class Garage {
  aussehen: Aussehen;
  /** Gewählte Zeile (Index in AUSSEHEN_FELDER). */
  auswahl = 0;

  constructor(aussehen: Aussehen = aktuellesProfil().aussehen) {
    this.aussehen = bereinigeAussehen(aussehen);
  }

  knoepfe(): Knopf[] {
    return garageLayout(this.aussehen).knoepfe;
  }

  /** Eine Zeile um dir (±1) weiterschalten und gleich speichern. */
  schalte(zeile: number, dir: number): void {
    const feld = AUSSEHEN_FELDER[zeile];
    if (!feld) return;
    this.auswahl = zeile;
    this.aussehen = schalteAussehen(this.aussehen, feld, dir);
    // ins gemeinsame Profil der App (sonst überschreibt das Verbuchen nach dem Match die Wahl)
    aktuellesProfil().aussehen = { ...this.aussehen };
    sichereProfil();
  }

  klick(id: string): GarageAktion {
    if (id === 'zurueck') return 'zurueck';
    const [feld, richtung] = id.split(':');
    const zeile = AUSSEHEN_FELDER.findIndex((f) => f === feld);
    if (zeile >= 0 && (richtung === '+' || richtung === '-')) {
      this.schalte(zeile, richtung === '+' ? 1 : -1);
    }
    return null;
  }

  taste(key: string): GarageAktion {
    const n = AUSSEHEN_FELDER.length;
    if (key === 'Escape' || key === 'Enter') return 'zurueck';
    if (key === 'ArrowUp') this.auswahl = (this.auswahl + n - 1) % n;
    else if (key === 'ArrowDown') this.auswahl = (this.auswahl + 1) % n;
    else if (key === 'ArrowLeft') this.schalte(this.auswahl, -1);
    else if (key === 'ArrowRight') this.schalte(this.auswahl, 1);
    return null;
  }

  zeichne(c: CanvasRenderingContext2D, hover: string | null, jetzt: number): void {
    zeichneGarage(c, garageLayout(this.aussehen), this.aussehen, this.auswahl, hover, jetzt);
  }
}

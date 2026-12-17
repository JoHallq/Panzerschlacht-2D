/**
 * Bildschirm „Karriere“ (4.6): die Weltkarte mit Auswahl einer Mission. Liest das gemeinsame
 * Profil und startet nichts selbst: Klick und Taste geben zurück, was die App tun soll.
 */
import { MISSIONEN, STERNE_FUER_GEBIET, missionVon, type Mission } from '../karriere/missionen';
import {
  gebietOffen,
  missionOffen,
  naechsteMission,
  sterneImGebiet,
  sterneVon,
} from '../karriere/sterne';
import { aktuellesProfil } from '../profil/aktuell';
import type { Profil } from '../profil/profil';
import { karteLayout, punktKnoepfe, zeichneKarriere } from '../render/karriere';
import type { Knopf } from '../render/menu';

export type KarriereAktion = { start: Mission } | 'zurueck' | null;

export class KarriereScreen {
  private readonly layout = karteLayout();
  auswahl: Mission;

  constructor(
    private readonly profil: () => Profil = aktuellesProfil,
    auswahl?: Mission,
  ) {
    this.auswahl = auswahl ?? naechsteMission(this.profil());
  }

  private offen = (m: Mission): boolean => missionOffen(this.profil(), m);

  knoepfe(): Knopf[] {
    return [this.layout.zurueck, this.layout.starten, ...punktKnoepfe(this.offen)];
  }

  klick(id: string): KarriereAktion {
    if (id === 'zurueck') return 'zurueck';
    if (id === 'starten') return this.offen(this.auswahl) ? { start: this.auswahl } : null;
    const m = id.startsWith('m:') ? missionVon(id.slice(2)) : undefined;
    if (m && this.offen(m)) this.auswahl = m;
    return null;
  }

  taste(key: string): KarriereAktion {
    if (key === 'Escape' || key === 'Backspace') return 'zurueck';
    if (key === 'Enter') return this.klick('starten');
    const richtung =
      key === 'ArrowRight' || key === 'ArrowDown'
        ? 1
        : key === 'ArrowLeft' || key === 'ArrowUp'
          ? -1
          : 0;
    if (richtung !== 0) {
      const offene = MISSIONEN.filter(this.offen);
      const i = offene.findIndex((m) => m.id === this.auswahl.id) + richtung;
      this.auswahl = offene[Math.max(0, Math.min(offene.length - 1, i))] ?? this.auswahl;
    }
    return null;
  }

  zeichne(c: CanvasRenderingContext2D, hover: string | null): void {
    const p = this.profil();
    zeichneKarriere(
      c,
      {
        sterne: (m) => sterneVon(p, m),
        offen: this.offen,
        gebietOffen: (g) => gebietOffen(p, g),
        gebietSterne: (g) => sterneImGebiet(p, g),
        noetig: STERNE_FUER_GEBIET,
        auswahl: this.auswahl,
        muenzen: p.muenzen,
      },
      this.layout,
      hover,
    );
  }
}

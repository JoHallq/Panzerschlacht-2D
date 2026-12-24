/**
 * Bildschirm „Karriere“ (4.6): die Weltkarte mit Auswahl einer Mission. Liest das gemeinsame
 * Profil und startet nichts selbst: Klick und Taste geben zurück, was die App tun soll.
 */
import {
  GEBIETE,
  MISSIONEN,
  STERNE_FUER_GEBIET,
  missionVon,
  type Mission,
} from '../karriere/missionen';
import {
  gebietOffen,
  missionOffen,
  naechsteMission,
  sterneImGebiet,
  sterneVon,
} from '../karriere/sterne';
import { aktuellesProfil } from '../profil/aktuell';
import type { Profil } from '../profil/profil';
import { GEBIETE_SICHTBAR, karteLayout, punktKnoepfe, zeichneKarriere } from '../render/karriere';
import type { Knopf } from '../render/menu';

export type KarriereAktion = { start: Mission } | 'zurueck' | null;

/** So lange gleitet die Karte um ein Gebiet, in Millisekunden. */
export const SCHIEBE_MS = 220;
const ANSICHT_MAX = GEBIETE.length - GEBIETE_SICHTBAR;
const begrenzt = (g: number): number => Math.max(0, Math.min(ANSICHT_MAX, g));

export class KarriereScreen {
  private readonly layout = karteLayout();
  auswahl: Mission;

  /** Erstes der sichtbaren Gebiete. */
  ansicht: number;
  private vonAnsicht: number;
  private schiebeStart = -Infinity;

  constructor(
    private readonly profil: () => Profil = aktuellesProfil,
    auswahl?: Mission,
    private readonly uhr: () => number = () => performance.now(),
  ) {
    this.auswahl = auswahl ?? naechsteMission(this.profil());
    // dort öffnen, wo man gerade spielt: das Gebiet der Auswahl möglichst in der Mitte
    this.ansicht = begrenzt(this.auswahl.gebiet - 1);
    this.vonAnsicht = this.ansicht;
  }

  /** Verschiebung der Karte in Gebieten, während der Bewegung dazwischen. */
  versatz(): number {
    const p = Math.min(1, Math.max(0, (this.uhr() - this.schiebeStart) / SCHIEBE_MS));
    return this.vonAnsicht + (this.ansicht - this.vonAnsicht) * (1 - (1 - p) ** 3);
  }

  private zeige(ansicht: number): void {
    const ziel = begrenzt(ansicht);
    if (ziel === this.ansicht) return;
    this.vonAnsicht = this.versatz();
    this.ansicht = ziel;
    this.schiebeStart = this.uhr();
  }

  /** Um ein Gebiet nach links (-1) oder rechts (1), z. B. per Knopf oder Wischen. */
  schiebe(richtung: -1 | 1): void {
    this.zeige(this.ansicht + richtung);
  }

  private offen = (m: Mission): boolean => missionOffen(this.profil(), m);

  knoepfe(): Knopf[] {
    return [
      this.layout.starten,
      ...(this.ansicht > 0 ? [this.layout.links] : []),
      ...(this.ansicht < ANSICHT_MAX ? [this.layout.rechts] : []),
      ...punktKnoepfe(this.offen, this.ansicht),
    ];
  }

  klick(id: string): KarriereAktion {
    if (id === 'links' || id === 'rechts') this.schiebe(id === 'links' ? -1 : 1);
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
      // die Karte folgt der Auswahl
      const g = this.auswahl.gebiet;
      if (g < this.ansicht) this.zeige(g);
      else if (g >= this.ansicht + GEBIETE_SICHTBAR) this.zeige(g - GEBIETE_SICHTBAR + 1);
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
        versatz: this.versatz(),
        knoepfe: { links: this.ansicht > 0, rechts: this.ansicht < ANSICHT_MAX },
      },
      this.layout,
      hover,
    );
  }
}

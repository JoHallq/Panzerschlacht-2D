/**
 * Partikelsystem: fester Bestand aus wiederverwendeten Objekten. Ist er voll, fällt das älteste
 * Partikel weg (Ringpuffer). Reine Anzeige; Einheiten sind Weltpixel und Sekunden.
 */
export const PARTIKEL_MAX = 600;

export type PartikelArt =
  | 'splitter' // Erdbrocken: kleines Dreieck
  | 'truemmer' // Panzerteil: Viereck mit dunklem Rand
  | 'funke' // heller Strich in Flugrichtung
  | 'glut' // glimmender Punkt
  | 'rauch' // Polygonwolke, wächst und verblasst
  | 'oval' // großer, ovaler Lichtsplitter
  | 'blitz' // Mündungsblitz in Schussrichtung
  | 'kreuz'; // steigt auf (Kiste)

export interface Partikel {
  art: PartikelArt;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Sekunden seit dem Start; negativ = wartet noch und ist unsichtbar. */
  alter: number;
  /** Lebensdauer in Sekunden; 0 = frei. */
  dauer: number;
  groesse: number;
  /** Drehung (Bogenmaß) und Drehgeschwindigkeit. */
  dreh: number;
  drall: number;
  farbe: string;
  /** Beschleunigung nach unten (negativ: steigt). */
  schwere: number;
  /** Luftwiderstand: Anteil pro Sekunde, exponentiell. */
  reibung: number;
}

export type Vorgabe = Partial<Partikel> & Pick<Partikel, 'art' | 'x' | 'y' | 'dauer' | 'farbe'>;

/** Ist an (x, y) fester Boden? Brocken und Trümmer prallen dort ab. */
export type Boden = (x: number, y: number) => boolean;

function leer(): Partikel {
  return {
    art: 'funke',
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    alter: 0,
    dauer: 0,
    groesse: 1,
    dreh: 0,
    drall: 0,
    farbe: '#ffffff',
    schwere: 0,
    reibung: 0,
  };
}

export class Partikelsystem {
  readonly liste: readonly Partikel[];
  private naechstes = 0;

  constructor(max = PARTIKEL_MAX) {
    this.liste = Array.from({ length: max }, leer);
  }

  neu(v: Vorgabe): Partikel {
    const p = this.liste[this.naechstes]!;
    this.naechstes = (this.naechstes + 1) % this.liste.length;
    p.art = v.art;
    p.x = v.x;
    p.y = v.y;
    p.vx = v.vx ?? 0;
    p.vy = v.vy ?? 0;
    p.alter = v.alter ?? 0;
    p.dauer = v.dauer;
    p.groesse = v.groesse ?? 2;
    p.dreh = v.dreh ?? 0;
    p.drall = v.drall ?? 0;
    p.farbe = v.farbe;
    p.schwere = v.schwere ?? 0;
    p.reibung = v.reibung ?? 0;
    return p;
  }

  schritt(dt: number, boden?: Boden): void {
    for (const p of this.liste) {
      if (p.dauer <= 0) continue;
      p.alter += dt;
      if (p.alter <= 0) continue;
      if (p.alter >= p.dauer) {
        p.dauer = 0;
        continue;
      }
      const brems = p.reibung > 0 ? Math.exp(-p.reibung * dt) : 1;
      p.vx *= brems;
      p.vy = p.vy * brems + p.schwere * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.dreh += p.drall * dt;
      const faellt = p.art === 'splitter' || p.art === 'truemmer';
      if (faellt && boden && p.vy > 0 && boden(p.x, p.y + p.groesse * 0.5)) {
        // zurück über den Boden, matt abprallen und bald liegen bleiben
        p.y -= p.vy * dt;
        p.vy = p.vy > 60 ? -p.vy * 0.3 : 0;
        p.vx *= 0.5;
        p.drall *= 0.4;
      }
    }
  }

  leeren(): void {
    for (const p of this.liste) p.dauer = 0;
    this.naechstes = 0;
  }

  /** Zahl der lebenden Partikel, wahlweise nur einer Art. */
  anzahl(art?: PartikelArt): number {
    let n = 0;
    for (const p of this.liste) if (p.dauer > 0 && (!art || p.art === art)) n++;
    return n;
  }
}

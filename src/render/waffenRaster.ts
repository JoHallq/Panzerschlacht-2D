/**
 * Waffen-Raster in der Leiste unten (2.8): eine Kachel je Waffe, gleiche Waffen als eine Kachel
 * mit Zahl. Bis 7 Waffen eine Reihe in Leistenhöhe, bis 14 zwei Reihen, mehr wachsen die Reihen
 * nach oben (höchstens 3 sichtbar) und lassen sich mit dem Mausrad oder mit Q/E durchblättern.
 * Das Layout ist eine reine Funktion (testbar), gezeichnet wird getrennt.
 */
import { NEON, leuchten } from './neon';
import type { Feld } from './panel';

const SCHRIFT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

export const SPALTEN = 7;
export const ZEILEN_MAX = 3;
const LUECKE = 4;
const KACHEL_H = 28;
/** Tasten 1 bis 9 und 0 wählen die ersten zehn sichtbaren Kacheln. */
export const WAFFEN_TASTEN = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];

export interface Kachel {
  feld: Feld;
  /** Platz in der ganzen Liste der Waffen (nicht nur der sichtbaren). */
  index: number;
  /** Taste dieser Kachel („1“ bis „0“), leer ab der elften sichtbaren. */
  taste: string;
}

export interface RasterLayout {
  kacheln: Kachel[];
  /** Zeilen insgesamt und die erste sichtbare Zeile (nach dem Begrenzen). */
  zeilen: number;
  ab: number;
  sichtbar: number;
  /** Ganzes Raster samt Leiste (für den Rahmen und das Mausrad). */
  flaeche: Feld;
}

/** Zeile, in der der Platz index liegt. */
export function zeileVon(index: number): number {
  return Math.floor(index / SPALTEN);
}

/** Scroll-Wert (erste sichtbare Zeile) so begrenzen, dass Zeilen sichtbar sind. */
export function scrollBegrenzen(scroll: number, anzahl: number): number {
  const zeilen = Math.max(1, Math.ceil(anzahl / SPALTEN));
  return Math.max(0, Math.min(zeilen - Math.min(zeilen, ZEILEN_MAX), scroll));
}

/**
 * Kacheln für anzahl Waffen im Bereich (die Leiste: unten bündig, nach oben wachsend).
 * scroll ist die erste sichtbare Zeile.
 */
export function rasterLayout(bereich: Feld, anzahl: number, scroll: number): RasterLayout {
  const zeilen = Math.max(1, Math.ceil(anzahl / SPALTEN));
  const sichtbar = Math.min(zeilen, ZEILEN_MAX);
  const ab = scrollBegrenzen(scroll, anzahl);
  const b = Math.floor((bereich.b - (SPALTEN - 1) * LUECKE) / SPALTEN);
  const h = sichtbar === 1 ? bereich.h : KACHEL_H;
  const unten = bereich.y + bereich.h;
  const hoehe = sichtbar * h + (sichtbar - 1) * LUECKE;
  const kacheln: Kachel[] = [];
  const von = ab * SPALTEN;
  const bis = Math.min(anzahl, (ab + sichtbar) * SPALTEN);
  for (let index = von; index < bis; index++) {
    const k = index - von;
    const feld = {
      x: bereich.x + (k % SPALTEN) * (b + LUECKE),
      y: unten - hoehe + Math.floor(k / SPALTEN) * (h + LUECKE),
      b,
      h,
    };
    kacheln.push({ feld, index, taste: WAFFEN_TASTEN[k] ?? '' });
  }
  return { kacheln, zeilen, ab, sichtbar, flaeche: { ...bereich, y: unten - hoehe, h: hoehe } };
}

function drin(f: Feld, x: number, y: number): boolean {
  return x >= f.x && x <= f.x + f.b && y >= f.y && y <= f.y + f.h;
}

/** Platz in der Liste unter dem Punkt, oder -1. */
export function rasterTreffer(l: RasterLayout, x: number, y: number): number {
  return l.kacheln.find((k) => drin(k.feld, x, y))?.index ?? -1;
}

/** Ist der Punkt über dem Raster (für das Mausrad)? */
export function imRaster(l: RasterLayout, x: number, y: number): boolean {
  return drin(l.flaeche, x, y);
}

export interface RasterDaten {
  namen: readonly string[];
  /** Anzahl je Platz; 0 = unbegrenzt (keine Zahl anzeigen). */
  anzahl: readonly number[];
  /** Gewählter Platz, -1 = keiner. */
  gewaehlt: number;
  aktiv: boolean;
  /** Text, wenn die Liste leer ist. */
  leer: string;
}

/** Schriftgröße so wählen, dass der Text in die Breite passt. */
function passend(
  c: CanvasRenderingContext2D,
  text: string,
  breite: number,
  groesse: number,
  gewicht: number,
): void {
  c.font = `${gewicht} ${groesse}px ${SCHRIFT}`;
  const w = c.measureText(text).width;
  if (w > breite)
    c.font = `${gewicht} ${Math.max(8, Math.floor((groesse * breite) / w))}px ${SCHRIFT}`;
}

export function zeichneRaster(c: CanvasRenderingContext2D, l: RasterLayout, d: RasterDaten): void {
  c.save();
  if (d.namen.length === 0) {
    const f = l.flaeche;
    c.fillStyle = NEON.pink;
    c.globalAlpha = 0.85;
    c.font = `800 16px ${SCHRIFT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(d.leer, f.x + f.b / 2, f.y + f.h / 2);
    c.restore();
    return;
  }
  for (const k of l.kacheln) {
    const f = k.feld;
    const hervor = k.index === d.gewaehlt;
    const gross = f.h > 40;
    c.fillStyle = hervor ? 'rgba(42, 245, 255, 0.18)' : 'rgba(2, 3, 10, 0.72)';
    c.fillRect(f.x, f.y, f.b, f.h);
    c.strokeStyle = NEON.cyan;
    c.lineWidth = hervor ? 2 : 1;
    c.globalAlpha = !d.aktiv ? 0.25 : hervor ? 1 : 0.45;
    const rahmen = (): void => c.strokeRect(f.x, f.y, f.b, f.h);
    if (hervor && d.aktiv) leuchten(c, NEON.cyan, 6, rahmen, 1);
    rahmen();
    c.fillStyle = NEON.cyan;
    c.textBaseline = 'middle';
    c.globalAlpha = d.aktiv ? 0.8 : 0.3;
    c.font = `800 ${gross ? 11 : 10}px ${SCHRIFT}`;
    c.textAlign = 'left';
    if (k.taste) c.fillText(k.taste, f.x + 5, gross ? f.y + 12 : f.y + f.h / 2);
    const n = d.anzahl[k.index] ?? 0;
    if (n > 1) {
      c.textAlign = 'right';
      c.font = `800 ${gross ? 13 : 12}px ${SCHRIFT}`;
      c.globalAlpha = d.aktiv ? 1 : 0.3;
      c.fillStyle = NEON.gelb;
      c.fillText(`×${n}`, f.x + f.b - 5, gross ? f.y + 12 : f.y + f.h / 2);
      c.fillStyle = NEON.cyan;
    }
    c.textAlign = 'center';
    c.globalAlpha = !d.aktiv ? 0.3 : hervor ? 1 : 0.8;
    const name = d.namen[k.index] ?? '';
    // Name zwischen Taste und Anzahl
    const links = f.x + (k.taste ? 20 : 6);
    const rechts = f.x + f.b - (n > 1 && !gross ? 26 : 6);
    passend(c, name, rechts - links, gross ? 14 : 12, hervor ? 800 : 600);
    c.fillText(name, (links + rechts) / 2, gross ? f.y + f.h / 2 + 8 : f.y + f.h / 2 + 1);
  }
  // Blätter-Anzeige rechts neben dem Raster, wenn nicht alles sichtbar ist
  if (l.zeilen > l.sichtbar) {
    const f = l.flaeche;
    const h = (f.h * l.sichtbar) / l.zeilen;
    c.globalAlpha = d.aktiv ? 0.7 : 0.25;
    c.fillStyle = NEON.cyan;
    c.fillRect(f.x + f.b + 3, f.y + (f.h * l.ab) / l.zeilen, 3, h);
  }
  c.restore();
}

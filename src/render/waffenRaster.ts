/**
 * Waffen-Raster über der Leiste (2.8): eine Kachel je Waffe mit ihrem Bild, gleiche Waffen als eine
 * Kachel mit Zahl. Höchstens 3 Reihen sind sichtbar, mehr lassen sich mit dem Mausrad oder mit Q/E
 * durchblättern. Eine einzelne Reihe ist etwas höher.
 * Das Layout ist eine reine Funktion (testbar), gezeichnet wird getrennt.
 */
import { SCHRIFT, UI } from './stil';
import { zeichneWaffenBild } from './geschoss';
import type { Feld } from './panelLayout';
import { istTouch } from './touchModus';

export const SPALTEN = 7;
export const ZEILEN_MAX = 3;
const LUECKE = 4;
const KACHEL_H = 44;
/** Am Finger sind die Kacheln höher, sonst trifft man die Zeilen nicht. */
const KACHEL_H_TOUCH = 52;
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
  const h = sichtbar === 1 ? bereich.h : istTouch() ? KACHEL_H_TOUCH : KACHEL_H;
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
  /** Waffen (ids) für die Bilder. */
  ids: readonly number[];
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
export function passend(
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
    c.fillStyle = UI.rot;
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
    const taste = istTouch() ? '' : k.taste;
    const hervor = k.index === d.gewaehlt;
    c.fillStyle = hervor ? 'rgba(126, 184, 236, 0.18)' : 'rgba(5, 14, 27, 0.72)';
    c.fillRect(f.x, f.y, f.b, f.h);
    c.strokeStyle = UI.akzent;
    c.lineWidth = hervor ? 2 : 1;
    c.globalAlpha = !d.aktiv ? 0.25 : hervor ? 1 : 0.45;
    c.strokeRect(f.x, f.y, f.b, f.h);
    c.textBaseline = 'middle';
    const my = f.y + f.h / 2;
    c.globalAlpha = d.aktiv ? 1 : 0.5;
    zeichneWaffenBild(c, d.ids[k.index]!, f.x + 25, my, 12);
    c.globalAlpha = d.aktiv ? 0.7 : 0.3;
    c.fillStyle = UI.akzent;
    c.font = `800 10px ${SCHRIFT}`;
    c.textAlign = 'left';
    if (taste) c.fillText(taste, f.x + 4, f.y + 9);
    const n = d.anzahl[k.index] ?? 0;
    if (n > 1) {
      c.textAlign = 'right';
      c.font = `800 12px ${SCHRIFT}`;
      c.globalAlpha = d.aktiv ? 1 : 0.4;
      c.fillStyle = UI.gelb;
      c.fillText(`×${n}`, f.x + f.b - 5, f.y + 10);
    }
    c.textAlign = 'left';
    c.fillStyle = hervor ? '#ffffff' : UI.akzent;
    c.globalAlpha = d.aktiv ? 1 : 0.45;
    const name = d.namen[k.index] ?? '';
    passend(c, name, f.b - 50, 14, hervor ? 800 : 600);
    c.fillText(name, f.x + 45, my + (n > 1 ? 5 : 1));
  }
  // Blätter-Anzeige rechts neben dem Raster, wenn nicht alles sichtbar ist
  if (l.zeilen > l.sichtbar) {
    const f = l.flaeche;
    const h = (f.h * l.sichtbar) / l.zeilen;
    c.globalAlpha = d.aktiv ? 0.7 : 0.25;
    c.fillStyle = UI.akzent;
    c.fillRect(f.x + f.b + 3, f.y + (f.h * l.ab) / l.zeilen, 3, h);
  }
  c.restore();
}

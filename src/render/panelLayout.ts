/**
 * Leiste am unteren Bildschirmrand, Layout und Trefferprüfung (reine Funktionen): links Leben,
 * Rüstung und Treibstoff untereinander, daneben die großen Knöpfe WAFFE und ITEMS, rechts der
 * Feuer-Knopf. Ein Klick auf WAFFE oder ITEMS klappt darüber das Waffen-Raster (waffenRaster.ts)
 * oder die Item-Knöpfe auf (vom Nutzer am 10.12. gewünscht). Alles in Welteinheiten (1600 × 900),
 * damit Klicks über stage.zuWelt passen.
 */
import { rasterTreffer, type RasterLayout } from './waffenRaster';

export const SCHRIFT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
const OBEN = 804;
const HOEHE = 62;
const LUECKE = 8;
/** Abstand der aufgeklappten Felder über der Leiste. */
const AUF_ABSTAND = 14;

export interface Feld {
  x: number;
  y: number;
  b: number;
  h: number;
}

/** Was über der Leiste aufgeklappt ist. */
export type LeisteOffen = 'waffen' | 'items' | null;

export interface PanelLayout {
  leben: Feld;
  ruestung: Feld;
  treibstoff: Feld;
  waffenKnopf: Feld;
  itemsKnopf: Feld;
  /** Item-Knöpfe, aufgeklappt über dem Knopf ITEMS. */
  items: Feld[];
  /** Platz für das aufgeklappte Waffen-Raster über der Leiste; es wächst von unten nach oben. */
  waffenBereich: Feld;
  feuer: Feld;
}

export type PanelTreffer =
  { art: 'item' | 'waffe'; index: number } | { art: 'feuer' | 'waffenKnopf' | 'itemsKnopf' };

export function panelLayout(breite: number, anzahlItems: number): PanelLayout {
  const links = 24;
  const balkenB = 250;
  const balkenH = 8;
  const leben = { x: links, y: OBEN + 12, b: balkenB, h: balkenH };
  const ruestung = { x: links, y: OBEN + 33, b: balkenB, h: balkenH };
  const treibstoff = { x: links, y: OBEN + 54, b: balkenB, h: balkenH };
  // WAFFEN und ITEMS so groß wie der Feuer-Knopf
  const knopfB = 230;
  const waffenKnopf = { x: links + balkenB + 24, y: OBEN, b: knopfB, h: HOEHE };
  const itemsKnopf = { x: waffenKnopf.x + knopfB + 16, y: OBEN, b: knopfB, h: HOEHE };
  const feuer = { x: breite - links - knopfB, y: OBEN, b: knopfB, h: HOEHE };
  const aufY = OBEN - AUF_ABSTAND - HOEHE;
  const items = Array.from({ length: anzahlItems }, (_, i) => ({
    x: itemsKnopf.x + i * (HOEHE + LUECKE),
    y: aufY,
    b: HOEHE,
    h: HOEHE,
  }));
  const waffenBereich = {
    x: waffenKnopf.x,
    y: aufY,
    b: feuer.x - 20 - waffenKnopf.x,
    h: HOEHE,
  };
  return { leben, ruestung, treibstoff, waffenKnopf, itemsKnopf, items, waffenBereich, feuer };
}

function drin(f: Feld, x: number, y: number): boolean {
  return x >= f.x && x <= f.x + f.b && y >= f.y && y <= f.y + f.h;
}

/** Was liegt unter dem Punkt? Raster und Item-Knöpfe zählen nur, wenn sie aufgeklappt sind. */
export function panelTreffer(
  l: PanelLayout,
  raster: RasterLayout,
  offen: LeisteOffen,
  x: number,
  y: number,
): PanelTreffer | null {
  if (drin(l.feuer, x, y)) return { art: 'feuer' };
  if (drin(l.waffenKnopf, x, y)) return { art: 'waffenKnopf' };
  if (drin(l.itemsKnopf, x, y)) return { art: 'itemsKnopf' };
  if (offen === 'waffen') {
    const w = rasterTreffer(raster, x, y);
    if (w >= 0) return { art: 'waffe', index: w };
  }
  if (offen === 'items') {
    const i = l.items.findIndex((f) => drin(f, x, y));
    if (i >= 0) return { art: 'item', index: i };
  }
  return null;
}

/** Liegt der Punkt im aufgeklappten Feld (samt Rand)? Ein Klick daneben klappt es zu. */
export function imAufgeklappten(
  l: PanelLayout,
  raster: RasterLayout,
  offen: LeisteOffen,
  x: number,
  y: number,
): boolean {
  if (offen === 'waffen') return drin(rahmenUm(raster.flaeche), x, y);
  if (offen === 'items') return l.items.some((f) => drin(rahmenUm(f), x, y));
  return false;
}

/** Etwas größerer Rahmen um ein aufgeklapptes Feld (Hintergrund und Klickfläche). */
export function rahmenUm(f: Feld): Feld {
  const r = 10;
  return { x: f.x - r, y: f.y - r, b: f.b + 2 * r + 6, h: f.h + 2 * r };
}

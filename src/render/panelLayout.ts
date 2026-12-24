/**
 * Leiste am unteren Bildschirmrand, Layout und Trefferprüfung (reine Funktionen). Über die
 * volle Breite und in Fächer geteilt, von links nach rechts: Tachonadel für
 * den Treibstoff, Leben/Rüstung/XP, ITEMS, WAFFEN mit der gewählten Waffe und ihren Stufen und
 * FEUERN bis zum Rand. Ein Klick auf WAFFEN oder ITEMS klappt
 * darüber das Waffen-Raster (waffenRaster.ts) oder die Items auf. Alles in Welteinheiten (1600 × 900),
 * damit Klicks über stage.zuWelt passen.
 */
import { rasterTreffer, type RasterLayout } from './waffenRaster';

/** Oberkante der Leiste; sie reicht bis zum unteren Bildrand. */
export const LEISTE_OBEN = 796;
const UNTEN = 900;
/** Abstand der Knöpfe zum Rand ihres Fachs. */
const RAND = 10;
/** Linke Kanten der Fächer nach dem ersten: Balken, Items, Waffen, Feuern. */
const FACH = { balken: 150, items: 486, waffen: 640, feuer: 1060 } as const;
export const STUFEN = 4;
/** Größe eines aufgeklappten Item-Knopfs. */
const ITEM_B = 84;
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
  /** Die ganze Leiste und die Stellen der Trennlinien. */
  leiste: Feld;
  trenner: number[];
  /** Tachonadel: Drehpunkt und Radius. */
  tank: { x: number; y: number; r: number };
  leben: Feld;
  ruestung: Feld;
  /** Zeile für „+ n XP“, rechtsbündig. */
  xp: Feld;
  itemsKnopf: Feld;
  /** Item-Knöpfe, aufgeklappt über dem Knopf ITEMS. */
  items: Feld[];
  waffenKnopf: Feld;
  /** Bild, Reiter T1 bis T4 und Name der gewählten Waffe. */
  bild: Feld;
  stufen: Feld[];
  name: Feld;
  /** Platz für das aufgeklappte Waffen-Raster über der Leiste; es wächst von unten nach oben. */
  waffenBereich: Feld;
  feuer: Feld;
}

export type PanelTreffer =
  | { art: 'item' | 'waffe' | 'stufe'; index: number }
  | { art: 'feuer' | 'waffenKnopf' | 'itemsKnopf' };

export function panelLayout(breite: number, anzahlItems: number): PanelLayout {
  const oben = LEISTE_OBEN + RAND;
  const hoehe = UNTEN - RAND - oben;
  const balkenX = FACH.balken + 14;
  const balkenB = FACH.items - 14 - balkenX;
  const leben = { x: balkenX, y: oben - 2, b: balkenB, h: 34 };
  const ruestung = { x: balkenX, y: leben.y + leben.h + 5, b: balkenB, h: 24 };
  const xp = { x: balkenX, y: ruestung.y + ruestung.h + 3, b: balkenB, h: 20 };
  const itemsKnopf = {
    x: FACH.items + RAND,
    y: oben,
    b: FACH.waffen - FACH.items - 2 * RAND,
    h: hoehe,
  };
  const waffenX = FACH.waffen + RAND;
  const waffenB = FACH.feuer - FACH.waffen - 2 * RAND;
  const waffenKnopf = { x: waffenX, y: oben - 4, b: waffenB, h: 28 };
  const untenY = waffenKnopf.y + waffenKnopf.h + 4;
  const bild = { x: waffenX, y: untenY, b: 60, h: UNTEN - RAND + 2 - untenY };
  const rechtsX = bild.x + bild.b + 4;
  const rechtsB = waffenX + waffenB - rechtsX;
  const stufeH = 27;
  const stufeB = rechtsB / STUFEN;
  const stufen = Array.from({ length: STUFEN }, (_, i) => ({
    x: rechtsX + i * stufeB,
    y: untenY,
    b: stufeB,
    h: stufeH,
  }));
  const nameY = untenY + stufeH;
  const name = { x: rechtsX, y: nameY, b: rechtsB, h: bild.y + bild.h - nameY };
  const feuer = { x: FACH.feuer + RAND, y: oben, b: breite - FACH.feuer - 2 * RAND, h: hoehe };
  const aufUnten = LEISTE_OBEN - AUF_ABSTAND;
  const itemsB = anzahlItems * ITEM_B + (anzahlItems - 1) * LUECKE;
  const itemsX = itemsKnopf.x + itemsKnopf.b / 2 - itemsB / 2;
  const items = Array.from({ length: anzahlItems }, (_, i) => ({
    x: itemsX + i * (ITEM_B + LUECKE),
    y: aufUnten - ITEM_B,
    b: ITEM_B,
    h: ITEM_B,
  }));
  const waffenBereich = {
    // zwischen den Touch-Knöpfen links und rechts
    x: 290,
    y: aufUnten - 62,
    b: 1030,
    h: 62,
  };
  return {
    leiste: { x: 0, y: LEISTE_OBEN, b: breite, h: UNTEN - LEISTE_OBEN },
    trenner: [FACH.balken, FACH.items, FACH.waffen, FACH.feuer],
    tank: { x: 30, y: UNTEN - 16, r: 74 },
    leben,
    ruestung,
    xp,
    itemsKnopf,
    items,
    waffenKnopf,
    bild,
    stufen,
    name,
    waffenBereich,
    feuer,
  };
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
  // die gewählte Waffe selbst klappt das Raster auch auf
  if ([l.waffenKnopf, l.bild, l.name].some((f) => drin(f, x, y))) return { art: 'waffenKnopf' };
  const stufe = l.stufen.findIndex((f) => drin(f, x, y));
  if (stufe >= 0) return { art: 'stufe', index: stufe };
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

import { NEON, leuchten } from './neon';
import { rasterTreffer, zeichneRaster, type RasterDaten, type RasterLayout } from './waffenRaster';

/**
 * Leiste am unteren Bildschirmrand: links Leben, Rüstung und Treibstoff untereinander, daneben die
 * großen Knöpfe WAFFEN und ITEMS, rechts der Feuer-Knopf. Ein Klick auf WAFFEN oder ITEMS klappt
 * darüber das Waffen-Raster (waffenRaster.ts) oder die Item-Knöpfe auf (vom Nutzer am 10.12. gewünscht).
 * Alles in Welteinheiten (1600 × 900), damit Klicks über stage.zuWelt passen.
 */
const SCHRIFT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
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

function rahmenUm(f: Feld): Feld {
  const r = 10;
  return { x: f.x - r, y: f.y - r, b: f.b + 2 * r + 6, h: f.h + 2 * r };
}

export interface PanelDaten {
  leben: number;
  maxLeben: number;
  ruestung: number;
  maxRuestung: number;
  /** Treibstoff in Prozent (0 bis 100). */
  treibstoff: number;
  /** Farbe des Panzers am Zug (für die Lebensleiste). */
  farbe: string;
  offen: LeisteOffen;
  /** Gewählte Waffe und ihre Anzahl für den Knopf WAFFEN („∞“ bei unbegrenzt). */
  waffeName: string;
  waffeAnzahl: string;
  itemNamen: readonly string[];
  itemAnzahl: readonly number[];
  /** Tasten der Items (leer = keine). */
  itemTasten: readonly string[];
  /** Item gerade wirksam oder vorbereitet (Schild, Radar, Sprung wartet aufs Ziel). */
  itemAn: readonly boolean[];
  raster: RasterLayout;
  waffen: RasterDaten;
  /** Darf gerade gezielt und geschossen werden? Sonst ist alles gedimmt. */
  aktiv: boolean;
  texte: {
    leben: string;
    ruestung: string;
    treibstoff: string;
    waffen: string;
    items: string;
    feuer: string;
    feuerTaste: string;
  };
}

function balken(
  c: CanvasRenderingContext2D,
  f: Feld,
  titel: string,
  wert: number,
  max: number,
  farbe: string,
  text = `${wert}/${max}`,
): void {
  c.font = `800 11px ${SCHRIFT}`;
  c.textBaseline = 'alphabetic';
  c.fillStyle = NEON.cyan;
  c.globalAlpha = 0.85;
  c.textAlign = 'left';
  c.fillText(titel, f.x, f.y - 3);
  c.textAlign = 'right';
  c.globalAlpha = 1;
  c.fillText(text, f.x + f.b, f.y - 3);
  c.fillStyle = 'rgba(2, 3, 10, 0.7)';
  c.fillRect(f.x, f.y, f.b, f.h);
  const anteil = max > 0 ? Math.max(0, Math.min(1, wert / max)) : 0;
  if (anteil > 0) {
    c.fillStyle = farbe;
    const fuellen = (): void => c.fillRect(f.x + 2, f.y + 2, (f.b - 4) * anteil, f.h - 4);
    leuchten(c, farbe, 5, fuellen, 1);
    fuellen();
  }
  c.strokeStyle = NEON.cyan;
  c.globalAlpha = 0.5;
  c.lineWidth = 1;
  c.strokeRect(f.x, f.y, f.b, f.h);
  c.globalAlpha = 1;
}

function knopf(
  c: CanvasRenderingContext2D,
  f: Feld,
  aktiv: boolean,
  hervor: boolean,
  taste: string,
  name: string,
  zahl?: string,
): void {
  c.fillStyle = hervor ? 'rgba(42, 245, 255, 0.16)' : 'rgba(2, 3, 10, 0.6)';
  c.fillRect(f.x, f.y, f.b, f.h);
  c.strokeStyle = NEON.cyan;
  c.lineWidth = hervor ? 2 : 1;
  c.globalAlpha = !aktiv ? 0.25 : hervor ? 1 : 0.45;
  const rahmen = (): void => c.strokeRect(f.x, f.y, f.b, f.h);
  if (hervor && aktiv) leuchten(c, NEON.cyan, 6, rahmen, 1);
  rahmen();
  c.fillStyle = NEON.cyan;
  c.textBaseline = 'middle';
  c.font = `800 11px ${SCHRIFT}`;
  c.textAlign = 'left';
  c.globalAlpha = aktiv ? 0.8 : 0.3;
  if (taste) c.fillText(taste, f.x + 7, f.y + 12);
  if (zahl !== undefined) {
    c.textAlign = 'right';
    c.fillText(zahl, f.x + f.b - 7, f.y + 12);
  }
  c.textAlign = 'center';
  c.font = `${hervor ? 800 : 600} ${f.b < 90 ? 12 : 15}px ${SCHRIFT}`;
  c.globalAlpha = !aktiv ? 0.3 : hervor ? 1 : 0.75;
  c.fillText(name, f.x + f.b / 2, f.y + f.h / 2 + 8);
  c.globalAlpha = 1;
}

/** Dunkle Fläche mit Rahmen hinter dem Aufgeklappten, von erstem bis letztem Feld. */
function hintergrund(c: CanvasRenderingContext2D, a: Feld, z: Feld): void {
  const r = 10;
  const x = a.x - r;
  const y = Math.min(a.y, z.y) - r;
  const b = z.x + z.b - a.x + 2 * r;
  const h = Math.max(a.y + a.h, z.y + z.h) - Math.min(a.y, z.y) + 2 * r;
  c.save();
  c.fillStyle = 'rgba(2, 3, 10, 0.85)';
  c.fillRect(x, y, b, h);
  c.strokeStyle = NEON.cyan;
  c.globalAlpha = 0.6;
  c.lineWidth = 1;
  c.strokeRect(x, y, b, h);
  c.restore();
}

export function zeichnePanel(c: CanvasRenderingContext2D, l: PanelLayout, d: PanelDaten): void {
  c.save();
  balken(c, l.leben, d.texte.leben, d.leben, d.maxLeben, d.farbe);
  balken(c, l.ruestung, d.texte.ruestung, d.ruestung, d.maxRuestung, NEON.violett);
  balken(c, l.treibstoff, d.texte.treibstoff, d.treibstoff, 100, NEON.cyan, `${d.treibstoff} %`);

  const itemSumme = d.itemAnzahl.reduce((a, b) => a + b, 0);
  const itemWirkt = d.itemAn.some((an) => an);
  knopf(
    c,
    l.waffenKnopf,
    d.aktiv,
    d.offen === 'waffen',
    d.texte.waffen,
    d.waffeName,
    d.waffeAnzahl,
  );
  knopf(
    c,
    l.itemsKnopf,
    d.aktiv,
    d.offen === 'items' || itemWirkt,
    // wirkt ein Item, steht sein Name groß im Knopf
    itemWirkt ? d.texte.items : '',
    itemWirkt ? (d.itemNamen[d.itemAn.indexOf(true)] ?? '') : d.texte.items,
    `${itemSumme}`,
  );

  if (d.offen === 'items') {
    hintergrund(c, l.items[0]!, l.items[l.items.length - 1]!);
    l.items.forEach((f, i) => {
      const anzahl = d.itemAnzahl[i] ?? 0;
      knopf(
        c,
        f,
        d.aktiv && anzahl > 0,
        d.itemAn[i] ?? false,
        d.itemTasten[i] ?? '',
        d.itemNamen[i] ?? '',
        `${anzahl}`,
      );
    });
  } else if (d.offen === 'waffen') {
    const f = d.raster.flaeche;
    hintergrund(c, f, { ...f, b: f.b + 6 });
    zeichneRaster(c, d.raster, d.waffen);
  }

  // Feuer-Knopf: groß und rot
  const f = l.feuer;
  c.globalAlpha = d.aktiv ? 1 : 0.35;
  const rot = '#ff2e4d';
  c.fillStyle = d.aktiv ? 'rgba(255, 46, 77, 0.85)' : 'rgba(255, 46, 77, 0.35)';
  const form = (): void => {
    c.beginPath();
    // eckig wie alles außer Bumpern: abgeschrägte Ecken
    const k = 10;
    c.moveTo(f.x + k, f.y);
    c.lineTo(f.x + f.b - k, f.y);
    c.lineTo(f.x + f.b, f.y + k);
    c.lineTo(f.x + f.b, f.y + f.h - k);
    c.lineTo(f.x + f.b - k, f.y + f.h);
    c.lineTo(f.x + k, f.y + f.h);
    c.lineTo(f.x, f.y + f.h - k);
    c.lineTo(f.x, f.y + k);
    c.closePath();
  };
  if (d.aktiv) {
    leuchten(c, rot, 12, () => {
      form();
      c.fill();
    });
  }
  form();
  c.fill();
  c.strokeStyle = '#ffd0d8';
  c.lineWidth = 1.5;
  c.stroke();
  c.fillStyle = '#ffffff';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `900 26px ${SCHRIFT}`;
  c.fillText(d.texte.feuer, f.x + f.b / 2, f.y + f.h / 2 - 4);
  c.font = `700 10px ${SCHRIFT}`;
  c.globalAlpha *= 0.8;
  c.fillText(d.texte.feuerTaste, f.x + f.b / 2, f.y + f.h - 10);
  c.restore();
}

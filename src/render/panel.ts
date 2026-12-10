import { NEON, leuchten } from './neon';

/**
 * Leiste am unteren Bildschirmrand: Leben und Rüstung (je x/y), Items, Waffen, Feuer-Knopf.
 * Alles in Welteinheiten (1600 × 900), damit Klicks über stage.zuWelt passen.
 */
const SCHRIFT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
const OBEN = 804;
const HOEHE = 62;
const LUECKE = 8;

export interface Feld {
  x: number;
  y: number;
  b: number;
  h: number;
}

export interface PanelLayout {
  leben: Feld;
  ruestung: Feld;
  items: Feld[];
  waffen: Feld[];
  feuer: Feld;
}

export type PanelTreffer = { art: 'item' | 'waffe'; index: number } | { art: 'feuer' };

export function panelLayout(
  breite: number,
  anzahlItems: number,
  anzahlWaffen: number,
): PanelLayout {
  const links = 24;
  const balkenB = 250;
  const leben = { x: links, y: OBEN + 14, b: balkenB, h: 12 };
  const ruestung = { x: links, y: OBEN + 46, b: balkenB, h: 12 };
  const itemB = HOEHE;
  let x = links + balkenB + 24;
  const items = Array.from({ length: anzahlItems }, () => {
    const f = { x, y: OBEN, b: itemB, h: HOEHE };
    x += itemB + LUECKE;
    return f;
  });
  x += 16;
  const feuerB = 230;
  const feuer = { x: breite - links - feuerB, y: OBEN, b: feuerB, h: HOEHE };
  const platz = feuer.x - 20 - x;
  const waffeB = Math.floor((platz - (anzahlWaffen - 1) * LUECKE) / Math.max(1, anzahlWaffen));
  const waffen = Array.from({ length: anzahlWaffen }, () => {
    const f = { x, y: OBEN, b: waffeB, h: HOEHE };
    x += waffeB + LUECKE;
    return f;
  });
  return { leben, ruestung, items, waffen, feuer };
}

function drin(f: Feld, x: number, y: number): boolean {
  return x >= f.x && x <= f.x + f.b && y >= f.y && y <= f.y + f.h;
}

/** Was liegt unter dem Punkt? */
export function panelTreffer(l: PanelLayout, x: number, y: number): PanelTreffer | null {
  if (drin(l.feuer, x, y)) return { art: 'feuer' };
  const w = l.waffen.findIndex((f) => drin(f, x, y));
  if (w >= 0) return { art: 'waffe', index: w };
  const i = l.items.findIndex((f) => drin(f, x, y));
  if (i >= 0) return { art: 'item', index: i };
  return null;
}

export interface PanelDaten {
  leben: number;
  maxLeben: number;
  ruestung: number;
  maxRuestung: number;
  /** Farbe des Panzers am Zug (für die Lebensleiste). */
  farbe: string;
  itemNamen: readonly string[];
  itemAnzahl: readonly number[];
  waffenNamen: readonly string[];
  waffe: number;
  /** Darf gerade gezielt und geschossen werden? Sonst ist alles gedimmt. */
  aktiv: boolean;
  texte: { leben: string; ruestung: string; feuer: string; feuerTaste: string };
}

function balken(
  c: CanvasRenderingContext2D,
  f: Feld,
  titel: string,
  wert: number,
  max: number,
  farbe: string,
): void {
  c.font = `800 12px ${SCHRIFT}`;
  c.textBaseline = 'alphabetic';
  c.fillStyle = NEON.cyan;
  c.globalAlpha = 0.85;
  c.textAlign = 'left';
  c.fillText(titel, f.x, f.y - 4);
  c.textAlign = 'right';
  c.globalAlpha = 1;
  c.fillText(`${wert}/${max}`, f.x + f.b, f.y - 4);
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

export function zeichnePanel(c: CanvasRenderingContext2D, l: PanelLayout, d: PanelDaten): void {
  c.save();
  balken(c, l.leben, d.texte.leben, d.leben, d.maxLeben, d.farbe);
  balken(c, l.ruestung, d.texte.ruestung, d.ruestung, d.maxRuestung, NEON.violett);

  l.items.forEach((f, i) => {
    const anzahl = d.itemAnzahl[i] ?? 0;
    knopf(c, f, d.aktiv && anzahl > 0, false, '', d.itemNamen[i] ?? '', `${anzahl}`);
  });
  l.waffen.forEach((f, i) => {
    knopf(c, f, d.aktiv, i === d.waffe, String(i + 1), d.waffenNamen[i] ?? '');
  });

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

/** Vorläufig bis 2.8: Hinweis über den Waffenplätzen, welche Seite gerade zu sehen ist. */
export function zeichneSeite(
  c: CanvasRenderingContext2D,
  ersterPlatz: Feld,
  seite: number,
  seiten: number,
): void {
  c.save();
  c.font = `700 11px ${SCHRIFT}`;
  c.fillStyle = '#ffffff';
  c.globalAlpha = 0.6;
  c.textAlign = 'left';
  c.fillText(`Q ‹  WAFFEN ${seite}/${seiten}  › E`, ersterPlatz.x, ersterPlatz.y - 6);
  c.restore();
}

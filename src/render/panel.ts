/**
 * Leiste am unteren Bildschirmrand: Zeichnen. Layout und Trefferprüfung stehen in panelLayout.ts.
 * Möglichst wenig Text: FEUERN ist rot, wenn du dran bist, sonst grau.
 */
import { SCHRIFT, UI } from './stil';
import { zeichneWaffenBild } from './geschoss';
import { istTouch } from './touchModus';
import { passend, zeichneRaster, type RasterDaten, type RasterLayout } from './waffenRaster';
import { rahmenUm, type Feld, type LeisteOffen, type PanelLayout } from './panelLayout';
import { ITEM_ZEICHEN, zeichneZeichen, type Zeichen } from './zeichen';
export {
  imAufgeklappten,
  panelLayout,
  panelTreffer,
  type Feld,
  type LeisteOffen,
  type PanelLayout,
  type PanelTreffer,
} from './panelLayout';

const DUNKEL = 'rgba(5, 14, 27, 0.9)';
const GRUEN = '#3f9d63';
const BLAU = '#3474b8';
const ORANGE = '#c98a2b';
const FEUER_ROT = '#c22f3f';
const GRAU = '#3a434e';
const GRAU_TEXT = '#8b95a1';

/** Eine Stufe der gewählten Waffe: gibt es sie, und liegt sie im Vorrat? */
export interface StufenReiter {
  gibtEs: boolean;
  da: boolean;
}

export interface PanelDaten {
  leben: number;
  maxLeben: number;
  ruestung: number;
  maxRuestung: number;
  /** Treibstoff in Prozent (0 bis 100). */
  treibstoff: number;
  /** In diesem Match gesammelte XP; null = keine Anzeige (Training). */
  xp: number | null;
  offen: LeisteOffen;
  /** Gewählte Waffe (id), -1 = keine mehr. */
  waffe: number;
  waffeName: string;
  /** Anzahl der gewählten Waffe; 0 = unbegrenzt. */
  waffeAnzahl: number;
  /** Reiter T1 bis T4 und der Platz der gewählten Stufe. */
  stufen: readonly StufenReiter[];
  stufe: number;
  itemNamen: readonly string[];
  itemAnzahl: readonly number[];
  /** Tasten der Items (leer = keine). */
  itemTasten: readonly string[];
  /** Item gerade wirksam oder vorbereitet (Schild, Radar, Sprung wartet aufs Ziel). */
  itemAn: readonly boolean[];
  raster: RasterLayout;
  waffen: RasterDaten;
  /** Darf gerade gezielt und geschossen werden? */
  aktiv: boolean;
  texte: { waffen: string; items: string; feuer: string; xp: (n: number) => string };
}

function schrift(c: CanvasRenderingContext2D, groesse: number, wo: CanvasTextAlign): void {
  c.font = `800 ${groesse}px ${SCHRIFT}`;
  c.textAlign = wo;
  c.textBaseline = 'middle';
}

/** Balken mit Bildzeichen links und Zahl in der Mitte. */
function balken(
  c: CanvasRenderingContext2D,
  f: Feld,
  zeichen: Zeichen,
  wert: number,
  max: number,
  farbe: string,
): void {
  c.fillStyle = 'rgba(255, 255, 255, 0.07)';
  c.fillRect(f.x, f.y, f.b, f.h);
  const anteil = max > 0 ? Math.max(0, Math.min(1, wert / max)) : 0;
  c.fillStyle = farbe;
  c.fillRect(f.x, f.y, f.b * anteil, f.h);
  c.strokeStyle = farbe;
  c.lineWidth = 1.5;
  c.strokeRect(f.x, f.y, f.b, f.h);
  const my = f.y + f.h / 2;
  zeichneZeichen(c, zeichen, f.x + 20, my, f.h * 0.32, UI.hell);
  c.fillStyle = UI.hell;
  schrift(c, Math.round(f.h * 0.64), 'center');
  c.fillText(`${wert}`, f.x + f.b / 2, my + 1);
}

/** Tachonadel: 100 % senkrecht nach oben, 0 waagerecht nach rechts, die letzten Prozent rot. */
function tacho(c: CanvasRenderingContext2D, l: PanelLayout, prozent: number): void {
  const { x, y, r } = l.tank;
  const winkel = (p: number): number => -((p / 100) * Math.PI) / 2;
  c.save();
  c.lineWidth = 4;
  c.strokeStyle = UI.rot;
  c.beginPath();
  c.arc(x, y, r, winkel(20), winkel(0));
  c.stroke();
  c.strokeStyle = UI.matt;
  c.beginPath();
  c.arc(x, y, r, winkel(100), winkel(20));
  c.stroke();
  for (let p = 0; p <= 100; p += 10) {
    const a = winkel(p);
    const innen = r - (p % 50 === 0 ? 15 : 9);
    c.strokeStyle = p <= 20 ? UI.rot : UI.akzent;
    c.lineWidth = p % 50 === 0 ? 2.5 : 1.5;
    c.beginPath();
    c.moveTo(x + Math.cos(a) * innen, y + Math.sin(a) * innen);
    c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    c.stroke();
  }
  const a = winkel(Math.max(0, Math.min(100, prozent)));
  const farbe = prozent <= 20 ? UI.rot : UI.hell;
  c.strokeStyle = farbe;
  c.fillStyle = farbe;
  c.lineWidth = 3.5;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x + Math.cos(a) * (r - 8), y + Math.sin(a) * (r - 8));
  c.stroke();
  c.beginPath();
  c.arc(x, y, 6, 0, Math.PI * 2);
  c.fill();
  zeichneZeichen(c, 'zapfsaeule', x + r + 22, y - r + 8, 12, farbe);
  c.restore();
}

/** Farbiger Knopf; gedimmt, wenn du nicht dran bist (aufklappen geht trotzdem). */
function farbKnopf(
  c: CanvasRenderingContext2D,
  f: Feld,
  farbe: string,
  aktiv: boolean,
  an: boolean,
): void {
  c.globalAlpha = aktiv || an ? 1 : 0.6;
  c.fillStyle = farbe;
  c.fillRect(f.x, f.y, f.b, f.h);
  c.strokeStyle = UI.hell;
  c.lineWidth = an ? 2 : 1;
  c.globalAlpha = an ? 1 : 0.35;
  c.strokeRect(f.x, f.y, f.b, f.h);
  c.globalAlpha = aktiv || an ? 1 : 0.6;
}

function itemsKnopf(c: CanvasRenderingContext2D, l: PanelLayout, d: PanelDaten): void {
  const f = l.itemsKnopf;
  const mx = f.x + f.b / 2;
  const wirkt = d.itemAn.indexOf(true);
  farbKnopf(c, f, ORANGE, d.aktiv, d.offen === 'items' || wirkt >= 0);
  // wirkt ein Item, steht sein Bild im Knopf
  zeichneZeichen(c, ITEM_ZEICHEN[wirkt] ?? 'kiste', mx, f.y + 32, 19, '#ffffff');
  c.fillStyle = '#ffffff';
  schrift(c, 16, 'center');
  c.fillText(d.texte.items, mx, f.y + f.h - 15);
  schrift(c, 15, 'right');
  c.fillText(`${d.itemAnzahl.reduce((a, b) => a + b, 0)}`, f.x + f.b - 8, f.y + 14);
  c.globalAlpha = 1;
}

/** Bild, Stufen und Name der gewählten Waffe; die gewählte Stufe liegt vorn, die anderen dahinter. */
function gewaehlteWaffe(c: CanvasRenderingContext2D, l: PanelLayout, d: PanelDaten): void {
  const vorn = '#1c3a58';
  c.fillStyle = '#0d1f33';
  c.fillRect(l.bild.x, l.bild.y, l.bild.b, l.bild.h);
  c.strokeStyle = UI.akzent;
  c.lineWidth = 1;
  c.strokeRect(l.bild.x, l.bild.y, l.bild.b, l.bild.h);
  if (d.waffe >= 0) {
    const r = Math.min(l.bild.b, l.bild.h) * 0.3;
    zeichneWaffenBild(c, d.waffe, l.bild.x + l.bild.b / 2, l.bild.y + l.bild.h / 2, r);
  }
  const reiter = (f: Feld, i: number, gewaehlt: boolean): void => {
    const s = d.stufen[i];
    if (!s?.gibtEs) return;
    const oben = gewaehlt ? f.y : f.y + 6;
    const rand = gewaehlt ? 0 : 3;
    c.globalAlpha = gewaehlt ? 1 : s.da ? 0.9 : 0.5;
    c.fillStyle = gewaehlt ? vorn : '#0b1a2b';
    c.fillRect(f.x + rand, oben, f.b - 2 * rand, f.y + f.h - oben);
    c.strokeStyle = gewaehlt ? UI.hell : UI.matt;
    c.lineWidth = gewaehlt ? 1.5 : 1;
    c.beginPath();
    c.moveTo(f.x + rand, f.y + f.h);
    c.lineTo(f.x + rand, oben);
    c.lineTo(f.x + f.b - rand, oben);
    c.lineTo(f.x + f.b - rand, f.y + f.h);
    c.stroke();
    c.fillStyle = gewaehlt ? '#ffffff' : UI.akzent;
    schrift(c, gewaehlt ? 17 : 13, 'center');
    c.fillText(`T${i + 1}`, f.x + f.b / 2, (oben + f.y + f.h) / 2 + 1);
  };
  l.stufen.forEach((f, i) => i !== d.stufe && reiter(f, i, false));
  c.globalAlpha = 1;
  c.fillStyle = vorn;
  c.fillRect(l.name.x, l.name.y, l.name.b, l.name.h);
  c.strokeStyle = UI.hell;
  c.lineWidth = 1.5;
  c.strokeRect(l.name.x, l.name.y, l.name.b, l.name.h);
  // der gewählte Reiter geht unten ohne Linie in das Namensfeld über
  const g = l.stufen[d.stufe];
  if (g) {
    reiter(g, d.stufe, true);
    c.fillStyle = vorn;
    c.fillRect(g.x + 1, g.y + g.h - 2, g.b - 2, 4);
  }
  const my = l.name.y + l.name.h / 2 + 1;
  const zahl = d.waffeAnzahl > 1 ? `×${d.waffeAnzahl}` : '';
  c.fillStyle = d.waffe < 0 ? UI.rot : '#ffffff';
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  passend(c, d.waffeName, l.name.b - (zahl ? 70 : 24), 18, 800);
  c.fillText(d.waffeName, l.name.x + 12, my);
  if (zahl) {
    c.fillStyle = UI.gelb;
    schrift(c, 16, 'right');
    c.fillText(zahl, l.name.x + l.name.b - 10, my);
  }
}

/** Aufgeklappter Item-Knopf: Bild, Anzahl, klein Taste und Name. */
function itemKnopf(c: CanvasRenderingContext2D, f: Feld, i: number, d: PanelDaten): void {
  const anzahl = d.itemAnzahl[i] ?? 0;
  const an = d.itemAn[i] ?? false;
  const aktiv = d.aktiv && anzahl > 0;
  c.globalAlpha = 1;
  c.fillStyle = an ? 'rgba(201, 138, 43, 0.45)' : 'rgba(5, 14, 27, 0.6)';
  c.fillRect(f.x, f.y, f.b, f.h);
  c.globalAlpha = aktiv || an ? 1 : 0.35;
  c.strokeStyle = an ? UI.hell : ORANGE;
  c.lineWidth = an ? 2 : 1;
  c.strokeRect(f.x, f.y, f.b, f.h);
  zeichneZeichen(c, ITEM_ZEICHEN[i]!, f.x + f.b / 2, f.y + 38, 17, UI.hell);
  c.fillStyle = UI.gelb;
  schrift(c, 14, 'right');
  c.fillText(`${anzahl}`, f.x + f.b - 7, f.y + 13);
  c.fillStyle = UI.akzent;
  schrift(c, 11, 'left');
  if (!istTouch()) c.fillText(d.itemTasten[i] ?? '', f.x + 7, f.y + 13);
  schrift(c, 11, 'center');
  c.fillText(d.itemNamen[i] ?? '', f.x + f.b / 2, f.y + f.h - 11);
  c.globalAlpha = 1;
}

/** Dunkle Fläche mit Rahmen hinter dem Aufgeklappten. */
function hintergrund(c: CanvasRenderingContext2D, f: Feld): void {
  const r = rahmenUm(f);
  c.fillStyle = 'rgba(5, 14, 27, 0.9)';
  c.fillRect(r.x, r.y, r.b, r.h);
  c.strokeStyle = UI.matt;
  c.lineWidth = 1;
  c.strokeRect(r.x, r.y, r.b, r.h);
}

export function zeichnePanel(c: CanvasRenderingContext2D, l: PanelLayout, d: PanelDaten): void {
  c.save();
  const { leiste } = l;
  c.fillStyle = DUNKEL;
  c.fillRect(leiste.x, leiste.y, leiste.b, leiste.h);
  c.fillStyle = UI.matt;
  c.fillRect(leiste.x, leiste.y, leiste.b, 2);
  for (const x of l.trenner) c.fillRect(x - 1, leiste.y, 2, leiste.h);

  tacho(c, l, d.treibstoff);
  balken(c, l.leben, 'herz', d.leben, d.maxLeben, GRUEN);
  balken(c, l.ruestung, 'schild', d.ruestung, d.maxRuestung, BLAU);
  if (d.xp !== null) {
    c.fillStyle = UI.gelb;
    schrift(c, 16, 'right');
    c.fillText(d.texte.xp(d.xp), l.xp.x + l.xp.b, l.xp.y + l.xp.h / 2);
  }

  itemsKnopf(c, l, d);
  farbKnopf(c, l.waffenKnopf, BLAU, d.aktiv, d.offen === 'waffen');
  c.fillStyle = '#ffffff';
  schrift(c, 16, 'center');
  const w = l.waffenKnopf;
  c.fillText(d.texte.waffen, w.x + w.b / 2, w.y + w.h / 2 + 1);
  c.globalAlpha = 1;
  gewaehlteWaffe(c, l, d);

  const f = l.feuer;
  c.fillStyle = d.aktiv ? FEUER_ROT : GRAU;
  c.fillRect(f.x, f.y, f.b, f.h);
  c.fillStyle = d.aktiv ? '#ffffff' : GRAU_TEXT;
  schrift(c, 38, 'center');
  c.fillText(d.texte.feuer, f.x + f.b / 2, f.y + f.h / 2 + 2);

  if (d.offen === 'items') {
    const a = l.items[0]!;
    const z = l.items[l.items.length - 1]!;
    hintergrund(c, { ...a, b: z.x + z.b - a.x - 6 });
    l.items.forEach((feld, i) => itemKnopf(c, feld, i, d));
  } else if (d.offen === 'waffen') {
    hintergrund(c, d.raster.flaeche);
    zeichneRaster(c, d.raster, d.waffen);
  }
  c.restore();
}

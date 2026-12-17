/**
 * Bildschirm „Forschung“ (4.3): Layout und Zeichnen. Die Waffen-Familien liegen als Kacheln im
 * Raster (3 Spalten, 5 Zeilen je Seite), jede Kachel mit bis zu vier Stufen-Feldern.
 */
import { FORSCHUNG_TEXTE as T } from '../i18n/forschung';
import {
  SCHRIFT,
  abdunkeln,
  abgeschraegt,
  knopfBei,
  leuchtText,
  sperrung,
  zeichneKnopf,
  type Knopf,
} from './menu';
import { NEON } from './neon';
import type { Feld } from './panel';

/** Familien je Seite: 3 Spalten mal 5 Zeilen. */
export const FAMILIEN_PRO_SEITE = 15;

export type KachelZustand = 'frei' | 'aus' | 'naechste' | 'gesperrt';

/** Eine Stufe einer Familie, fertig zum Zeichnen. */
export interface KachelAnsicht {
  /** Waffen-id. */
  id: number;
  name: string;
  /** 1 bis 4. */
  stufe: number;
  zustand: KachelZustand;
  /** Nur bei „naechste“: Münzen reichen, Klick kauft. */
  kaufbar: boolean;
  /** Nur bei „naechste“: XP der Familie, Ziel-XP und Münzpreis. */
  xp: number;
  ziel: number;
  preis: number;
}

export interface FamilieAnsicht {
  name: string;
  xp: number;
  kacheln: KachelAnsicht[];
}

export interface ForschungAnsicht {
  muenzen: number;
  /** Die Familien dieser Seite. */
  familien: FamilieAnsicht[];
  seite: number;
  seiten: number;
  /** Ausschließen-Schalter: Klick auf eine freie Waffe blendet sie aus oder ein. */
  ausschliessen: boolean;
  poolGroesse: number;
  abzugProzent: number;
  meldung: string;
  /** Rückfrage vor dem Kauf (Name, Preis) oder null. */
  frage: { name: string; preis: number } | null;
}

const X0 = 60;
const Y0 = 150;
const KACHEL_B = 480;
const KACHEL_H = 112;
const LUECKE_X = 20;
const LUECKE_Y = 10;
const FELD_Y = 32;
const FELD_H = 74;
const FELD_LUECKE = 6;

/** Lage der Kachel Nr. i der Seite. */
function kachelFeld(i: number): Feld {
  const spalte = i % 3;
  const zeile = Math.floor(i / 3);
  return {
    x: X0 + spalte * (KACHEL_B + LUECKE_X),
    y: Y0 + zeile * (KACHEL_H + LUECKE_Y),
    b: KACHEL_B,
    h: KACHEL_H,
  };
}

/** Lage des Stufen-Feldes s (0 bis 3) in der Kachel k. */
function stufenFeld(k: Feld, s: number): Feld {
  const b = Math.floor((KACHEL_B - 16 - 3 * FELD_LUECKE) / 4);
  return { x: k.x + 8 + s * (b + FELD_LUECKE), y: k.y + FELD_Y, b, h: FELD_H };
}

const DIALOG: Feld = { x: 520, y: 330, b: 560, h: 240 };

export const FORSCHUNG_KNOEPFE = {
  zurueck: knopfBei('zurueck', 60, 820, 240, 56, T.zurueck, 'ESC'),
  modus: knopfBei('modus', 330, 820, 330, 56, T.ausAus, 'A'),
  zurueckSeite: knopfBei('seite:-1', 1050, 820, 90, 56, '◀'),
  vorSeite: knopfBei('seite:1', 1310, 820, 90, 56, '▶'),
  ja: knopfBei('kaufJa', 570, 490, 220, 56, T.ja),
  nein: knopfBei('kaufNein', 810, 490, 220, 56, T.nein),
};

/** Alle Knöpfe: bei offener Rückfrage nur Ja und Nein, sonst Stufen-Felder und die festen Knöpfe. */
export function forschungKnoepfe(a: ForschungAnsicht): Knopf[] {
  const K = FORSCHUNG_KNOEPFE;
  if (a.frage) return [K.ja, K.nein];
  const felder: Knopf[] = [];
  a.familien.forEach((f, i) => {
    const k = kachelFeld(i);
    f.kacheln.forEach((s, n) =>
      felder.push({ id: `waffe:${s.id}`, feld: stufenFeld(k, n), text: s.name }),
    );
  });
  const knoepfe = [K.zurueck, K.modus];
  if (a.seiten > 1) knoepfe.push(K.zurueckSeite, K.vorSeite);
  return [...felder, ...knoepfe];
}

/** Zeichnet Text in einer Zeile und verkleinert die Schrift, bis er in die Breite b passt. */
function textPassend(
  c: CanvasRenderingContext2D,
  t: string,
  x: number,
  y: number,
  b: number,
  groesse: number,
  farbe: string,
  ausrichtung: CanvasTextAlign = 'left',
  gewicht = 800,
): void {
  c.save();
  c.textAlign = ausrichtung;
  c.textBaseline = 'middle';
  c.fillStyle = farbe;
  let g = groesse;
  for (; g > 8; g--) {
    c.font = `${gewicht} ${g}px ${SCHRIFT}`;
    sperrung(c, 0);
    if (c.measureText(t).width <= b) break;
  }
  c.fillText(t, x, y);
  c.restore();
}

function zeichneStufe(
  c: CanvasRenderingContext2D,
  f: Feld,
  s: KachelAnsicht,
  hover: boolean,
): void {
  const farbe =
    s.zustand === 'frei'
      ? NEON.gruen
      : s.zustand === 'aus'
        ? NEON.pink
        : s.zustand === 'naechste'
          ? s.kaufbar
            ? NEON.gelb
            : NEON.cyan
          : '#7d8499';
  const gedimmt = s.zustand === 'gesperrt' || s.zustand === 'aus';
  c.save();
  c.fillStyle = s.zustand === 'frei' ? 'rgba(10, 40, 26, 0.7)' : 'rgba(2, 3, 10, 0.72)';
  abgeschraegt(c, f, 6);
  c.fill();
  c.strokeStyle = farbe;
  c.lineWidth = hover || s.kaufbar ? 2.4 : 1.4;
  c.globalAlpha = hover ? 1 : gedimmt ? 0.5 : 0.85;
  abgeschraegt(c, f, 6);
  c.stroke();
  c.restore();
  const ia = gedimmt ? 0.6 : 1;
  c.save();
  c.globalAlpha = ia;
  textPassend(c, T.stufen[s.stufe - 1]!, f.x + 8, f.y + 14, 30, 15, farbe, 'left', 900);
  textPassend(c, s.name, f.x + 8, f.y + 33, f.b - 14, 12, '#dfe6f5');
  if (s.zustand === 'aus') {
    c.strokeStyle = NEON.pink;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(f.x + 6, f.y + f.h - 8);
    c.lineTo(f.x + f.b - 6, f.y + 6);
    c.stroke();
  }
  const zeile = f.y + f.h - 12;
  if (s.zustand === 'frei') textPassend(c, T.frei, f.x + 8, zeile, f.b - 14, 11, farbe);
  else if (s.zustand === 'aus')
    textPassend(c, T.ausgeschlossen, f.x + 8, zeile, f.b - 14, 11, farbe);
  else if (s.zustand === 'gesperrt')
    textPassend(c, T.gesperrt, f.x + 8, zeile, f.b - 14, 11, farbe);
  else {
    // XP-Fortschritt bis zur Schwelle und der Preis
    const anteil = s.ziel > 0 ? Math.min(1, s.xp / s.ziel) : 1;
    c.fillStyle = 'rgba(2, 3, 10, 0.9)';
    c.fillRect(f.x + 8, f.y + 44, f.b - 16, 6);
    c.fillStyle = NEON.cyan;
    c.fillRect(f.x + 8, f.y + 44, Math.round((f.b - 16) * anteil), 6);
    const t = s.kaufbar ? T.kaufen(s.preis) : T.fortschritt(s.xp, s.ziel, s.preis);
    textPassend(c, t, f.x + 8, zeile, f.b - 14, 11, s.kaufbar ? NEON.gelb : '#dfe6f5');
  }
  c.restore();
}

export function zeichneForschung(
  c: CanvasRenderingContext2D,
  a: ForschungAnsicht,
  hover: string | null,
): void {
  const K = FORSCHUNG_KNOEPFE;
  abdunkeln(c, 0.8);
  leuchtText(c, T.titel, 800, 84, 56, NEON.cyan, 14);
  c.save();
  c.font = `900 26px ${SCHRIFT}`;
  sperrung(c, 3);
  c.textAlign = 'right';
  c.fillStyle = NEON.gelb;
  c.fillText(`${a.muenzen} ${T.muenzen}`, 1540, 80);
  c.restore();
  textPassend(
    c,
    a.ausschliessen ? T.hinweisAus : T.hinweis,
    800,
    124,
    1400,
    14,
    '#dfe6f5',
    'center',
    700,
  );

  a.familien.forEach((f, i) => {
    const k = kachelFeld(i);
    c.save();
    c.strokeStyle = NEON.cyan;
    c.globalAlpha = 0.25;
    c.lineWidth = 1;
    c.strokeRect(k.x + 0.5, k.y + 0.5, k.b - 1, k.h - 1);
    c.restore();
    textPassend(c, f.name.toUpperCase(), k.x + 10, k.y + 16, 300, 17, NEON.cyan, 'left', 900);
    textPassend(c, T.familieXp(f.xp), k.x + k.b - 10, k.y + 16, 140, 13, '#dfe6f5', 'right', 700);
    f.kacheln.forEach((s, n) => {
      zeichneStufe(c, stufenFeld(k, n), s, hover === `waffe:${s.id}`);
    });
  });

  textPassend(
    c,
    T.pool(a.poolGroesse, a.abzugProzent),
    800,
    782,
    900,
    18,
    NEON.gruen,
    'center',
    900,
  );
  if (a.meldung) textPassend(c, a.meldung, 800, 802, 900, 14, NEON.pink, 'center', 800);
  zeichneKnopf(c, K.zurueck, { hover: hover === K.zurueck.id, groesse: 20 });
  zeichneKnopf(
    c,
    { ...K.modus, text: a.ausschliessen ? T.ausAn : T.ausAus },
    { hover: hover === K.modus.id, voll: a.ausschliessen, groesse: 17 },
  );
  if (a.seiten > 1) {
    zeichneKnopf(c, K.zurueckSeite, { hover: hover === K.zurueckSeite.id, groesse: 20 });
    zeichneKnopf(c, K.vorSeite, { hover: hover === K.vorSeite.id, groesse: 20 });
    textPassend(c, T.seite(a.seite + 1, a.seiten), 1225, 848, 150, 16, NEON.cyan, 'center', 800);
  }
  if (a.frage) zeichneRueckfrage(c, a.frage, hover);
}

function zeichneRueckfrage(
  c: CanvasRenderingContext2D,
  frage: { name: string; preis: number },
  hover: string | null,
): void {
  const K = FORSCHUNG_KNOEPFE;
  abdunkeln(c, 0.6);
  c.save();
  c.fillStyle = 'rgba(2, 3, 10, 0.94)';
  abgeschraegt(c, DIALOG, 14);
  c.fill();
  c.strokeStyle = NEON.gelb;
  c.lineWidth = 2;
  abgeschraegt(c, DIALOG, 14);
  c.stroke();
  c.restore();
  textPassend(c, frage.name.toUpperCase(), 800, 400, 500, 30, NEON.gelb, 'center', 900);
  textPassend(c, T.frage(frage.preis), 800, 450, 500, 18, '#dfe6f5', 'center');
  zeichneKnopf(c, K.ja, { hover: hover === K.ja.id, voll: true, groesse: 20 });
  zeichneKnopf(c, K.nein, { hover: hover === K.nein.id, groesse: 20 });
}

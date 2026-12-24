/**
 * Bildschirm „Forschung“ (4.3): Layout und Zeichnen. Die Waffen-Familien liegen als Kacheln im
 * Raster (2 Spalten, 5 Zeilen je Seite), jede Kachel mit einem Quadrat für das spätere Waffenbild
 * und bis zu vier Stufen-Feldern. Oben links steht das Suchfeld.
 */
import { SCHRIFT, UI } from './stil';
import { zeichneWaffenBild } from './geschoss';
import { FORSCHUNG_TEXTE as T } from '../i18n/forschung';
import { abdunkeln, kasten, knopfBei, sperrung, zeichneKnopf, type Knopf } from './menu';

import type { Feld } from './panel';

/** Familien je Seite: 2 Spalten mal 5 Zeilen. */
export const FAMILIEN_PRO_SEITE = 10;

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
  /** Alle freien Stufen sind ausgeschlossen. */
  raus: boolean;
  kacheln: KachelAnsicht[];
}

export interface ForschungAnsicht {
  /** Die Familien dieser Seite. */
  familien: FamilieAnsicht[];
  seite: number;
  seiten: number;
  /** Ausschließen-Schalter: Klick auf eine freie Waffe blendet sie aus oder ein. */
  ausschliessen: boolean;
  poolGroesse: number;
  abzugProzent: number;
  /** Familien, die komplett raus sind, und wie viele es sein dürfen. */
  raus: number;
  rausMax: number;
  /** Eingetippter Suchtext. */
  suche: string;
  meldung: string;
  /** Rückfrage vor dem Kauf (Name, Preis) oder null. */
  frage: { name: string; preis: number } | null;
}

const X0 = 60;
const Y0 = 150;
const SPALTEN = 2;
const KACHEL_B = 730;
const KACHEL_H = 120;
const LUECKE_X = 20;
const LUECKE_Y = 10;
/** Quadrat links in der Kachel, Platz für das Bild der Waffe. */
const BILD = 100;
const BILD_RAND = 10;
/** Ab hier (in der Kachel) stehen Name und Stufen. */
const INHALT_X = BILD + 2 * BILD_RAND;
const FELD_Y = 34;
const FELD_H = 76;
const FELD_LUECKE = 6;

/** Lage der Kachel Nr. i der Seite. */
function kachelFeld(i: number): Feld {
  const spalte = i % SPALTEN;
  const zeile = Math.floor(i / SPALTEN);
  return {
    x: X0 + spalte * (KACHEL_B + LUECKE_X),
    y: Y0 + zeile * (KACHEL_H + LUECKE_Y),
    b: KACHEL_B,
    h: KACHEL_H,
  };
}

/** Lage des Stufen-Feldes s (0 bis 3) in der Kachel k. */
function stufenFeld(k: Feld, s: number): Feld {
  const b = Math.floor((KACHEL_B - INHALT_X - BILD_RAND - 3 * FELD_LUECKE) / 4);
  return { x: k.x + INHALT_X + s * (b + FELD_LUECKE), y: k.y + FELD_Y, b, h: FELD_H };
}

const DIALOG: Feld = { x: 520, y: 330, b: 560, h: 240 };

export const FORSCHUNG_KNOEPFE = {
  modus: knopfBei('modus', 480, 88, 330, 50, T.ausAus),
  suche: knopfBei('suche', 60, 88, 400, 50, T.suchen),
  sucheLeeren: knopfBei('sucheLeeren', 416, 93, 40, 40, '✕'),
  zurueckSeite: knopfBei('seite:-1', 1170, 824, 90, 52, '◀'),
  vorSeite: knopfBei('seite:1', 1450, 824, 90, 52, '▶'),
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
  const knoepfe = [K.modus];
  if (a.suche) knoepfe.push(K.sucheLeeren);
  knoepfe.push(K.suche);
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
      ? UI.gruen
      : s.zustand === 'aus'
        ? UI.rot
        : s.zustand === 'naechste'
          ? s.kaufbar
            ? UI.gelb
            : UI.akzent
          : '#7d8499';
  const gedimmt = s.zustand === 'gesperrt' || s.zustand === 'aus';
  c.save();
  c.fillStyle = s.zustand === 'frei' ? 'rgba(10, 40, 26, 0.7)' : 'rgba(5, 14, 27, 0.72)';
  kasten(c, f);
  c.fill();
  c.strokeStyle = farbe;
  c.lineWidth = hover || s.kaufbar ? 2.4 : 1.4;
  c.globalAlpha = hover ? 1 : gedimmt ? 0.5 : 0.85;
  kasten(c, f);
  c.stroke();
  c.restore();
  const ia = gedimmt ? 0.6 : 1;
  c.save();
  c.globalAlpha = ia;
  textPassend(c, T.stufen[s.stufe - 1]!, f.x + 8, f.y + 15, 30, 16, farbe, 'left', 900);
  textPassend(c, s.name, f.x + 8, f.y + 35, f.b - 14, 14, '#dfe6f5');
  if (s.zustand === 'aus') {
    c.strokeStyle = UI.rot;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(f.x + 6, f.y + f.h - 8);
    c.lineTo(f.x + f.b - 6, f.y + 6);
    c.stroke();
  }
  const zeile = f.y + f.h - 12;
  if (s.zustand === 'frei') textPassend(c, T.frei, f.x + 8, zeile, f.b - 14, 12, farbe);
  else if (s.zustand === 'aus')
    textPassend(c, T.ausgeschlossen, f.x + 8, zeile, f.b - 14, 12, farbe);
  else if (s.zustand === 'gesperrt')
    textPassend(c, T.gesperrt, f.x + 8, zeile, f.b - 14, 12, farbe);
  else {
    // XP-Fortschritt bis zur Schwelle und der Preis
    const anteil = s.ziel > 0 ? Math.min(1, s.xp / s.ziel) : 1;
    c.fillStyle = 'rgba(5, 14, 27, 0.9)';
    c.fillRect(f.x + 8, f.y + 47, f.b - 16, 6);
    c.fillStyle = UI.akzent;
    c.fillRect(f.x + 8, f.y + 47, Math.round((f.b - 16) * anteil), 6);
    const t = s.kaufbar ? T.kaufen(s.preis) : T.fortschritt(s.xp, s.ziel, s.preis);
    textPassend(c, t, f.x + 8, zeile, f.b - 14, 12, s.kaufbar ? UI.gelb : '#dfe6f5');
  }
  c.restore();
}

/** Suchfeld mit Suchtext und Strich oder dem Platzhalter. */
function zeichneSuche(c: CanvasRenderingContext2D, suche: string, hover: string | null): void {
  const K = FORSCHUNG_KNOEPFE;
  const f = K.suche.feld;
  zeichneKnopf(c, { ...K.suche, text: '' }, { hover: hover === K.suche.id });
  const mitte = f.y + f.h / 2 + 1;
  if (suche) {
    textPassend(c, `${suche.toUpperCase()}|`, f.x + 18, mitte, f.b - 70, 20, '#ffffff');
    zeichneKnopf(c, K.sucheLeeren, { hover: hover === K.sucheLeeren.id, groesse: 16 });
  } else {
    c.save();
    c.globalAlpha = 0.6;
    textPassend(c, T.suchen, f.x + 18, mitte, f.b - 36, 18, UI.akzent);
    c.restore();
  }
}

/** Quadrat mit dem Geschoss der ersten Stufe; durchgestrichen, wenn die Familie komplett raus ist. */
function zeichneBildFeld(c: CanvasRenderingContext2D, k: Feld, f: FamilieAnsicht): void {
  const raus = f.raus;
  const x = k.x + BILD_RAND;
  const y = k.y + BILD_RAND;
  c.save();
  c.fillStyle = 'rgba(5, 14, 27, 0.72)';
  c.fillRect(x, y, BILD, BILD);
  c.strokeStyle = raus ? UI.rot : UI.akzent;
  c.globalAlpha = 0.55;
  c.lineWidth = 1.4;
  c.strokeRect(x, y, BILD, BILD);
  const erste = f.kacheln[0];
  if (erste) zeichneWaffenBild(c, erste.id, x + BILD / 2, y + BILD / 2, BILD * 0.24);
  if (raus) {
    c.beginPath();
    c.moveTo(x, y + BILD);
    c.lineTo(x + BILD, y);
    c.stroke();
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
  zeichneSuche(c, a.suche, hover);

  a.familien.forEach((f, i) => {
    const k = kachelFeld(i);
    c.save();
    c.strokeStyle = f.raus ? UI.rot : UI.akzent;
    c.globalAlpha = f.raus ? 0.6 : 0.25;
    c.lineWidth = 1;
    c.strokeRect(k.x + 0.5, k.y + 0.5, k.b - 1, k.h - 1);
    c.restore();
    zeichneBildFeld(c, k, f);
    const x = k.x + INHALT_X;
    const rechts = k.x + KACHEL_B - BILD_RAND;
    const farbe = f.raus ? UI.rot : UI.akzent;
    textPassend(c, f.name.toUpperCase(), x, k.y + 18, 300, 19, farbe, 'left', 900);
    const info = f.raus ? `${T.raus} · ${T.familieXp(f.xp)}` : T.familieXp(f.xp);
    textPassend(c, info, rechts, k.y + 18, 270, 14, f.raus ? farbe : '#dfe6f5', 'right', 700);
    f.kacheln.forEach((s, n) => {
      zeichneStufe(c, stufenFeld(k, n), s, hover === `waffe:${s.id}`);
    });
  });

  if (a.familien.length === 0)
    textPassend(c, T.nichtsGefunden, 800, 430, 900, 26, UI.rot, 'center', 900);

  textPassend(
    c,
    T.pool(a.poolGroesse, a.abzugProzent, a.raus, a.rausMax),
    1540,
    114,
    710,
    17,
    UI.gruen,
    'right',
    900,
  );
  if (a.meldung) textPassend(c, a.meldung, 60, 850, 1000, 18, UI.rot, 'left', 800);
  zeichneKnopf(
    c,
    { ...K.modus, text: a.ausschliessen ? T.ausAn : T.ausAus },
    { hover: hover === K.modus.id, voll: a.ausschliessen, groesse: 17 },
  );
  if (a.seiten > 1) {
    zeichneKnopf(c, K.zurueckSeite, { hover: hover === K.zurueckSeite.id, groesse: 20 });
    zeichneKnopf(c, K.vorSeite, { hover: hover === K.vorSeite.id, groesse: 20 });
    textPassend(c, T.seite(a.seite + 1, a.seiten), 1355, 851, 150, 16, UI.akzent, 'center', 800);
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
  c.fillStyle = 'rgba(5, 14, 27, 0.94)';
  kasten(c, DIALOG);
  c.fill();
  c.strokeStyle = UI.gelb;
  c.lineWidth = 2;
  kasten(c, DIALOG);
  c.stroke();
  c.restore();
  textPassend(c, frage.name.toUpperCase(), 800, 400, 500, 30, UI.gelb, 'center', 900);
  textPassend(c, T.frage(frage.preis), 800, 450, 500, 18, '#dfe6f5', 'center');
  zeichneKnopf(c, K.ja, { hover: hover === K.ja.id, voll: true, groesse: 20 });
  zeichneKnopf(c, K.nein, { hover: hover === K.nein.id, groesse: 20 });
}

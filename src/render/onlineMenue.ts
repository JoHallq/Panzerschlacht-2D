/**
 * Online-Menü: erst MATCH ERÖFFNEN / BEITRETEN, beim Beitreten der Code (Tasten A–Z und 2–9 auf dem
 * Bildschirm und auf der Tastatur). Layout als reine Funktion, dazu das Zeichnen.
 */
import { ONLINE_TEXTE as T } from '../i18n/online';
import { CODE_LAENGE, CODE_ZEICHEN } from '../net/code';
import { abdunkeln, leuchtText, zeichneKnopf, type Knopf } from './menu';
import { NEON } from './neon';
import { SCHRIFT } from './creatorLayout';

export type OnlineStufe = 'wahl' | 'code';

export interface OnlineLayout {
  knoepfe: Knopf[];
  /** Feld für die Code-Anzeige (nur in der Stufe „code“). */
  codeFeld: { x: number; y: number; b: number; h: number } | null;
}

const TASTE = 56;
const LUECKE = 8;
const SPALTEN = 8;

export function onlineLayout(stufe: OnlineStufe): OnlineLayout {
  const zurueck = (y: number): Knopf => ({
    id: 'zurueck',
    feld: { x: 640, y, b: 320, h: 70 },
    text: T.zurueck,
    taste: T.tasteEsc,
  });
  if (stufe === 'wahl') {
    return {
      knoepfe: [
        { id: 'eroeffnen', feld: { x: 540, y: 300, b: 520, h: 90 }, text: T.eroeffnen },
        { id: 'beitreten', feld: { x: 540, y: 420, b: 520, h: 90 }, text: T.beitreten },
        zurueck(600),
      ],
      codeFeld: null,
    };
  }
  const breite = SPALTEN * TASTE + (SPALTEN - 1) * LUECKE;
  const x0 = 800 - breite / 2;
  const tasten: Knopf[] = [...CODE_ZEICHEN].map((z, i) => ({
    id: `z:${z}`,
    feld: {
      x: x0 + (i % SPALTEN) * (TASTE + LUECKE),
      y: 300 + Math.floor(i / SPALTEN) * (TASTE + LUECKE),
      b: TASTE,
      h: TASTE,
    },
    text: z,
  }));
  return {
    knoepfe: [
      ...tasten,
      { id: 'loeschen', feld: { x: x0, y: 580, b: 200, h: 56 }, text: T.loeschen },
      {
        id: 'los',
        feld: { x: x0 + 220, y: 580, b: breite - 220, h: 56 },
        text: T.los,
        taste: T.tasteEnter,
      },
      zurueck(700),
    ],
    codeFeld: { x: 580, y: 190, b: 440, h: 80 },
  };
}

export interface OnlineAnsicht {
  stufe: OnlineStufe;
  code: string;
  /** Meldung (Fehler oder „VERBINDE …“) und ob es ein Fehler ist. */
  meldung: string | null;
  fehler: boolean;
  /** BEITRETEN geht erst mit vollständigem Code. */
  beitretenAktiv: boolean;
}

export function zeichneOnline(
  c: CanvasRenderingContext2D,
  l: OnlineLayout,
  a: OnlineAnsicht,
  hover: string | null,
): void {
  abdunkeln(c, 0.55);
  c.save();
  c.fillStyle = 'rgba(2, 3, 10, 0.72)';
  c.fillRect(300, 30, 1000, 840);
  c.strokeStyle = NEON.cyan;
  c.globalAlpha = 0.35;
  c.strokeRect(300, 30, 1000, 840);
  c.restore();
  leuchtText(c, T.titel, 800, 120, 48, NEON.cyan, 14);

  if (l.codeFeld) {
    const f = l.codeFeld;
    c.save();
    c.font = `800 13px ${SCHRIFT}`;
    c.fillStyle = NEON.cyan;
    c.globalAlpha = 0.85;
    c.textAlign = 'center';
    c.fillText(T.codeKopf, 800, f.y - 12);
    c.strokeStyle = NEON.cyan;
    c.globalAlpha = 0.5;
    c.strokeRect(f.x, f.y, f.b, f.h);
    c.restore();
    const anzeige = a.code.padEnd(CODE_LAENGE, '·');
    leuchtText(c, anzeige.split('').join(' '), 800, f.y + 58, 52, NEON.gelb, 10);
  }
  for (const k of l.knoepfe) {
    const gedimmt = k.id === 'los' && !a.beitretenAktiv;
    zeichneKnopf(c, k, {
      hover: hover === k.id && !gedimmt,
      voll: k.id === 'los' && a.beitretenAktiv,
      groesse: k.id.startsWith('z:') ? 24 : 26,
    });
  }
  c.save();
  c.font = `800 18px ${SCHRIFT}`;
  c.textAlign = 'center';
  c.fillStyle = a.fehler ? NEON.pink : NEON.cyan;
  if (a.meldung) c.fillText(a.meldung, 800, a.stufe === 'code' ? 674 : 560);
  else if (a.stufe === 'code') {
    c.globalAlpha = 0.7;
    c.font = `600 14px ${SCHRIFT}`;
    c.fillText(T.codeHinweis, 800, 674);
  }
  c.restore();
}

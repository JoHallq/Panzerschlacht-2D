/**
 * Online-Menü: erst Namensfeld, MATCH ERÖFFNEN / BEITRETEN, beim Beitreten der Code (Tasten A–Z und
 * 2–9 auf dem Bildschirm und auf der Tastatur). Ein Klick aufs Namensfeld öffnet die Bildschirm-
 * Tastatur für den Namen (Stufe „name“). Layout als reine Funktion, dazu das Zeichnen.
 */
import { SCHRIFT, UI } from './stil';
import { ONLINE_TEXTE as T } from '../i18n/online';
import { CODE_LAENGE, CODE_ZEICHEN } from '../net/code';
import { NAME_MAX } from '../net/name';
import { abdunkeln, leuchtText, zeichneKnopf, type Knopf } from './menu';

import { istTouch } from './touchModus';

export type OnlineStufe = 'wahl' | 'code' | 'name';

/** Zeichen der Namens-Tastatur (dazu kommt das Leerzeichen als eigene Taste „z: “). */
export const NAME_ZEICHEN = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

interface Rechteck {
  x: number;
  y: number;
  b: number;
  h: number;
}

export interface OnlineLayout {
  knoepfe: Knopf[];
  /** Feld für die Code-Anzeige (nur in der Stufe „code“). */
  codeFeld: Rechteck | null;
  /** Feld für den Namen (Stufen „wahl“ und „name“); in „wahl“ zugleich der Knopf `name`. */
  nameFeld: Rechteck | null;
}

const TASTE = 56;
const LUECKE = 8;
const SPALTEN = 8;
const BREITE = SPALTEN * TASTE + (SPALTEN - 1) * LUECKE;
const X0 = 800 - BREITE / 2;

function tastenRaster(zeichen: string, y0: number): Knopf[] {
  return [...zeichen].map((z, i) => ({
    id: `z:${z}`,
    feld: {
      x: X0 + (i % SPALTEN) * (TASTE + LUECKE),
      y: y0 + Math.floor(i / SPALTEN) * (TASTE + LUECKE),
      b: TASTE,
      h: TASTE,
    },
    text: z,
  }));
}

export function onlineLayout(stufe: OnlineStufe): OnlineLayout {
  const zurueck = (y: number): Knopf => ({
    id: 'zurueck',
    feld: { x: 640, y, b: 320, h: 70 },
    text: T.zurueck,
    taste: T.tasteEsc,
  });
  const nameFeld: Rechteck = { x: 580, y: 190, b: 440, h: 80 };
  if (stufe === 'wahl') {
    return {
      knoepfe: [
        { id: 'name', feld: nameFeld, text: '' },
        { id: 'eroeffnen', feld: { x: 540, y: 330, b: 520, h: 90 }, text: T.eroeffnen },
        { id: 'beitreten', feld: { x: 540, y: 450, b: 520, h: 90 }, text: T.beitreten },
        zurueck(620),
      ],
      codeFeld: null,
      nameFeld,
    };
  }
  if (stufe === 'name') {
    // 36 Zeichen in 5 Reihen, darunter Löschen, Leerzeichen und FERTIG
    const unten = 300 + 5 * (TASTE + LUECKE) + 8;
    return {
      knoepfe: [
        ...tastenRaster(NAME_ZEICHEN, 300),
        { id: 'loeschen', feld: { x: X0, y: unten, b: 150, h: 56 }, text: T.loeschen },
        { id: 'z: ', feld: { x: X0 + 170, y: unten, b: 150, h: 56 }, text: T.leerzeichen },
        {
          id: 'los',
          feld: { x: X0 + 340, y: unten, b: BREITE - 340, h: 56 },
          text: T.fertig,
          taste: T.tasteEnter,
        },
        zurueck(unten + 80),
      ],
      codeFeld: null,
      nameFeld,
    };
  }
  return {
    knoepfe: [
      ...tastenRaster(CODE_ZEICHEN, 300),
      { id: 'loeschen', feld: { x: X0, y: 580, b: 200, h: 56 }, text: T.loeschen },
      {
        id: 'los',
        feld: { x: X0 + 220, y: 580, b: BREITE - 220, h: 56 },
        text: T.los,
        taste: T.tasteEnter,
      },
      zurueck(700),
    ],
    codeFeld: { x: 580, y: 190, b: 440, h: 80 },
    nameFeld: null,
  };
}

export interface OnlineAnsicht {
  stufe: OnlineStufe;
  code: string;
  name: string;
  /** Meldung (Fehler oder „VERBINDE …“) und ob es ein Fehler ist. */
  meldung: string | null;
  fehler: boolean;
  /** BEITRETEN geht erst mit vollständigem Code. */
  beitretenAktiv: boolean;
}

function feldRahmen(c: CanvasRenderingContext2D, f: Rechteck, kopf: string, hell: boolean): void {
  c.save();
  c.font = `800 13px ${SCHRIFT}`;
  c.fillStyle = UI.akzent;
  c.globalAlpha = 0.85;
  c.textAlign = 'center';
  c.fillText(kopf, 800, f.y - 12);
  c.strokeStyle = UI.akzent;
  c.globalAlpha = hell ? 0.9 : 0.5;
  c.strokeRect(f.x, f.y, f.b, f.h);
  c.restore();
}

export function zeichneOnline(
  c: CanvasRenderingContext2D,
  l: OnlineLayout,
  a: OnlineAnsicht,
  hover: string | null,
): void {
  abdunkeln(c, 0.55);
  c.save();
  c.fillStyle = 'rgba(5, 14, 27, 0.72)';
  c.fillRect(300, 30, 1000, 840);
  c.strokeStyle = UI.akzent;
  c.globalAlpha = 0.35;
  c.strokeRect(300, 30, 1000, 840);
  c.restore();
  leuchtText(c, T.titel, 800, 120, 48, UI.akzent, 14);

  if (l.codeFeld) {
    const f = l.codeFeld;
    feldRahmen(c, f, T.codeKopf, false);
    const anzeige = a.code.padEnd(CODE_LAENGE, '·');
    leuchtText(c, anzeige.split('').join(' '), 800, f.y + 58, 52, UI.gelb, 10);
  }
  if (l.nameFeld) {
    const f = l.nameFeld;
    feldRahmen(c, f, T.nameKopf, hover === 'name' || a.stufe === 'name');
    // in der Namens-Stufe blinkt kein Cursor, der Strich am Ende zeigt die Eingabe
    const text = a.name + (a.name.length < NAME_MAX ? '_' : '');
    leuchtText(c, text, 800, f.y + 54, a.name.length > 9 ? 32 : 40, UI.gelb, 8);
  }
  for (const k of l.knoepfe) {
    if (k.id === 'name') continue; // das Feld zeichnet oben schon
    const gedimmt = k.id === 'los' && a.stufe === 'code' && !a.beitretenAktiv;
    zeichneKnopf(c, k, {
      hover: hover === k.id && !gedimmt,
      voll: k.id === 'los' && (a.stufe === 'name' || a.beitretenAktiv),
      groesse: k.id.startsWith('z:') ? 24 : 26,
    });
  }
  c.save();
  c.font = `800 18px ${SCHRIFT}`;
  c.textAlign = 'center';
  c.fillStyle = a.fehler ? UI.rot : UI.akzent;
  const yMeldung = a.stufe === 'wahl' ? 580 : a.stufe === 'name' ? 292 : 674;
  if (a.meldung) c.fillText(a.meldung, 800, yMeldung);
  else if (istTouch()) {
    // ohne Tasten auch keine Tipp-Hinweise
  } else if (a.stufe !== 'wahl') {
    c.globalAlpha = 0.7;
    c.font = `600 14px ${SCHRIFT}`;
    c.fillText(a.stufe === 'code' ? T.codeHinweis : T.nameHinweis, 800, yMeldung);
  } else {
    c.globalAlpha = 0.7;
    c.font = `600 14px ${SCHRIFT}`;
    c.fillText(T.nameHinweisWahl, 800, 300);
  }
  c.restore();
}

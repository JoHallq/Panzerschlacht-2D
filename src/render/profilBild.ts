/** Profil-Bildschirm: Name, Level, XP, Münzen, Prestige-Punkte und die Knöpfe für den Code. */
import { PROFIL_TEXTE as T } from '../i18n/profil';
import { SCHRIFT } from './creatorLayout';
import { abdunkeln, leuchtText, sperrung, zeichneKnopf, type Knopf } from './menu';
import { NEON } from './neon';
import { zeichneXpLeiste } from './profilAnzeige';

export type ProfilStufe = 'start' | 'bestaetigen' | 'code';

export interface ProfilDaten {
  stufe: ProfilStufe;
  name: string;
  level: number;
  xp: number;
  anteil: number;
  bisNaechstes: number;
  muenzen: number;
  prestige: number;
  meldung: string | null;
  fehler: boolean;
  /** Stufe „code“: der Code zum Markieren; Stufe „bestaetigen“: Zeile über den neuen Stand. */
  text: string;
}

function knopf(id: string, x: number, y: number, b: number, text: string, taste?: string): Knopf {
  return { id, feld: { x, y, b, h: 64 }, text, taste };
}

export function profilKnoepfe(stufe: ProfilStufe): Knopf[] {
  if (stufe === 'bestaetigen') {
    return [knopf('ja', 470, 640, 320, T.ja), knopf('nein', 810, 640, 320, T.nein, T.tasteEsc)];
  }
  if (stufe === 'code') return [knopf('zurueck', 640, 760, 320, T.zurueck, T.tasteEsc)];
  return [
    knopf('kopieren', 470, 600, 320, T.kopieren),
    knopf('einfuegen', 810, 600, 320, T.einfuegen),
    knopf('zurueck', 640, 700, 320, T.zurueck, T.tasteEsc),
  ];
}

function zeile(
  c: CanvasRenderingContext2D,
  name: string,
  wert: string,
  y: number,
  f: string,
): void {
  c.textAlign = 'left';
  c.font = `600 18px ${SCHRIFT}`;
  sperrung(c, 1);
  c.fillStyle = '#dfe6f5';
  c.fillText(name, 560, y);
  c.textAlign = 'right';
  c.font = `800 24px ${SCHRIFT}`;
  c.fillStyle = f;
  c.fillText(wert, 1040, y);
}

/** Text in Zeilen von höchstens `n` Zeichen brechen (der Code hat keine Leerzeichen). */
function umbrechen(text: string, n: number): string[] {
  const z: string[] = [];
  for (let i = 0; i < text.length; i += n) z.push(text.slice(i, i + n));
  return z;
}

export function zeichneProfil(
  c: CanvasRenderingContext2D,
  d: ProfilDaten,
  hover: string | null,
): void {
  abdunkeln(c, 0.7);
  leuchtText(c, T.titel, 800, 130, 64, NEON.cyan, 14);
  c.save();
  if (d.stufe === 'code') {
    c.fillStyle = 'rgba(2, 3, 10, 0.8)';
    c.fillRect(300, 190, 1000, 520);
    c.strokeStyle = NEON.cyan;
    c.globalAlpha = 0.4;
    c.strokeRect(300, 190, 1000, 520);
    c.globalAlpha = 1;
    c.textAlign = 'left';
    c.font = `600 16px Consolas, monospace`;
    c.fillStyle = '#dfe6f5';
    umbrechen(d.text, 90)
      .slice(0, 24)
      .forEach((s, i) => c.fillText(s, 320, 225 + i * 20));
    c.textAlign = 'center';
    c.font = `800 16px ${SCHRIFT}`;
    sperrung(c, 2);
    c.fillStyle = NEON.gelb;
    c.fillText(d.meldung ?? '', 800, 740);
  } else if (d.stufe === 'bestaetigen') {
    c.textAlign = 'center';
    c.font = `900 30px ${SCHRIFT}`;
    sperrung(c, 3);
    c.fillStyle = NEON.pink;
    c.fillText(T.ersetzenFrage, 800, 400);
    c.font = `800 22px ${SCHRIFT}`;
    c.fillStyle = NEON.cyan;
    c.fillText(d.text, 800, 460);
  } else {
    c.fillStyle = 'rgba(2, 3, 10, 0.72)';
    c.fillRect(520, 180, 560, 380);
    c.strokeStyle = NEON.cyan;
    c.globalAlpha = 0.35;
    c.strokeRect(520, 180, 560, 380);
    c.globalAlpha = 1;
    c.textAlign = 'center';
    c.font = `900 34px ${SCHRIFT}`;
    sperrung(c, 4);
    c.fillStyle = NEON.pink;
    c.fillText(d.name, 800, 232);
    zeile(c, T.level, String(d.level), 292, NEON.cyan);
    zeichneXpLeiste(c, 560, 308, 480, 8, d.anteil);
    c.textAlign = 'center';
    c.font = `600 13px ${SCHRIFT}`;
    c.fillStyle = '#dfe6f5';
    c.fillText(T.naechstes(d.bisNaechstes), 800, 342);
    zeile(c, T.xp, String(d.xp), 396, NEON.cyan);
    zeile(c, T.muenzen, String(d.muenzen), 446, NEON.gelb);
    zeile(c, T.prestige, String(d.prestige), 496, NEON.gruen);
    c.textAlign = 'center';
    c.font = `500 13px ${SCHRIFT}`;
    sperrung(c, 1);
    c.fillStyle = '#dfe6f5';
    c.globalAlpha = 0.7;
    c.fillText(T.hinweis, 800, 540);
    c.globalAlpha = 1;
    c.font = `800 18px ${SCHRIFT}`;
    sperrung(c, 2);
    c.fillStyle = d.fehler ? NEON.pink : NEON.gelb;
    c.fillText(d.meldung ?? '', 800, 585 - 0);
  }
  c.restore();
  for (const k of profilKnoepfe(d.stufe)) {
    zeichneKnopf(c, k, { hover: hover === k.id, voll: k.id === 'ja', groesse: 22 });
  }
}

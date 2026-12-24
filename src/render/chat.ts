/**
 * Chat im Match: Taste T öffnet das Eingabefeld über der Leiste, darüber stehen die letzten
 * Nachrichten. Zu ist nur die Sprechblase am Panzer zu sehen. Nur am Touch-Gerät (keine Taste T) gibt
 * es einen kleinen Knopf neben Pause.
 */
import { SCHRIFT, UI } from './stil';
import { kasten, sperrung, zeichneKnopf, type Knopf } from './menu';
import { LEISTE_OBEN, type Feld } from './panelLayout';
import { umbrechen } from './textHilfe';
import { istTouch } from './touchModus';
import { zeichneZeichen } from './zeichen';

export const CHAT_KNOPF: Knopf = {
  id: 'chat',
  feld: { x: 1456, y: 22, b: 62, h: 40 },
  text: '',
};

/** Das Eingabefeld, solange der Chat offen ist. */
export const CHAT_FELD: Feld = { x: 420, y: LEISTE_OBEN - 60, b: 760, h: 46 };
const ZEILE_H = 26;
const BLASE_B = 250;
/** Längere Wörter werden in der Sprechblase zerlegt. */
const WORT_MAX = 20;

/** Der Chat-Knopf, nur am Touch-Gerät. */
export function chatKnoepfe(): Knopf[] {
  return istTouch() ? [CHAT_KNOPF] : [];
}

/** Eine Nachricht mit dem Namen in der Farbe des Panzers. */
export interface ChatZeile {
  name: string;
  text: string;
  farbe: string;
  alpha: number;
}

/** entwurf = angefangener Text bei offenem Eingabefeld, sonst null. */
export function zeichneChat(
  c: CanvasRenderingContext2D,
  entwurf: string | null,
  zeilen: readonly ChatZeile[],
  hover: string | null,
): void {
  const offen = entwurf !== null;
  for (const k of chatKnoepfe()) {
    zeichneKnopf(c, k, { hover: hover === k.id, voll: offen });
    zeichneZeichen(c, 'blase', k.feld.x + k.feld.b / 2, k.feld.y + k.feld.h / 2, 13, UI.akzent);
  }
  const f = CHAT_FELD;
  const oben = f.y - 8 - zeilen.length * ZEILE_H;
  c.save();
  c.textBaseline = 'middle';
  c.textAlign = 'left';
  zeilen.forEach((z, i) => {
    const y = oben + i * ZEILE_H;
    c.globalAlpha = z.alpha;
    c.fillStyle = 'rgba(5, 14, 27, 0.82)';
    c.fillRect(f.x, y, f.b, ZEILE_H);
    c.font = `800 15px ${SCHRIFT}`;
    c.fillStyle = z.farbe;
    c.fillText(z.name, f.x + 12, y + ZEILE_H / 2 + 1);
    const x = f.x + 22 + c.measureText(z.name).width;
    c.font = `600 15px ${SCHRIFT}`;
    c.fillStyle = UI.hell;
    c.fillText(z.text, x, y + ZEILE_H / 2 + 1, f.x + f.b - 10 - x);
  });
  c.globalAlpha = 1;
  if (offen) {
    c.fillStyle = 'rgba(5, 14, 27, 0.94)';
    c.fillRect(f.x, f.y, f.b, f.h);
    c.strokeStyle = UI.hell;
    c.lineWidth = 1.5;
    c.strokeRect(f.x, f.y, f.b, f.h);
    const my = f.y + f.h / 2;
    zeichneZeichen(c, 'blase', f.x + 24, my, 11, UI.akzent);
    c.beginPath();
    c.rect(f.x + 44, f.y, f.b - 56, f.h);
    c.clip();
    c.font = `600 19px ${SCHRIFT}`;
    c.fillStyle = UI.hell;
    // ist der Text breiter als das Feld, sieht man sein Ende
    const b = c.measureText(entwurf).width;
    const x = Math.min(f.x + 46, f.x + f.b - 18 - b);
    c.fillText(entwurf, x, my + 1);
    if (performance.now() % 1000 < 600) c.fillRect(x + b + 2, my - 11, 2, 22);
  }
  c.restore();
}

/** Sprechblase mit Spitze nach unten über (x, y), langer Text in mehreren Zeilen; alpha 0 bis 1. */
export function zeichneBlase(
  c: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  farbe: string,
  alpha: number,
): void {
  c.save();
  c.font = `800 14px ${SCHRIFT}`;
  sperrung(c, 0.5);
  const teilbar = text.replace(new RegExp(`\\S{${WORT_MAX}}(?=\\S)`, 'gu'), '$& ');
  const zeilen = umbrechen(c, teilbar, BLASE_B);
  const b = Math.max(...zeilen.map((z) => c.measureText(z).width)) + 24;
  const h = 10 + zeilen.length * 18;
  // am Bildrand bleibt die Blase ganz im Bild, die Spitze zeigt weiter auf den Panzer
  const links = Math.max(6, Math.min(1594 - b, x - b / 2));
  c.globalAlpha = alpha;
  c.fillStyle = 'rgba(5, 14, 27, 0.9)';
  kasten(c, { x: links, y: y - h, b, h });
  c.fill();
  c.strokeStyle = farbe;
  c.lineWidth = 1.5;
  c.stroke();
  c.beginPath();
  c.moveTo(x - 6, y);
  c.lineTo(x + 6, y);
  c.lineTo(x, y + 8);
  c.closePath();
  c.fill();
  c.stroke();
  c.fillStyle = '#ffffff';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  zeilen.forEach((z, i) => c.fillText(z, links + b / 2, y - h + 15 + i * 18));
  c.restore();
}

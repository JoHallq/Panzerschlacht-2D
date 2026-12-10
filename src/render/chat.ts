/** Schnell-Chat im Match: Knopf, Liste der Sätze und Sprechblase über dem Panzer. */
import { CHAT_SAETZE, CHAT_TEXTE } from '../i18n/online';
import { SCHRIFT } from './creatorLayout';
import { abgeschraegt, sperrung, zeichneKnopf, type Knopf } from './menu';
import { NEON } from './neon';

export const CHAT_KNOPF: Knopf = {
  id: 'chat',
  feld: { x: 1448, y: 22, b: 70, h: 40 },
  text: CHAT_TEXTE.knopf,
  taste: CHAT_TEXTE.taste,
};

const LISTE_X = 24;
const LISTE_Y = 280;
const LISTE_B = 230;
const LISTE_H = 38;
const LISTE_LUECKE = 4;

/** Knöpfe des Chats: der kleine Knopf immer, die Sätze nur bei offener Liste. */
export function chatKnoepfe(offen: boolean): Knopf[] {
  const liste = offen
    ? CHAT_SAETZE.map((satz, i): Knopf => ({
        id: `chat:${i}`,
        feld: {
          x: LISTE_X,
          y: LISTE_Y + i * (LISTE_H + LISTE_LUECKE),
          b: LISTE_B,
          h: LISTE_H,
        },
        text: satz,
        taste: String(i + 1),
      }))
    : [];
  return [CHAT_KNOPF, ...liste];
}

export function zeichneChat(
  c: CanvasRenderingContext2D,
  offen: boolean,
  hover: string | null,
): void {
  zeichneKnopf(c, CHAT_KNOPF, { hover: hover === CHAT_KNOPF.id, voll: offen, groesse: 14 });
  if (!offen) return;
  c.save();
  c.font = `800 12px ${SCHRIFT}`;
  sperrung(c, 2);
  c.fillStyle = NEON.cyan;
  c.globalAlpha = 0.85;
  c.fillText(CHAT_TEXTE.titel, LISTE_X, LISTE_Y - 10);
  c.restore();
  for (const k of chatKnoepfe(true).slice(1)) {
    zeichneKnopf(c, k, { hover: hover === k.id, groesse: 15 });
  }
}

/** Sprechblase mit Spitze nach unten über (x, y); alpha 0 bis 1. */
export function zeichneBlase(
  c: CanvasRenderingContext2D,
  satz: string,
  x: number,
  y: number,
  farbe: string,
  alpha: number,
): void {
  c.save();
  c.font = `800 14px ${SCHRIFT}`;
  sperrung(c, 1);
  const b = c.measureText(satz).width + 24;
  const h = 28;
  const feld = { x: x - b / 2, y: y - h, b, h };
  c.globalAlpha = alpha;
  c.fillStyle = 'rgba(2, 3, 10, 0.85)';
  abgeschraegt(c, feld, 6);
  c.fill();
  c.strokeStyle = farbe;
  c.lineWidth = 1.5;
  c.stroke();
  c.beginPath();
  c.moveTo(x - 6, y);
  c.lineTo(x + 6, y);
  c.lineTo(x, y + 8);
  c.closePath();
  c.fillStyle = 'rgba(2, 3, 10, 0.85)';
  c.fill();
  c.stroke();
  c.fillStyle = '#ffffff';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(satz, x, y - h / 2 + 1);
  c.restore();
}

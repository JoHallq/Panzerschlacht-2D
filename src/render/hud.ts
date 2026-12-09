import { TEXTE } from '../i18n/de';
import { NEON, leuchten } from './neon';

const SCHRIFT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

function sperrung(c: CanvasRenderingContext2D, px: number): void {
  // letterSpacing gibt es nicht in jedem Browser, dann bleibt die Schrift eben enger.
  (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${px}px`;
}

/** Anzeige oben links: „RUNDE 01“ und „WIND“ mit Pfeil (bei Wind 0 ohne), in Cyan mit Leuchten. */
export function zeichneAnzeige(c: CanvasRenderingContext2D, runde: number, wind: number): void {
  const rundeText = `${TEXTE.runde} ${String(runde).padStart(2, '0')}`;
  const windText = `${TEXTE.wind} ${Math.abs(wind)}`;
  const x = 32;
  c.save();
  c.textBaseline = 'alphabetic';
  c.fillStyle = NEON.cyan;
  const textZeichnen = (): void => {
    c.font = `800 26px ${SCHRIFT}`;
    sperrung(c, 4);
    c.globalAlpha = 1;
    c.fillText(rundeText, x, 52);
    c.font = `800 18px ${SCHRIFT}`;
    sperrung(c, 3);
    c.globalAlpha = 0.8;
    c.fillText(windText, x, 82);
  };
  // Pfeil rechts neben dem Wind-Text
  c.font = `800 18px ${SCHRIFT}`;
  sperrung(c, 3);
  const breite = c.measureText(windText).width;
  const ax = x + breite + 14;
  const r = wind < 0 ? -1 : 1;
  const pfeil = (): void => {
    c.globalAlpha = 1;
    c.strokeStyle = NEON.cyan;
    c.lineWidth = 2;
    c.lineJoin = 'miter';
    c.beginPath();
    const pts: [number, number][] = [
      [0, -3],
      [22, -3],
      [22, -8],
      [34, 0],
      [22, 8],
      [22, 3],
      [0, 3],
    ];
    pts.forEach(([px, py], i) => {
      const X = r > 0 ? ax + px : ax + 34 - px;
      const Y = 76 + py;
      if (i === 0) c.moveTo(X, Y);
      else c.lineTo(X, Y);
    });
    c.closePath();
    c.stroke();
  };
  leuchten(c, NEON.cyan, 6, textZeichnen);
  textZeichnen();
  // bei Windstille kein Pfeil, sonst sieht es nach Wind aus
  if (wind !== 0) {
    leuchten(c, NEON.cyan, 5, pfeil);
    pfeil();
  }
  c.restore();
}

/** Treibstoff-Leiste unter der Wind-Anzeige. anteil: 0 bis 1. */
export function zeichneTreibstoff(c: CanvasRenderingContext2D, anteil: number): void {
  const x = 32;
  const y = 116;
  const b = 160;
  const h = 8;
  const a = Math.max(0, Math.min(1, anteil));
  c.save();
  c.font = `800 12px ${SCHRIFT}`;
  sperrung(c, 2);
  c.fillStyle = NEON.cyan;
  c.globalAlpha = 0.8;
  c.fillText(TEXTE.treibstoff, x, y - 4);
  c.globalAlpha = 1;
  c.strokeStyle = NEON.cyan;
  c.lineWidth = 1.2;
  c.strokeRect(x, y + 2, b, h);
  const fuellen = (): void => c.fillRect(x + 2, y + 4, (b - 4) * a, h - 4);
  if (a > 0) {
    leuchten(c, NEON.cyan, 5, fuellen, 1);
    fuellen();
  }
  c.restore();
}

/** Oben in der Mitte: wer am Zug ist, und die restlichen Sekunden (ohne Zahl, solange aufgelöst wird). */
export function zeichneZug(
  c: CanvasRenderingContext2D,
  breite: number,
  text: string,
  farbe: string,
  sekunden?: number,
): void {
  c.save();
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  c.font = `800 20px ${SCHRIFT}`;
  sperrung(c, 3);
  c.fillStyle = farbe;
  const mitte = breite / 2;
  const zeichne = (): void => {
    c.fillText(text, mitte, 46);
    if (sekunden !== undefined) {
      c.font = `800 30px ${SCHRIFT}`;
      c.fillStyle = sekunden <= 5 ? NEON.pink : NEON.cyan;
      c.fillText(String(sekunden), mitte, 84);
      c.font = `800 20px ${SCHRIFT}`;
      c.fillStyle = farbe;
    }
  };
  leuchten(c, farbe, 6, zeichne, 1);
  zeichne();
  c.restore();
}

/** Oben rechts: Stufe des Bots, rechtsbündig an x. */
export function zeichneBotStufe(c: CanvasRenderingContext2D, x: number, text: string): void {
  c.save();
  c.font = `800 14px ${SCHRIFT}`;
  sperrung(c, 2);
  c.textAlign = 'right';
  c.textBaseline = 'alphabetic';
  c.fillStyle = NEON.cyan;
  c.globalAlpha = 0.75;
  c.fillText(text, x, 48);
  c.restore();
}

/** Name über einem Panzer (über dem Lebensbalken), mittig an x; am Zug heller. */
export function zeichneName(
  c: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  farbe: string,
  amZug: boolean,
): void {
  c.save();
  c.font = `800 11px ${SCHRIFT}`;
  sperrung(c, 1.5);
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  c.globalAlpha = amZug ? 1 : 0.7;
  c.fillStyle = 'rgba(2, 3, 10, 0.75)';
  c.fillText(text, x + 1, y + 1);
  c.fillStyle = farbe;
  c.fillText(text, x, y);
  c.restore();
}

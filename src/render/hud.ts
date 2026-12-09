import { NEON, leuchten } from './neon';
import { muendung, type PanzerAnsicht } from './tank';

const SCHRIFT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

function sperrung(c: CanvasRenderingContext2D, px: number): void {
  // letterSpacing gibt es nicht in jedem Browser, dann bleibt die Schrift eben enger.
  (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${px}px`;
}

/** Anzeige oben links: „RUNDE 01“ und „WIND“ mit Pfeil, in Cyan mit Leuchten. */
export function zeichneAnzeige(c: CanvasRenderingContext2D, runde: number, wind: number): void {
  const rundeText = `RUNDE ${String(runde).padStart(2, '0')}`;
  const windText = `WIND ${Math.abs(wind)}`;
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
  leuchten(c, NEON.cyan, 5, pfeil);
  textZeichnen();
  pfeil();
  c.restore();
}

/** Flugbahn-Vorschau vom Rohr: gestrichelte weiße Parabel, nur der Anfang der Bahn. */
export function zeichneFlugbahnVorschau(
  c: CanvasRenderingContext2D,
  t: PanzerAnsicht,
  geschwindigkeit = 620,
  schwerkraft = 520,
  dauer = 0.75,
): void {
  const m = muendung(t);
  const vx = Math.cos(t.rohrWinkel) * geschwindigkeit;
  const vy = Math.sin(t.rohrWinkel) * geschwindigkeit;
  const bahn = (): void => {
    c.beginPath();
    const n = 40;
    for (let i = 0; i <= n; i++) {
      const s = (i / n) * dauer;
      const x = m.x + vx * s;
      const y = m.y - vy * s + 0.5 * schwerkraft * s * s;
      if (i === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();
  };
  c.save();
  c.setLineDash([4, 13]);
  c.lineCap = 'butt';
  c.lineWidth = 3;
  c.strokeStyle = '#ffffff';
  c.globalAlpha = 0.75;
  leuchten(c, NEON.cyan, 5, bahn, 1);
  bahn();
  c.restore();
}

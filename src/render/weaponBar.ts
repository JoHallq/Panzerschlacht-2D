import { NEON, leuchten } from './neon';

const SCHRIFT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
const FELD_B = 150;
const FELD_H = 40;
const ABSTAND = 10;
/** Abstand der Leiste vom unteren Rand des Spielfelds. */
const UNTEN = 44;

export interface Feld {
  x: number;
  y: number;
  b: number;
  h: number;
}

/** Wo die Felder der Waffenleiste liegen (unten in der Mitte), in Welteinheiten. */
export function waffenFelder(anzahl: number, breite: number, hoehe: number): Feld[] {
  const gesamt = anzahl * FELD_B + (anzahl - 1) * ABSTAND;
  const x0 = (breite - gesamt) / 2;
  const y = hoehe - UNTEN - FELD_H;
  return Array.from({ length: anzahl }, (_, i) => ({
    x: x0 + i * (FELD_B + ABSTAND),
    y,
    b: FELD_B,
    h: FELD_H,
  }));
}

/** Index des Felds unter dem Punkt, sonst -1. */
export function waffeBeiPunkt(felder: readonly Feld[], x: number, y: number): number {
  return felder.findIndex((f) => x >= f.x && x <= f.x + f.b && y >= f.y && y <= f.y + f.h);
}

/** Waffenleiste: ein Feld pro Waffe mit Taste und Namen, die gewählte leuchtet. */
export function zeichneWaffenleiste(
  c: CanvasRenderingContext2D,
  namen: readonly string[],
  gewaehlt: number,
  breite: number,
  hoehe: number,
): void {
  const felder = waffenFelder(namen.length, breite, hoehe);
  c.save();
  c.textBaseline = 'middle';
  felder.forEach((f, i) => {
    const aktiv = i === gewaehlt;
    c.fillStyle = aktiv ? 'rgba(42, 245, 255, 0.16)' : 'rgba(2, 3, 10, 0.55)';
    c.fillRect(f.x, f.y, f.b, f.h);
    c.strokeStyle = NEON.cyan;
    c.lineWidth = aktiv ? 2 : 1;
    c.globalAlpha = aktiv ? 1 : 0.4;
    const rahmen = (): void => c.strokeRect(f.x, f.y, f.b, f.h);
    if (aktiv) leuchten(c, NEON.cyan, 6, rahmen, 1);
    rahmen();
    c.fillStyle = NEON.cyan;
    c.font = `800 12px ${SCHRIFT}`;
    c.textAlign = 'left';
    c.globalAlpha = aktiv ? 0.9 : 0.5;
    c.fillText(String(i + 1), f.x + 10, f.y + f.h / 2);
    c.font = `${aktiv ? 800 : 600} 15px ${SCHRIFT}`;
    c.textAlign = 'center';
    c.globalAlpha = aktiv ? 1 : 0.7;
    c.fillText(namen[i] ?? '', f.x + f.b / 2 + 6, f.y + f.h / 2 + 1);
    c.globalAlpha = 1;
  });
  c.restore();
}

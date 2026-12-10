/** Punktestand im Match (Punkte-Modus und Juggernaut, 2.12): eine Zeile je Panzer unter Runde und Wind. */
import { NEON } from './neon';

const SCHRIFT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

export interface PunkteZeile {
  name: string;
  punkte: number;
  farbe: string;
  /** Ist dieser Panzer gerade der Juggernaut? Dann bekommt er einen Stern. */
  juggernaut: boolean;
}

/** Links oben, ab y = 120: Name links, Punkte rechtsbündig; der Juggernaut in Rosa. */
export function zeichnePunkte(
  c: CanvasRenderingContext2D,
  titel: string,
  zeilen: readonly PunkteZeile[],
): void {
  const x = 32;
  const breite = 170;
  c.save();
  c.textBaseline = 'alphabetic';
  c.font = `800 13px ${SCHRIFT}`;
  c.fillStyle = NEON.cyan;
  c.globalAlpha = 0.8;
  c.fillText(titel, x, 118);
  c.font = `800 15px ${SCHRIFT}`;
  zeilen.forEach((z, i) => {
    const y = 142 + i * 22;
    const name = `${z.juggernaut ? '★ ' : ''}${z.name}`;
    const farbe = z.juggernaut ? NEON.pink : z.farbe;
    c.globalAlpha = 1;
    for (const [dx, f] of [
      [1, 'rgba(2, 3, 10, 0.75)'],
      [0, farbe],
    ] as const) {
      c.fillStyle = f;
      c.textAlign = 'left';
      c.fillText(name, x + dx, y + dx);
      c.textAlign = 'right';
      c.fillText(String(z.punkte), x + breite + dx, y + dx);
    }
  });
  c.restore();
}

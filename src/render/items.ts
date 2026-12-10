/** Anzeige der Items: Schild um den Panzer und Flugbahn-Vorschau des Radars. */
import { NEON, leuchten } from './neon';

/** Schild: leuchtender Ring um den Panzer (x, y = Mitte des Panzers in Pixeln), pulsiert leicht. */
export function zeichneSchild(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  tick: number,
): void {
  const r = 26 + Math.sin(tick / 12) * 1.5;
  c.save();
  c.strokeStyle = NEON.cyan;
  c.fillStyle = 'rgba(42, 245, 255, 0.12)';
  c.lineWidth = 2.5;
  const ring = (): void => {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.stroke();
  };
  leuchten(c, NEON.cyan, 8, ring, 1);
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
  ring();
  c.restore();
}

/** Radar: gestrichelte Flugbahnen (je Geschoss eine Linie aus x0, y0, x1, y1, …). */
export function zeichneRadar(c: CanvasRenderingContext2D, bahnen: readonly number[][]): void {
  c.save();
  c.strokeStyle = NEON.gelb;
  c.lineWidth = 2;
  c.globalAlpha = 0.85;
  c.setLineDash([8, 6]);
  for (const b of bahnen) {
    if (b.length < 4) continue;
    c.beginPath();
    c.moveTo(b[0]!, b[1]!);
    for (let i = 2; i < b.length; i += 2) c.lineTo(b[i]!, b[i + 1]!);
    c.stroke();
    // Aufschlagpunkt
    c.setLineDash([]);
    c.beginPath();
    c.arc(b[b.length - 2]!, b[b.length - 1]!, 5, 0, Math.PI * 2);
    c.stroke();
    c.setLineDash([8, 6]);
  }
  c.restore();
}

/** Hinweis mitten über der Leiste, z. B. wenn der Sprung auf sein Ziel wartet. */
export function zeichneHinweis(
  c: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
): void {
  c.save();
  c.font = '800 16px system-ui, -apple-system, "Segoe UI", sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = NEON.gelb;
  leuchten(c, NEON.gelb, 6, () => c.fillText(text, x, y), 1);
  c.fillText(text, x, y);
  c.restore();
}

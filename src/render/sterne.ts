/** Sterne der Karriere (4.6): Umriss oder leuchtend gefüllt. */
import { UI } from './stil';
import { leuchten } from './neon';

/** Fünfzackiger Stern um (x, y) mit Außenradius r. */
export function sternPfad(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 === 0 ? r : r * 0.42;
    const w = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = x + Math.cos(w) * rr;
    const py = y + Math.sin(w) * rr;
    if (i === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  c.closePath();
}

/** Ein Stern: erreicht leuchtend gelb (hervorgehoben: größer und heller), sonst nur Umriss. */
export function zeichneStern(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  voll: boolean,
  neu = false,
): void {
  c.save();
  sternPfad(c, x, y, r);
  if (voll) {
    c.fillStyle = neu ? '#ffffff' : UI.gelb;
    if (neu) leuchten(c, UI.gelb, 10, () => c.fill());
    c.fill();
    c.strokeStyle = UI.gelb;
    c.lineWidth = neu ? 3 : 1.5;
    c.stroke();
  } else {
    c.fillStyle = 'rgba(5, 14, 27, 0.55)';
    c.fill();
    c.strokeStyle = 'rgba(223, 230, 245, 0.45)';
    c.lineWidth = 1.5;
    c.stroke();
  }
  c.restore();
}

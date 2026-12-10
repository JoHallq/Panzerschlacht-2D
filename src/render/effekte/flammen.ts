/** Flammen (Funke, Lagerfeuer, Fegefeuer): flackernde Zungen auf dem Boden, Neon-Gelb und Pink. */
import type { Effekt } from '../../sim/bausteine';
import { NEON, leuchten } from '../neon';

export function zeichneFlammen(c: CanvasRenderingContext2D, e: Effekt, tick: number): void {
  const st = e.st;
  const n = st['flammen.n']!;
  const takt = st['flammen.takt']!;
  const gesamt = st['flammen.brennen']! * takt;
  // gegen Ende kleiner werden
  const rest = Math.max(0, 1 - e.age / gesamt);
  const gross = 4 + st['flammen.radius']! * 0.6;
  c.save();
  c.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const x = st[`flammen.x${i}`]!;
    const y = st[`flammen.y${i}`]!;
    const flackern = Math.sin((tick + i * 7) * 0.6) * 0.25 + 0.75;
    const h = gross * (0.6 + 0.8 * rest) * flackern + 2;
    const zunge = (farbe: string, s: number): void => {
      c.strokeStyle = farbe;
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(x - 3 * s, y);
      c.quadraticCurveTo(x - 4 * s, y - h * 0.5, x + Math.sin(tick * 0.4 + i) * 2, y - h * s);
      c.quadraticCurveTo(x + 4 * s, y - h * 0.5, x + 3 * s, y);
      c.stroke();
    };
    leuchten(c, NEON.pink, 6, () => zunge(NEON.pink, 1), 1);
    zunge(NEON.gelb, 0.6);
  }
  c.restore();
}

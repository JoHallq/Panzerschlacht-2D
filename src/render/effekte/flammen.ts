/** Flammen (Funke, Lagerfeuer, Fegefeuer): flackernde Flammenbälle auf dem Boden, die ausglühen. */
import type { Effekt } from '../../sim/bausteine';
import { zeichneForm } from '../geschoss';

export function zeichneFlammen(c: CanvasRenderingContext2D, e: Effekt, tick: number): void {
  const st = e.st;
  const n = st['flammen.n']!;
  const rest = Math.max(0, 1 - e.age / (st['flammen.brennen']! * st['flammen.takt']!));
  const r = 2 + st['flammen.radius']! * 0.6;
  c.save();
  for (let i = 0; i < n; i++) {
    const x = st[`flammen.x${i}`]!;
    const y = st[`flammen.y${i}`]!;
    // drei Bälle übereinander, oben kleiner und blasser: eine Flamme
    for (let k = 2; k >= 0; k--) {
      const flackern = 0.8 + 0.2 * Math.sin((tick + i * 7 + k * 4) * 0.6);
      const g = r * (1 - k * 0.25) * (0.55 + 0.45 * rest) * flackern;
      c.globalAlpha = (1 - k * 0.25) * Math.min(1, 0.3 + rest);
      zeichneForm(
        c,
        'glut',
        '#ff5a10',
        x + Math.sin(tick * 0.3 + i + k) * k,
        y - g - k * r * 0.9,
        g,
        0,
      );
    }
  }
  c.restore();
}

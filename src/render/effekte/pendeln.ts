/** Energiekugel (Reißverschluss): leuchtende Kugel mit kurzem Funkenschweif, weiß im Kern. */
import type { Effekt } from '../../sim/bausteine';
import { NEON, leuchten } from '../neon';

export function zeichnePendeln(c: CanvasRenderingContext2D, e: Effekt, tick: number): void {
  const r = e.st['pendeln.radius']! * 0.6;
  const dir = e.st['pendeln.dir']!;
  c.save();
  for (let i = 1; i <= 4; i++) {
    c.globalAlpha = 0.5 - i * 0.1;
    c.fillStyle = NEON.cyan;
    c.beginPath();
    c.arc(e.x - dir * i * 4, e.y + Math.sin(tick + i) * 1.5, r * (1 - i * 0.15), 0, Math.PI * 2);
    c.fill();
  }
  c.globalAlpha = 1;
  c.fillStyle = NEON.cyan;
  leuchten(c, NEON.cyan, 9, () => {
    c.beginPath();
    c.arc(e.x, e.y, r, 0, Math.PI * 2);
    c.fill();
  });
  c.fillStyle = '#ffffff';
  c.beginPath();
  c.arc(e.x, e.y, r * 0.45, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

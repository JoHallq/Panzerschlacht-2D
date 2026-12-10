/** Waagerechte Kette (Horizont): ein Lichtstrahl entlang der Explosionen, der schnell verblasst. */
import type { Effekt } from '../../sim/bausteine';
import { NEON, leuchten } from '../neon';

export function zeichneWaagerecht(c: CanvasRenderingContext2D, e: Effekt): void {
  const st = e.st;
  const reich =
    Math.min(st['waagerecht.n']!, e.age / st['waagerecht.takt']! + 1) * st['waagerecht.abstand']!;
  c.save();
  c.strokeStyle = NEON.cyan;
  c.lineWidth = 1.5;
  c.globalAlpha = 0.7;
  c.setLineDash([6, 4]);
  leuchten(
    c,
    NEON.cyan,
    5,
    () => {
      c.beginPath();
      c.moveTo(e.x - reich, e.y);
      c.lineTo(e.x + reich, e.y);
      c.stroke();
    },
    1,
  );
  c.restore();
}

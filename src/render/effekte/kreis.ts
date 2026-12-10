/** Explosionen im Kreis (Gänseblümchen): dünner Ring und Punkte an den Stellen, die noch kommen. */
import type { Effekt } from '../../sim/bausteine';
import { NEON, leuchten } from '../neon';

export function zeichneKreis(c: CanvasRenderingContext2D, e: Effekt): void {
  const st = e.st;
  const n = st['kreis.n']!;
  const takt = st['kreis.takt']!;
  const t = e.age - st['kreis.start']!;
  const fertig = t < 0 ? 0 : Math.min(n, Math.floor(t / takt) + 1);
  const r = st['kreis.abstand']!;
  c.save();
  c.strokeStyle = NEON.violett;
  c.lineWidth = 1;
  c.globalAlpha = 0.5;
  c.beginPath();
  c.arc(e.x, e.y, r, 0, Math.PI * 2);
  c.stroke();
  c.globalAlpha = 1;
  for (let i = fertig; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    c.fillStyle = NEON.gelb;
    leuchten(
      c,
      NEON.gelb,
      5,
      () => {
        c.beginPath();
        c.arc(e.x + Math.cos(a) * r, e.y - Math.sin(a) * r, 2.2, 0, Math.PI * 2);
        c.fill();
      },
      1,
    );
  }
  c.restore();
}

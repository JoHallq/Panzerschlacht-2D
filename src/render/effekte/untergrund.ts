/** Explosionen im Boden (Erdloch …): Risse unter dem Einschlag, die sich bis zum nächsten Knall aufbauen. */
import type { Effekt } from '../../sim/bausteine';
import { leuchten } from '../neon';

const ROT = '#ff4a4a';

export function zeichneUntergrund(c: CanvasRenderingContext2D, e: Effekt, tick: number): void {
  const st = e.st;
  const zufall = st['untergrund.zufall'] === 1;
  const breite = zufall
    ? st['untergrund.streu']!
    : (st['untergrund.abstand']! * (st['untergrund.gesamt']! - 1)) / 2;
  const tiefe = st['untergrund.tiefe']!;
  c.save();
  c.strokeStyle = ROT;
  c.lineWidth = 1.2;
  c.globalAlpha = 0.45 + 0.25 * Math.sin(tick * 0.5);
  c.setLineDash([3, 4]);
  leuchten(
    c,
    ROT,
    5,
    () => {
      // gezackter Riss quer unter dem Einschlag
      c.beginPath();
      c.moveTo(e.x - breite, e.y + tiefe);
      const schritte = 8;
      for (let i = 1; i <= schritte; i++) {
        const x = e.x - breite + (2 * breite * i) / schritte;
        c.lineTo(x, e.y + tiefe + (i % 2 === 0 ? -3 : 3));
      }
      c.stroke();
    },
    1,
  );
  c.restore();
}

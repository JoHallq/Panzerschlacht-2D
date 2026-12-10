/** Maulwurfsauge: dünne Nadel in Flugrichtung, im Boden gestrichelt (sie fliegt hindurch). */
import { SUB_ONE, type Projectile } from '../../sim/projectile';
import { NEON, leuchten } from '../neon';

export function zeichneDurchschuss(c: CanvasRenderingContext2D, p: Projectile): void {
  const x = p.x / SUB_ONE;
  const y = p.y / SUB_ONE;
  const len = Math.hypot(p.vx, p.vy) || 1;
  const dx = p.vx / len;
  const dy = p.vy / len;
  c.save();
  c.strokeStyle = NEON.cyan;
  c.lineWidth = 1.8;
  c.lineCap = 'round';
  leuchten(
    c,
    NEON.cyan,
    6,
    () => {
      c.beginPath();
      c.moveTo(x - dx * 9, y - dy * 9);
      c.lineTo(x + dx * 3, y + dy * 3);
      c.stroke();
    },
    1,
  );
  c.restore();
}

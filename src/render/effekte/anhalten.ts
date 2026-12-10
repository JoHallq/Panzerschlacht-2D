/** Anhalten (Amboss, Bodenstoß): ein Amboss im Flug; er blinkt, solange er über dem Gegner hält. */
import { SUB_ONE, type Projectile } from '../../sim/projectile';
import { NEON, leuchten } from '../neon';

export function zeichneAnhalten(c: CanvasRenderingContext2D, p: Projectile, tick: number): void {
  const x = p.x / SUB_ONE;
  const y = p.y / SUB_ONE;
  const haelt = p.st['anhalten.stufe'] === 1;
  // im Boden gedimmt: der Bodenstoß kommt als Schatten von unten
  const farbe = p.st['wuehlen.unter'] === 1 ? NEON.violett : NEON.pink;
  c.save();
  c.strokeStyle = farbe;
  c.lineWidth = 1.6;
  c.lineJoin = 'round';
  c.globalAlpha = haelt && tick % 8 < 4 ? 0.55 : 1;
  leuchten(
    c,
    farbe,
    7,
    () => {
      c.beginPath();
      c.moveTo(x - 9, y - 6);
      c.lineTo(x + 7, y - 6);
      c.lineTo(x + 11, y - 4);
      c.lineTo(x + 6, y - 3);
      c.lineTo(x + 4, y);
      c.lineTo(x + 7, y + 3);
      c.lineTo(x - 7, y + 3);
      c.lineTo(x - 4, y);
      c.lineTo(x - 6, y - 3);
      c.lineTo(x - 9, y - 4);
      c.closePath();
      c.stroke();
    },
    1,
  );
  c.restore();
}

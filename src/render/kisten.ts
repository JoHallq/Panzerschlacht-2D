/**
 * Versorgungskisten im Neon-Stil: gelbe Kiste mit Kreuzband (Polygon), am Fallschirm darüber ein
 * eckiger Schirm in Cyan mit zwei Leinen. Leicht pendelnd, damit die schwebende Kiste lebt.
 */
import { fpToInt } from '../sim/fixed';
import { KISTE_H, KISTE_HALB, type Kiste } from '../sim/kisten';
import { NEON, leuchten } from './neon';

const SCHIRM_B = 22;
const SCHIRM_H = 12;
const LEINE = 18;

function zeichneKiste(c: CanvasRenderingContext2D, k: Kiste, tick: number): void {
  const x = fpToInt(k.x);
  const y = fpToInt(k.y);
  const schirm = k.art === 'schirm';
  c.save();
  c.translate(x, y);
  if (schirm) c.rotate(Math.sin((tick + k.id * 37) / 30) * 0.08);
  const l = -KISTE_HALB;
  const o = -KISTE_H;
  if (schirm) {
    const oben = o - LEINE;
    c.strokeStyle = 'rgba(210, 250, 255, 0.7)';
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(l + 1, o);
    c.lineTo(-SCHIRM_B + 2, oben);
    c.moveTo(-l - 1, o);
    c.lineTo(SCHIRM_B - 2, oben);
    c.stroke();
    // Schirm als flaches Polygon
    const ecken: [number, number][] = [];
    for (let i = 0; i <= 6; i++) {
      const a = Math.PI + (i / 6) * Math.PI;
      ecken.push([Math.cos(a) * SCHIRM_B, oben + Math.sin(a) * SCHIRM_H]);
    }
    c.beginPath();
    ecken.forEach(([ex, ey], i) => (i === 0 ? c.moveTo(ex, ey) : c.lineTo(ex, ey)));
    c.closePath();
    c.fillStyle = 'rgba(42, 245, 255, 0.25)';
    c.fill();
    leuchten(c, NEON.cyan, 8, () => {
      c.strokeStyle = NEON.cyan;
      c.lineWidth = 2;
      c.stroke();
    });
  }
  c.fillStyle = 'rgba(255, 194, 26, 0.3)';
  c.fillRect(l, o, 2 * KISTE_HALB, KISTE_H);
  leuchten(c, NEON.gelb, 10, () => {
    c.strokeStyle = NEON.gelb;
    c.lineWidth = 2;
    c.strokeRect(l + 1, o + 1, 2 * KISTE_HALB - 2, KISTE_H - 2);
  });
  c.strokeStyle = NEON.gelb;
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(l + 1, o + KISTE_H / 2);
  c.lineTo(-l - 1, o + KISTE_H / 2);
  c.moveTo(0, o + 1);
  c.lineTo(0, -1);
  c.stroke();
  c.restore();
}

export function zeichneKisten(
  c: CanvasRenderingContext2D,
  kisten: readonly Kiste[],
  tick: number,
): void {
  for (const k of kisten) zeichneKiste(c, k, tick);
}

/** Spürnase: Suchprojektile als blasse Punkte, der echte Schuss hell und größer. */
import { SUB_ONE, type Projectile } from '../../sim/projectile';
import { NEON, leuchten } from '../neon';

export function zeichneSpuernase(c: CanvasRenderingContext2D, p: Projectile): void {
  const x = p.x / SUB_ONE;
  const y = p.y / SUB_ONE;
  const such = p.st['spuernase.such'] === 1;
  c.save();
  c.fillStyle = such ? NEON.cyan : NEON.gelb;
  c.globalAlpha = such ? (p.st['spuernase.fertig'] === 1 ? 0.15 : 0.5) : 1;
  leuchten(
    c,
    such ? NEON.cyan : NEON.gelb,
    such ? 3 : 7,
    () => {
      c.beginPath();
      c.arc(x, y, such ? 1.5 : 3, 0, Math.PI * 2);
      c.fill();
    },
    1,
  );
  c.restore();
}

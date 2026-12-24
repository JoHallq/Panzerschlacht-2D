/** Amboss von oben (Schmiedholdt): Zielstrich am Boden, dann der fallende Amboss. */
import type { Effekt } from '../../sim/bausteine';
import { NEON, leuchten } from '../neon';

export function zeichneAmbossfall(c: CanvasRenderingContext2D, e: Effekt): void {
  const st = e.st;
  const y = st['ambossfall.y']!;
  const faellt = e.age >= st['ambossfall.verzoegerung']!;
  c.save();
  c.strokeStyle = NEON.pink;
  c.globalAlpha = 0.35;
  c.setLineDash([2, 8]);
  c.beginPath();
  c.moveTo(e.x, 0);
  c.lineTo(e.x, e.y);
  c.stroke();
  c.restore();
  if (!faellt) return;
  c.save();
  c.strokeStyle = NEON.pink;
  c.lineWidth = 1.8;
  c.lineJoin = 'round';
  leuchten(c, NEON.pink, 8, () => {
    c.beginPath();
    // Amboss: Platte oben, Taille, Fuß
    c.moveTo(e.x - 11, y - 8);
    c.lineTo(e.x + 9, y - 8);
    c.lineTo(e.x + 14, y - 5);
    c.lineTo(e.x + 8, y - 4);
    c.lineTo(e.x + 5, y);
    c.lineTo(e.x + 9, y + 4);
    c.lineTo(e.x - 9, y + 4);
    c.lineTo(e.x - 5, y);
    c.lineTo(e.x - 8, y - 4);
    c.lineTo(e.x - 11, y - 5);
    c.closePath();
    c.stroke();
  });
  c.restore();
}

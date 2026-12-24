/** Das wütende Männchen des Schmieds als Geschoss: Strichmännchen mit Armen, die wild rudern. */
import type { Projectile } from '../../sim/projectile';
import { SUB_ONE } from '../../sim/projectile';
import { NEON, leuchten } from '../neon';

export function zeichneMaennchen(c: CanvasRenderingContext2D, p: Projectile, tick: number): void {
  const x = p.x / SUB_ONE;
  const y = p.y / SUB_ONE;
  const rudern = Math.sin(tick * 0.9) * 5;
  const figur = (): void => {
    c.beginPath();
    c.arc(x, y - 6, 3, 0, Math.PI * 2); // Kopf
    c.moveTo(x, y - 3);
    c.lineTo(x, y + 4); // Rumpf
    c.moveTo(x, y - 1);
    c.lineTo(x - 5, y - 5 + rudern); // Arme
    c.moveTo(x, y - 1);
    c.lineTo(x + 5, y - 5 - rudern);
    c.moveTo(x, y + 4);
    c.lineTo(x - 3, y + 9 - rudern * 0.4); // Beine
    c.moveTo(x, y + 4);
    c.lineTo(x + 3, y + 9 + rudern * 0.4);
    c.stroke();
  };
  c.save();
  c.strokeStyle = NEON.pink;
  c.lineWidth = 1.6;
  c.lineCap = 'round';
  leuchten(c, NEON.pink, 7, figur, 1);
  // zornige Brauen
  c.strokeStyle = '#ffffff';
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(x - 2.4, y - 8);
  c.lineTo(x - 0.4, y - 6.8);
  c.moveTo(x + 2.4, y - 8);
  c.lineTo(x + 0.4, y - 6.8);
  c.stroke();
  c.restore();
}

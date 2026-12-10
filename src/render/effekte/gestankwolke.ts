/** Gestankwolke (Fischtonne): grünes Gewaber aus Kreisen, das zum Ende hin verblasst. */
import type { Effekt } from '../../sim/bausteine';
import { NEON } from '../neon';

export function zeichneGestankwolke(c: CanvasRenderingContext2D, e: Effekt, tick: number): void {
  const st = e.st;
  const gesamt = st['gestankwolke.takte']! * st['gestankwolke.takt']!;
  const r = st['gestankwolke.radius']!;
  const a = Math.min(1, (gesamt - e.age) / 12);
  const wachsen = Math.min(1, e.age / 10);
  c.save();
  for (let i = 0; i < 7; i++) {
    const w = i * 0.9 + tick * 0.03;
    const x = e.x + Math.cos(w) * r * 0.55 * wachsen;
    const y = e.y - 6 + Math.sin(w * 1.3) * r * 0.3 * wachsen - e.age * 0.15;
    const g = c.createRadialGradient(x, y, 0, x, y, r * 0.45);
    g.addColorStop(0, `rgba(61, 255, 154, ${0.35 * a})`);
    g.addColorStop(1, 'rgba(61, 255, 154, 0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, r * 0.45, 0, Math.PI * 2);
    c.fill();
  }
  c.strokeStyle = NEON.gruen;
  c.globalAlpha = 0.35 * a;
  c.setLineDash([3, 6]);
  c.beginPath();
  c.arc(e.x, e.y, r, 0, Math.PI * 2);
  c.stroke();
  c.restore();
}

/** Beben (Rüttelplatte): Druckwellen laufen vom Schützen über den Boden nach links und rechts. */
import type { Effekt } from '../../sim/bausteine';
import { NEON, leuchten } from '../neon';

export function zeichneBeben(c: CanvasRenderingContext2D, e: Effekt, tick: number): void {
  const dauer = e.st['beben.dauer']!;
  const a = Math.max(0, 1 - e.age / dauer);
  c.save();
  c.strokeStyle = NEON.gelb;
  c.lineWidth = 1.6;
  for (let k = 0; k < 3; k++) {
    const phase = ((e.age * 14 + k * 160) % 480) / 480;
    const reich = 40 + phase * 700;
    c.globalAlpha = a * (1 - phase) * 0.8;
    leuchten(
      c,
      NEON.gelb,
      5,
      () => {
        c.beginPath();
        c.ellipse(e.x, e.y, reich, reich * 0.12, 0, Math.PI, Math.PI * 2);
        c.stroke();
      },
      1,
    );
  }
  // Zickzack unter dem Schützen
  c.globalAlpha = a;
  c.beginPath();
  c.moveTo(e.x - 24, e.y);
  for (let i = 1; i <= 6; i++)
    c.lineTo(e.x - 24 + i * 8, e.y + (i % 2 ? -1 : 1) * (3 + (tick % 3)));
  c.stroke();
  c.restore();
}

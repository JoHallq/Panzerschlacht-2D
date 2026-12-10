/** Graben (Maulwurf, Baggersee): Erdhaufen am Loch und ein Maulwurf, der bei jedem Sprung hochhüpft. */
import type { Effekt } from '../../sim/bausteine';
import { NEON, leuchten } from '../neon';

export function zeichneGraben(c: CanvasRenderingContext2D, e: Effekt): void {
  const st = e.st;
  const takt = st['graben.takt']!;
  const phase = (e.age % takt) / takt;
  const hoehe = Math.sin(phase * Math.PI) * 16;
  const x = e.x;
  const y = e.y - hoehe - 4;
  c.save();
  c.strokeStyle = NEON.gelb;
  c.fillStyle = NEON.gelb;
  c.lineWidth = 1.6;
  c.lineCap = 'round';
  leuchten(
    c,
    NEON.gelb,
    7,
    () => {
      // Körper, Nase und Schaufelhände
      c.beginPath();
      c.ellipse(x, y, 5, 3.5, 0, 0, Math.PI * 2);
      c.stroke();
      c.beginPath();
      c.arc(x + 6, y + 0.5, 1.4, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.moveTo(x - 2, y + 3);
      c.lineTo(x - 5, y + 6);
      c.moveTo(x + 2, y + 3);
      c.lineTo(x + 5, y + 6);
      c.stroke();
    },
    1,
  );
  // Erdkrümel, die aus dem Loch fliegen
  c.globalAlpha = 0.7;
  c.strokeStyle = NEON.violett;
  for (let i = 0; i < 4; i++) {
    const a = (i - 1.5) * 0.5;
    c.beginPath();
    c.arc(x + Math.sin(a) * (6 + phase * 14), e.y - Math.cos(a) * phase * 10, 1.2, 0, Math.PI * 2);
    c.stroke();
  }
  c.restore();
}

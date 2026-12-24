/**
 * Energiekugel (Reißverschluss-Reihe): funkelnde Kugel, die am Boden hin und her flitzt. Die
 * schwächeren Kugeln des Quartetts sind gelb. Vom getroffenen Panzer steigt eine Säule Funken auf.
 */
import type { Effekt } from '../../sim/bausteine';
import { weapon } from '../../sim/weapons';
import { zackenPfad } from '../knall';
import { leuchten } from '../neon';

const RADIUS = 7;

export function zeichnePendeln(c: CanvasRenderingContext2D, e: Effekt, tick: number): void {
  const farbe = e.st['pendeln.schaden']! < weapon(e.weapon).damage ? '#ffe600' : '#00ffff';
  const dir = e.st['pendeln.dir']!;
  c.save();
  for (let i = 1; i <= 4; i++) {
    c.globalAlpha = 0.45 - i * 0.09;
    c.fillStyle = farbe;
    c.beginPath();
    c.arc(e.x - dir * i * 6, e.y + Math.sin(tick + i) * 1.5, RADIUS * (1 - i * 0.15), 0, 7);
    c.fill();
  }
  c.globalAlpha = 1;
  c.fillStyle = farbe;
  leuchten(c, farbe, 9, () => {
    c.beginPath();
    c.arc(e.x, e.y, RADIUS, 0, Math.PI * 2);
    c.fill();
  });
  c.fillStyle = '#ffffff';
  zackenPfad(c, e.x, e.y, RADIUS * (1.1 + 0.3 * Math.sin(tick)), 5, 0.4, tick * 0.4);
  c.fill();
  // berührt sie gerade einen Panzer?
  if (Object.entries(e.st).some(([k, v]) => k.startsWith('pendeln.k') && v === 1)) {
    c.strokeStyle = '#ffffff';
    c.lineWidth = 1.5;
    for (let i = 0; i < 12; i++) {
      const h = (tick * 4 + i * 17) % 80;
      const x = e.x + Math.sin(i * 5.3) * 11;
      c.globalAlpha = 1 - h / 80;
      c.beginPath();
      c.moveTo(x, e.y - h);
      c.lineTo(x, e.y - h - 6);
      c.stroke();
    }
  }
  c.restore();
}

/** Schlange (Blindschleiche …): als Geschoss im Flug und als Kriecher am Boden. */
import type { Effekt } from '../../sim/bausteine';
import { SCHLANGE_KOERPER } from '../../sim/bausteine/schlange';
import type { Projectile } from '../../sim/projectile';
import { SUB_ONE } from '../../sim/projectile';
import { NEON, leuchten } from '../neon';

function koerper(
  c: CanvasRenderingContext2D,
  punkte: { x: number; y: number }[],
  kopf: string,
): void {
  const pfad = (): void => {
    c.beginPath();
    c.moveTo(punkte[0]!.x, punkte[0]!.y);
    for (const p of punkte.slice(1)) c.lineTo(p.x, p.y);
  };
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.strokeStyle = NEON.gruen;
  c.lineWidth = 3;
  leuchten(
    c,
    NEON.gruen,
    6,
    () => {
      pfad();
      c.stroke();
    },
    1,
  );
  c.fillStyle = kopf;
  c.beginPath();
  c.arc(punkte[0]!.x, punkte[0]!.y, 2.6, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

export function zeichneSchlange(c: CanvasRenderingContext2D, e: Effekt, tick: number): void {
  const pts = [{ x: e.x, y: e.y }];
  for (let i = 0; i < SCHLANGE_KOERPER; i++) {
    const x = e.st[`schlange.hx${i}`]!;
    const y = e.st[`schlange.hy${i}`]!;
    pts.push({ x, y: y + Math.sin(tick * 0.5 + i) * 1.5 });
  }
  koerper(c, pts, NEON.gelb);
}

/** Geschoss im Flug: kleine geschlängelte Linie entlang der Flugrichtung. */
export function zeichneSchlangenGeschoss(
  c: CanvasRenderingContext2D,
  p: Projectile,
  tick: number,
): void {
  const x = p.x / SUB_ONE;
  const y = p.y / SUB_ONE;
  const len = Math.hypot(p.vx, p.vy) || 1;
  const dx = p.vx / len;
  const dy = p.vy / len;
  const pts = [];
  for (let i = 0; i < 7; i++) {
    const w = Math.sin(tick * 0.5 - i * 1.1) * 2.2;
    pts.push({ x: x - dx * i * 2.4 - dy * w, y: y - dy * i * 2.4 + dx * w });
  }
  koerper(c, pts, NEON.gelb);
}

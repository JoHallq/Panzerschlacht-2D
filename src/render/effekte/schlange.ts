/**
 * Schlange (Blindschleiche …): heller gelbgrüner Kopf mit weißem Rand, Körper aus überlappenden
 * grünen Kreisen, der nach hinten dunkler wird. Als Geschoss im Flug und als Kriecher am Boden.
 */
import type { Effekt } from '../../sim/bausteine';
import { SCHLANGE_KOERPER } from '../../sim/bausteine/schlange';
import type { Projectile } from '../../sim/projectile';
import { SUB_ONE } from '../../sim/projectile';
import { weapon } from '../../sim/weapons';

interface Punkt {
  x: number;
  y: number;
}

/** Halbe Dicke je Stufe in Pixeln. */
const DICKE = [6, 9, 12] as const;

function koerper(c: CanvasRenderingContext2D, bahn: readonly Punkt[], r: number): void {
  // Kreise in gleichem Abstand auf die Bahn legen, vom Kopf aus
  const kreise: Punkt[] = [];
  const abstand = r * 0.8;
  let rest = 0;
  for (let i = 1; i < bahn.length; i++) {
    const [a, b] = [bahn[i - 1]!, bahn[i]!];
    const l = Math.hypot(b.x - a.x, b.y - a.y);
    for (; rest < l; rest += abstand) {
      kreise.push({ x: a.x + ((b.x - a.x) * rest) / l, y: a.y + ((b.y - a.y) * rest) / l });
    }
    rest -= l;
  }
  const n = kreise.length;
  c.save();
  for (let i = n - 1; i > 0; i--) {
    const k = i / n;
    c.fillStyle = `rgb(${Math.round(40 * (1 - k))}, ${Math.round(225 - 150 * k)}, ${Math.round(40 * (1 - k))})`;
    c.strokeStyle = 'rgba(0, 40, 0, 0.5)';
    c.lineWidth = 1;
    c.beginPath();
    c.arc(kreise[i]!.x, kreise[i]!.y, r * (1 - 0.45 * k), 0, Math.PI * 2);
    c.fill();
    c.stroke();
  }
  const kopf = bahn[0]!;
  c.fillStyle = '#caff3d';
  c.strokeStyle = '#ffffff';
  c.lineWidth = 1.6;
  c.beginPath();
  c.arc(kopf.x, kopf.y, r * 1.1, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  c.fillStyle = '#10240a';
  for (const s of [-1, 1]) {
    c.beginPath();
    c.arc(kopf.x + s * r * 0.4, kopf.y - r * 0.25, r * 0.17, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

const dicke = (waffe: number): number => DICKE[weapon(waffe).stufe - 1] ?? DICKE[0];

export function zeichneSchlange(c: CanvasRenderingContext2D, e: Effekt, tick: number): void {
  const pts = [{ x: e.x, y: e.y }];
  for (let i = 0; i < SCHLANGE_KOERPER; i++) {
    const x = e.st[`schlange.hx${i}`]!;
    const y = e.st[`schlange.hy${i}`]!;
    pts.push({ x, y: y + Math.sin(tick * 0.5 + i) * 1.5 });
  }
  koerper(c, pts, dicke(e.weapon));
}

/** Geschoss im Flug: geschlängelter Körper entlang der Flugrichtung. */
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
  // geschoss.ts streckt schon nach der Größenklasse: hier zählt nur Stufe I
  const r = DICKE[0];
  const pts = [];
  for (let i = 0; i < 9; i++) {
    const w = i === 0 ? 0 : Math.sin(tick * 0.4 - i * 0.9) * 4;
    pts.push({ x: x - dx * i * 4.5 - dy * w, y: y - dy * i * 4.5 + dx * w });
  }
  koerper(c, pts, r);
}

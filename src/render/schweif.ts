/** Schweife der Geschosse entlang ihrer Spur (Arten: sim/weapons/geschosse.ts, `Schweif`). */
import type { Projectile } from '../sim/projectile';
import type { Schweif } from '../sim/weapons/geschosse';

type C = CanvasRenderingContext2D;

const LAENGE: Record<Schweif['art'], number> = {
  licht: 8,
  feuer: 5,
  wolke: 15,
  band: 3,
  punkte: 40,
  strahl: 400,
  saeule: 0,
};
/** Weiter springt kein Geschoss zwischen zwei Spurpunkten: mehr heißt, es kam durch ein Portal. */
const SPRUNG = 90;

/** Die letzten n Punkte der Spur, vom Geschoss aus nach hinten; endet an einem Portal. */
function punkte(p: Projectile, x: number, y: number, n: number): [number, number][] {
  const aus: [number, number][] = [[x, y]];
  let [ax, ay] = [x, y];
  for (let i = p.trail.length - 2; i >= 0 && aus.length <= n; i -= 2) {
    const [bx, by] = [p.trail[i]!, p.trail[i + 1]!];
    if (Math.abs(bx - ax) + Math.abs(by - ay) > SPRUNG) break;
    aus.push([bx, by]);
    [ax, ay] = [bx, by];
  }
  return aus;
}

/** Streifen, der nach hinten schmal und blass wird. */
function verjuengt(c: C, pts: [number, number][], n: number, breite: number, alpha: number): void {
  for (let i = 1; i < pts.length; i++) {
    const k = 1 - (i - 1) / n;
    if (k <= 0) return;
    c.globalAlpha = alpha * k;
    c.lineWidth = Math.max(0.6, breite * k);
    c.beginPath();
    c.moveTo(...pts[i - 1]!);
    c.lineTo(...pts[i]!);
    c.stroke();
  }
}

function linie(c: C, pts: [number, number][]): void {
  c.beginPath();
  c.moveTo(...pts[0]!);
  for (const q of pts.slice(1)) c.lineTo(...q);
  c.stroke();
}

/** Zeichnet den Schweif eines Geschosses bei (x, y) mit Anzeige-Radius r. */
export function zeichneSchweif(
  c: C,
  p: Projectile,
  x: number,
  y: number,
  r: number,
  s: Schweif,
): void {
  const n = s.laenge ?? LAENGE[s.art];
  c.save();
  // überlappende runde Enden sähen wie Perlen aus
  c.lineCap = s.art === 'punkte' ? 'round' : 'butt';
  c.lineJoin = 'round';
  c.strokeStyle = s.farbe;
  c.fillStyle = s.farbe;
  switch (s.art) {
    case 'licht': {
      const pts = punkte(p, x, y, n);
      verjuengt(c, pts, n, r * 2 * (s.breite ?? 1), 0.6);
      // vorn weiß, nach hinten in der Farbe des Schweifs
      c.strokeStyle = '#ffffff';
      verjuengt(c, pts, n * 0.6, r * (s.breite ?? 1), 0.7);
      break;
    }
    case 'feuer': {
      const pts = punkte(p, x, y, n);
      verjuengt(c, pts, n, r * 2.2, 0.75);
      c.strokeStyle = '#ffe14d';
      verjuengt(c, pts, n * 0.7, r * 1.1, 0.85);
      break;
    }
    case 'wolke':
      punkte(p, x, y, n).forEach(([bx, by], i) => {
        if (i === 0) return;
        const k = i / n;
        c.globalAlpha = 0.26 * (1 - k);
        c.beginPath();
        c.arc(bx + Math.sin(i * 2.4) * 2, by + Math.cos(i * 1.7) * 2, r * (0.6 + k), 0, 7);
        c.fill();
      });
      break;
    case 'band':
      verjuengt(c, punkte(p, x, y, n), n, r * 2, 0.45);
      break;
    case 'punkte':
      c.lineWidth = 1.2;
      c.globalAlpha = 0.65;
      c.setLineDash([0.5, 4]);
      linie(c, punkte(p, x, y, n));
      break;
    case 'strahl':
      c.lineWidth = 1.3;
      c.globalAlpha = 0.55;
      linie(c, punkte(p, x, y, n));
      break;
    case 'saeule': {
      const g = c.createLinearGradient(0, 0, 0, y);
      g.addColorStop(0, 'rgba(0, 0, 0, 0)');
      g.addColorStop(1, s.farbe);
      c.fillStyle = g;
      c.globalAlpha = 0.45;
      c.fillRect(x - r * 0.6, 0, r * 1.2, Math.max(0, y));
      c.globalAlpha = 0.6;
      c.fillRect(x - 1, 0, 2, Math.max(0, y));
      break;
    }
  }
  c.restore();
}

/**
 * Explosionen je Waffe (Tabelle: sim/weapons/geschosse.ts, `Knall`). Alle reichen genau bis zum
 * Schadensradius. Ohne eigenen Knall (Wracks, Schmied) gilt zeichneExplosion aus shot.ts.
 */
import type { Explosion } from '../sim/projectile';
import { weapon } from '../sim/weapons';
import { geschossBild, type Knall } from '../sim/weapons/geschosse';
import { EXPLOSION_TICKS } from '../sim/world';
import { zeichneExplosion } from './shot';

type C = CanvasRenderingContext2D;

export function knallVon(waffe: number | undefined): Knall | undefined {
  return waffe === undefined ? undefined : geschossBild(weapon(waffe)).knall;
}

function kreis(c: C, x: number, y: number, r: number): void {
  c.beginPath();
  c.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
}

/** Zackenkranz um (x, y); innen = Anteil des inneren Radius. */
export function zackenPfad(
  c: C,
  x: number,
  y: number,
  r: number,
  n: number,
  innen: number,
  dreh = 0,
): void {
  c.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const w = dreh + (i * Math.PI) / n;
    const rr = i % 2 === 0 ? r : r * innen;
    c.lineTo(x + Math.cos(w) * rr, y + Math.sin(w) * rr);
  }
  c.closePath();
}

/** Weiße Scheibe, die zum Rand hin in die Farbe übergeht; `kante` = ab hier läuft sie aus. */
function scheibe(c: C, x: number, y: number, r: number, farbe: string, kante: number): void {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(kante * 0.6, '#ffffff');
  g.addColorStop(kante, farbe);
  g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  c.fillStyle = g;
  kreis(c, x, y, r);
  c.fill();
}

/** Dünner Rand am Schadensradius: zeigt, wie weit der Schaden reicht. */
function rand(c: C, x: number, y: number, r: number, farbe: string, alpha: number): void {
  c.globalAlpha = alpha;
  c.strokeStyle = farbe;
  c.lineWidth = 2;
  kreis(c, x, y, r);
  c.stroke();
}

/** mild: 0 bis 1, dämpft das Weiß, wenn viele Explosionen gleichzeitig zu sehen sind. */
function male(c: C, e: Explosion, k: Knall, a: number, mild: number): void {
  const { x, y, r } = e;
  const farbe = k.farben[0]!;
  const waechst = Math.min(1, 0.35 + 0.65 * Math.sqrt(a / 0.2));
  const rest = 1 - a;
  switch (k.art) {
    case 'blitz':
    case 'voll':
      c.globalAlpha = 0.9 * rest ** 2 * mild;
      scheibe(c, x, y, r * waechst, farbe, k.art === 'voll' ? 0.92 : 0.6);
      rand(c, x, y, r * waechst, farbe, 0.8 * rest * mild);
      break;
    case 'strahlen':
      c.globalAlpha = 0.9 * rest ** 2 * mild;
      scheibe(c, x, y, r * waechst, farbe, 0.45);
      c.fillStyle = '#ffffff';
      zackenPfad(c, x, y, r * waechst, 14, 0.35, (x + y) % 6);
      c.fill();
      rand(c, x, y, r * waechst, farbe, rest * mild);
      break;
    case 'kreise':
      // die Farbe wechselt von Explosion zu Explosion (Takt 3 Ticks oder ein Vielfaches)
      c.globalAlpha = Math.min(1, rest * 2) * 0.9;
      c.fillStyle = k.farben[Math.floor(e.tick / 3) % k.farben.length]!;
      kreis(c, x, y, r * waechst);
      c.fill();
      break;
    case 'stern':
      c.globalAlpha = Math.min(1, rest * 1.6);
      c.fillStyle = farbe;
      zackenPfad(c, x, y, r * waechst, 11, 0.62, x % 6);
      c.fill();
      c.fillStyle = k.farben[1] ?? farbe;
      zackenPfad(c, x, y, r * waechst * 0.55, 9, 0.6, y % 6);
      c.fill();
      break;
    case 'funkelstern': {
      const g = Math.max(7, r) * 1.25 * Math.sin(Math.PI * a);
      c.fillStyle = farbe;
      c.globalAlpha = 0.45;
      zackenPfad(c, x, y, g * 1.25, 4, 0.22);
      c.fill();
      c.globalAlpha = 1;
      c.fillStyle = '#ffffff';
      zackenPfad(c, x, y, g, 4, 0.16);
      c.fill();
      break;
    }
    case 'huegel':
      // der neue Hügel leuchtet auf, am hellsten in der Mitte
      c.globalAlpha = 0.75 * rest ** 2 * mild;
      scheibe(c, x, y, r * waechst, farbe, 0.3);
      break;
    case 'spritzer':
      c.strokeStyle = farbe;
      c.lineWidth = 1.2;
      c.lineCap = 'round';
      c.globalAlpha = rest;
      c.beginPath();
      for (const w of [-0.8, -0.3, 0.2, 0.7]) {
        const d = 3 + 9 * Math.sqrt(a);
        c.moveTo(x + Math.sin(w) * d, y - Math.cos(w) * d);
        c.lineTo(x + Math.sin(w) * (d + 2.5), y - Math.cos(w) * (d + 2.5));
      }
      c.stroke();
      break;
    case 'treffer':
      if (a > 0.4) break;
      c.globalAlpha = 1 - a / 0.4;
      scheibe(c, x, y, 7, farbe, 0.5);
      break;
  }
}

/** Alle Explosionen der Welt; tick ist der aktuelle Welt-Tick. */
export function zeichneExplosionen(c: C, liste: readonly Explosion[], tick: number): void {
  const mild = Math.max(1, liste.length / 3) ** -0.5;
  for (const e of liste) {
    const a = Math.max(0, Math.min(1, (tick - e.tick) / EXPLOSION_TICKS));
    const k = knallVon(e.weapon);
    if (!k) {
      zeichneExplosion(c, e.x, e.y, e.r, a);
      continue;
    }
    c.save();
    male(c, e, k, a, mild);
    c.restore();
  }
}

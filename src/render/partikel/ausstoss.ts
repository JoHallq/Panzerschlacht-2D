/** Welche Partikel ein Ereignis erzeugt: Farben, Mengen, Bewegung. */
import type { Knall } from '../../sim/weapons/geschosse';
import { NEON } from '../neon';
import type { Partikelsystem } from './system';

export type Zufall = () => number;

/** Explosionen ohne Rauch und Brocken. */
const ZART = new Set<Knall['art']>(['spritzer', 'funkelstern', 'treffer']);

/** Geländefarben wie in terrainLayer.ts. */
const RAUCH = '#8d86b8';
const RAUCH_DUNKEL = '#3c3550';

const von = (z: Zufall, a: number, b: number): number => a + z() * (b - a);
const aus = <T>(z: Zufall, liste: readonly T[]): T => liste[Math.floor(z() * liste.length)]!;
const grenzen = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

interface Streuung {
  winkel?: number;
  breite?: number;
  tempo: [number, number];
  dauer: [number, number];
  groesse: [number, number];
  farben: readonly string[];
  schwere?: number;
  reibung?: number;
  drall?: number;
}

/** n Partikel von (x, y) in den Kegel `winkel` ± `breite` (Bogenmaß, ohne Angabe rundum). */
function streue(
  s: Partikelsystem,
  z: Zufall,
  art: 'splitter' | 'truemmer' | 'funke' | 'glut' | 'kreuz' | 'oval',
  x: number,
  y: number,
  n: number,
  w: Streuung,
): void {
  for (let i = 0; i < n; i++) {
    const a = (w.winkel ?? 0) + von(z, -1, 1) * (w.breite ?? Math.PI);
    const v = von(z, ...w.tempo);
    s.neu({
      art,
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      dauer: von(z, ...w.dauer),
      groesse: von(z, ...w.groesse),
      farbe: aus(z, w.farben),
      schwere: w.schwere ?? 0,
      reibung: w.reibung ?? 0,
      dreh: von(z, 0, Math.PI * 2),
      drall: von(z, -1, 1) * (w.drall ?? 0),
    });
  }
}

/** Rauchschwaden um (x, y): steigen langsam und verwehen. `verzug` = spätester Start in Sekunden. */
function rauch(
  s: Partikelsystem,
  z: Zufall,
  x: number,
  y: number,
  n: number,
  o: { r: number; groesse: number; dauer: number; farbe?: string; verzug?: number },
): void {
  for (let i = 0; i < n; i++) {
    s.neu({
      art: 'rauch',
      x: x + von(z, -o.r, o.r),
      y: y + von(z, -o.r, o.r) * 0.6,
      vx: von(z, -12, 12),
      vy: von(z, -30, -10),
      alter: -von(z, 0, o.verzug ?? 0),
      dauer: o.dauer * von(z, 0.7, 1.2),
      groesse: o.groesse * von(z, 0.7, 1.3),
      farbe: o.farbe ?? RAUCH,
      dreh: von(z, 0, Math.PI * 2),
      drall: von(z, -1, 1),
      reibung: 0.8,
    });
  }
}

/** Mündungsblitz und Rauch in Schussrichtung. stufe: 0 klein, 1 mittel, 2 groß. */
export function muendungsfeuer(
  s: Partikelsystem,
  z: Zufall,
  x: number,
  y: number,
  winkel: number,
  farbe: string,
  stufe: number,
  mitRauch: boolean,
  rauchFarbe = RAUCH,
): void {
  const g = 1 + stufe * 0.45;
  s.neu({ art: 'blitz', x, y, dauer: 0.11 + stufe * 0.02, groesse: 7.5 * g, dreh: winkel, farbe });
  streue(s, z, 'funke', x, y, 3 + stufe * 2, {
    winkel,
    breite: 0.45,
    tempo: [90, 200 * g],
    dauer: [0.12, 0.26],
    groesse: [1, 1.8],
    farben: [farbe, '#ffffff'],
    reibung: 4,
  });
  if (!mitRauch) return;
  for (let i = 0; i < 2 + stufe; i++) {
    const v = von(z, 20, 80) * g;
    s.neu({
      art: 'rauch',
      x: x + Math.cos(winkel) * 4,
      y: y + Math.sin(winkel) * 4,
      vx: Math.cos(winkel + von(z, -0.3, 0.3)) * v,
      vy: Math.sin(winkel + von(z, -0.3, 0.3)) * v - 8,
      dauer: von(z, 0.45, 0.8),
      groesse: von(z, 3.5, 5) * g,
      farbe: rauchFarbe,
      drall: von(z, -1.5, 1.5),
      reibung: 3,
    });
  }
}

/**
 * Explosion mit Radius r. boden: Farben der Brocken, null = in der Luft (keine Brocken).
 * menge (0..1] dünnt aus, wenn viele Explosionen gleichzeitig kommen. knall: Farben und Splitter
 * der Waffe; Wasser, Funkelsterne und kleine Treffer wirbeln nur Funken auf.
 */
export function explosion(
  s: Partikelsystem,
  z: Zufall,
  x: number,
  y: number,
  r: number,
  boden: readonly string[] | null,
  menge = 1,
  knall?: Knall,
): void {
  const n = (wert: number, min: number, max: number): number =>
    Math.max(1, Math.round(grenzen(wert, min, max) * menge));
  const zart = knall !== undefined && ZART.has(knall.art);
  if (!zart) {
    rauch(s, z, x, y, n(r / 10, 2, 9), {
      r: r * 0.4,
      groesse: grenzen(r * 0.3, 5, 24),
      dauer: grenzen(0.5 + r / 90, 0.6, 1.5),
      verzug: 0.12,
      ...(knall?.rauch ? { farbe: knall.rauch } : {}),
    });
  }
  if (boden && !zart) {
    streue(s, z, 'splitter', x, y - 2, n(r * 0.4, 4, 28), {
      winkel: -Math.PI / 2,
      breite: 1.15,
      tempo: [60, Math.min(420, 120 + r * 2.6)],
      dauer: [0.6, 1.3],
      groesse: [1.8, grenzen(2 + r / 14, 3, 8)],
      farben: boden,
      schwere: 520,
      reibung: 0.5,
      drall: 12,
    });
  }
  if (knall?.oval) {
    streue(s, z, 'oval', x, y, n(r / 4, 5, 16), {
      winkel: -Math.PI / 2,
      breite: 1.5,
      tempo: [90, Math.min(380, 140 + r * 2)],
      dauer: [0.4, 0.8],
      groesse: [3, grenzen(r / 6, 5, 12)],
      farben: ['#ffffff'],
      schwere: 260,
      reibung: 1.2,
      drall: 6,
    });
  }
  streue(s, z, 'funke', x, y, n(r * 0.45, 3, 30), {
    tempo: [Math.min(150, 50 + r), Math.min(480, 120 + r * 3)],
    dauer: [0.2, 0.6],
    groesse: [1, 2],
    farben: knall
      ? (knall.funken ?? ['#ffffff', ...knall.farben])
      : [NEON.gelb, NEON.gelb, '#ffffff', NEON.pink, '#ff9a3d'],
    schwere: 220,
    reibung: 2.5,
  });
}

/** Panzer zerstört: große Explosion, Trümmer in Panzerfarbe und nachglimmender Rauch. */
export function zerstoerung(
  s: Partikelsystem,
  z: Zufall,
  x: number,
  y: number,
  farbe: string,
): void {
  explosion(s, z, x, y, 55, null);
  // Feuerball: ein Kranz aus Stichflammen in Orange und Gelb
  for (let i = 0; i < 7; i++) {
    s.neu({
      art: 'blitz',
      x,
      y: y - 2,
      alter: -(i % 3) * 0.04,
      dauer: von(z, 0.22, 0.34),
      groesse: von(z, 14, 22),
      dreh: (i / 7) * Math.PI * 2 + von(z, -0.3, 0.3),
      farbe: i % 2 === 0 ? '#ff7a2a' : NEON.gelb,
    });
  }
  streue(s, z, 'truemmer', x, y - 4, 16, {
    winkel: -Math.PI / 2,
    breite: 1.3,
    tempo: [80, 320],
    dauer: [1.1, 2],
    groesse: [3, 6.5],
    farben: [farbe, farbe, farbe, '#2b2838'],
    schwere: 480,
    reibung: 0.3,
    drall: 10,
  });
  rauch(s, z, x, y - 6, 16, {
    r: 9,
    groesse: 9,
    dauer: 1.5,
    farbe: RAUCH_DUNKEL,
    verzug: 2.2,
  });
  for (let i = 0; i < 18; i++) {
    s.neu({
      art: 'glut',
      x: x + von(z, -14, 14),
      y: y + von(z, -8, 4),
      vx: von(z, -10, 10),
      vy: von(z, -45, -12),
      alter: -von(z, 0.2, 2),
      dauer: von(z, 0.5, 1.1),
      groesse: von(z, 1.2, 2.4),
      farbe: aus(z, ['#ff9a3d', NEON.gelb, '#ff5a2a']),
    });
  }
}

/** Treffer am Panzer; ein kritischer Treffer spritzt deutlich mehr. */
export function trefferFunken(
  s: Partikelsystem,
  z: Zufall,
  x: number,
  y: number,
  wert: number,
  krit: boolean,
): void {
  streue(s, z, 'funke', x, y, krit ? 22 : Math.round(grenzen(wert / 4, 4, 10)), {
    winkel: -Math.PI / 2,
    breite: 2,
    tempo: krit ? [110, 300] : [60, 160],
    dauer: krit ? [0.25, 0.65] : [0.15, 0.4],
    groesse: krit ? [1.5, 2.8] : [1, 1.6],
    farben: krit ? [NEON.pink, NEON.pink, '#ffffff'] : [NEON.gelb, '#ffffff'],
    schwere: 260,
    reibung: 2.5,
  });
  if (krit) s.neu({ art: 'blitz', x, y, dauer: 0.16, groesse: 15, farbe: NEON.pink, dreh: -1.57 });
}

/** Kiste eingesammelt: grüne und weiße Kreuze steigen auf. */
export function kistenKreuze(s: Partikelsystem, z: Zufall, x: number, y: number): void {
  for (let i = 0; i < 9; i++) {
    s.neu({
      art: 'kreuz',
      x: x + von(z, -18, 18),
      y: y + von(z, -14, 8),
      vy: von(z, -48, -26),
      alter: -von(z, 0, 0.35),
      dauer: von(z, 0.7, 1.1),
      groesse: von(z, 3, 5),
      farbe: i % 3 === 0 ? '#ffffff' : NEON.gruen,
    });
  }
}

/** Abpraller an der Randwand: Funken ins Feld hinein. */
export function wandFunken(
  s: Partikelsystem,
  z: Zufall,
  x: number,
  y: number,
  nachRechts: boolean,
): void {
  streue(s, z, 'funke', x, y, 10, {
    winkel: nachRechts ? 0 : Math.PI,
    breite: 1.2,
    tempo: [60, 220],
    dauer: [0.18, 0.45],
    groesse: [1, 2],
    farben: [NEON.violett, NEON.violett, '#ffffff'],
    schwere: 200,
    reibung: 2,
  });
}

/** Ein Geschoss entsteht im Flug: kleiner Puff. */
export function puff(s: Partikelsystem, z: Zufall, x: number, y: number, farbe: string): void {
  rauch(s, z, x, y, 2, { r: 3, groesse: 4.5, dauer: 0.45 });
  streue(s, z, 'funke', x, y, 4, {
    tempo: [40, 110],
    dauer: [0.12, 0.28],
    groesse: [1, 1.5],
    farben: [farbe, '#ffffff'],
    reibung: 4,
  });
}

/** Bausteine der Waffen-Symbole (waffenIcons.ts): Kreise, Linien, Schaufel, Banane, Schlange … */
import { zackenPfad } from './knall';

export type C = CanvasRenderingContext2D;
export type Punkt = readonly [x: number, y: number];

export const W = '#ffffff';
export const G = '#9aa3b0';
export const D = '#4c5461';
export const S = '#0b0d14';

export function kreis(c: C, x: number, y: number, r: number, f = W): void {
  c.fillStyle = f;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}

export function ring(c: C, x: number, y: number, r: number, b: number, f = W): void {
  c.strokeStyle = f;
  c.lineWidth = b;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.stroke();
}

export function linie(c: C, p: readonly number[], b = 0.16, f = W): void {
  c.strokeStyle = f;
  c.lineWidth = b;
  c.beginPath();
  for (let i = 0; i < p.length; i += 2) c.lineTo(p[i]!, p[i + 1]!);
  c.stroke();
}

export function flaeche(c: C, p: readonly number[], f = W): void {
  c.fillStyle = f;
  c.beginPath();
  for (let i = 0; i < p.length; i += 2) c.lineTo(p[i]!, p[i + 1]!);
  c.closePath();
  c.fill();
}

export function pfad(c: C, d: string, f = W): void {
  c.fillStyle = f;
  c.fill(new Path2D(d));
}

export function strich(c: C, d: string, b = 0.16, f = W): void {
  c.strokeStyle = f;
  c.lineWidth = b;
  c.stroke(new Path2D(d));
}

export const viele = (c: C, r: number, orte: readonly Punkt[], f = W): void =>
  orte.forEach(([x, y]) => kreis(c, x, y, r, f));
export const DREI: Punkt[] = [
  [0, -0.45],
  [-0.48, 0.4],
  [0.48, 0.4],
];
export const FUENF: Punkt[] = [
  [0, 0],
  [-0.58, -0.58],
  [0.58, -0.58],
  [-0.58, 0.58],
  [0.58, 0.58],
];
export const reihe = (n: number, y: number, abstand: number): Punkt[] =>
  Array.from({ length: n }, (_, i) => [(i - (n - 1) / 2) * abstand, y]);
export const rund = (n: number, r: number): Punkt[] =>
  Array.from({ length: n }, (_, i) => {
    const w = (i * Math.PI * 2) / n;
    return [Math.cos(w) * r, Math.sin(w) * r];
  });

export function sprungspur(c: C, p: readonly number[]): void {
  linie(c, p, 0.14, G);
  kreis(c, p[p.length - 2]!, p[p.length - 1]!, 0.26);
}

export function gitterkugel(c: C, x: number, y: number, r: number): void {
  kreis(c, x, y, r);
  for (const d of [-0.5, 0, 0.5]) {
    const h = Math.sqrt(1 - d * d) * r;
    linie(c, [x + d * r, y - h, x + d * r, y + h], r * 0.13, G);
    linie(c, [x - h, y + d * r, x + h, y + d * r], r * 0.13, G);
  }
}

export function schaufel(c: C, x: number, y: number, k: number): void {
  linie(c, [x, y - 0.85 * k, x, y], 0.16 * k, G);
  linie(c, [x - 0.22 * k, y - 0.85 * k, x + 0.22 * k, y - 0.85 * k], 0.16 * k, G);
  const l = [-0.42, 0, 0.42, 0, 0.42, 0.45, 0, 0.9, -0.42, 0.45];
  flaeche(
    c,
    l.map((v, i) => (i % 2 ? y : x) + v * k),
  );
}

export function wellen(c: C, n: number): void {
  for (let i = 0; i < n; i++) {
    const y = (i - (n - 1) / 2) * 0.55;
    strich(c, `M-.85 ${y}q.21-.4 .425 0t.425 0t.425 0t.425 0`, 0.18);
  }
}

/** Kugel aus vier Vierteln, abwechselnd weiß und grau. */
export function viertel(c: C, r: number, dreh = 0): void {
  for (let i = 0; i < 4; i++) {
    c.fillStyle = i % 2 ? G : W;
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, r, dreh + (i * Math.PI) / 2, dreh + ((i + 1) * Math.PI) / 2);
    c.closePath();
    c.fill();
  }
}

export const pfeilLinks = (c: C, k: number): void =>
  flaeche(
    c,
    [-0.6, 0, 0, -0.45, 0, -0.17, 0.5, -0.17, 0.5, 0.17, 0, 0.17, 0, 0.45].map((v) => v * k),
    S,
  );

export function funkeln(c: C, x: number, y: number, r: number, f = W): void {
  c.fillStyle = f;
  zackenPfad(c, x, y, r, 4, 0.2);
  c.fill();
}

export function kreuz(c: C): void {
  ring(c, 0, 0, 0.6, 0.13);
  linie(c, [-0.95, 0, 0.95, 0], 0.12);
  linie(c, [0, -0.95, 0, 0.95], 0.12);
}

export function stachelkugel(c: C, x: number, y: number, r: number): void {
  c.fillStyle = W;
  zackenPfad(c, x, y, r * 1.35, 10, 0.72);
  c.fill();
  kreis(c, x, y, r * 0.8, G);
}

/** Kugeln, die nach oben fliegen, mit grauem Schweif nach unten. */
export function schweifkugeln(c: C, orte: readonly Punkt[], r: number, l: number): void {
  for (const [x, y] of orte) {
    flaeche(c, [x - r, y, x + r, y, x, y + l], G);
    kreis(c, x, y, r);
  }
}

export const block = (c: C, y: number): void => flaeche(c, [-1, y, 1, y, 1, 1, -1, 1], D);

export function torpedo(c: C, x: number, y: number, k: number): void {
  const p = [-0.5, 0.36, 0.3, -0.44, 0.55, -0.55, 0.44, -0.3, -0.36, 0.5, -0.6, 0.6];
  flaeche(
    c,
    p.map((v, i) => (i % 2 ? y : x) + v * k),
  );
}

export function messlinie(c: C, h: number): void {
  linie(c, [-1, 0, -0.6, 0, -0.42, -h * 0.5, -0.2, h, 0.08, -h, 0.3, h * 0.6, 0.48, 0, 1, 0], 0.15);
}

export function banane(c: C, dx = 0, dy = 0, k = 1): void {
  c.save();
  c.translate(dx, dy);
  c.scale(k, k);
  pfad(c, 'M-.75-.55C-.7.35.05.85.85.5C.35.45-.25.1-.45-.65Z');
  linie(c, [-0.6, -0.6, -0.62, -0.82], 0.16, G);
  c.restore();
}

export function schieber(c: C): void {
  flaeche(c, [-0.5, -0.95, 0.5, -0.95, 0.28, -0.25, -0.28, -0.25], G);
  strich(c, 'M-.38-.1H.38V.9H-.38Z', 0.15);
}

export function pistole(c: C, k: number, details: boolean): void {
  const p = [-0.85, -0.5, 0.9, -0.5, 0.9, -0.12, 0.05, -0.12, -0.1, 0.12, -0.25, 0.75, -0.72, 0.75];
  flaeche(
    c,
    [...p, -0.55, -0.1, -0.85, -0.1].map((v) => v * k),
  );
  strich(c, `M${0.1 * k} ${-0.1 * k}q${0.12 * k} ${0.35 * k} ${-0.22 * k} ${0.32 * k}`, 0.09, G);
  if (details) linie(c, [-0.6 * k, -0.34 * k, 0.75 * k, -0.34 * k], 0.08, G);
}

export function schlange(c: C, b: number): void {
  strich(c, 'M-.75.75C.2.95.75.55.25.15S-.75-.3-.2-.6L.4-.65', b);
  c.fillStyle = W;
  c.beginPath();
  c.ellipse(0.5, -0.63, 0.32, 0.23, 0, 0, Math.PI * 2);
  c.fill();
  kreis(c, 0.56, -0.7, 0.07, S);
}

/** Haufen aus weißen und grauen Kreisen, fest verteilt (goldener Winkel). */
export function haufen(c: C, n: number, rx: number, ry: number, r: number): void {
  for (let i = n - 1; i >= 0; i--) {
    const d = Math.sqrt((i + 0.5) / n) * (1 - r * 0.6);
    const w = i * 2.4;
    kreis(
      c,
      Math.cos(w) * d * rx,
      Math.sin(w) * d * ry,
      r * (0.75 + (i % 3) * 0.12),
      [W, G, D][i % 3],
    );
  }
}

/**
 * Formen der Geschosse (Tabelle: sim/weapons/geschosse.ts). Jede Form malt sich um (0, 0) in den
 * Kreis mit Radius 1; +x ist die Flugrichtung. `f` ist die Farbe aus der Tabelle.
 */
import type { Form } from '../sim/weapons/geschosse';

type C = CanvasRenderingContext2D;
/** flug: zeigt in Flugrichtung; dreh: trudelt; fest: bleibt aufrecht. */
export type Haltung = 'flug' | 'dreh' | 'fest';

export interface FormZeichner {
  haltung: Haltung;
  zeichne(c: C, f: string): void;
}

const DUNKEL = 'rgba(10, 8, 24, 0.75)';
const HELL = 'rgba(255, 255, 255, 0.85)';

function kreis(c: C, x: number, y: number, r: number, f: string): void {
  c.fillStyle = f;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}

function ellipse(c: C, x: number, y: number, rx: number, ry: number, f: string): void {
  c.fillStyle = f;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
}

function vieleck(c: C, p: readonly number[], f: string): void {
  c.fillStyle = f;
  c.beginPath();
  c.moveTo(p[0]!, p[1]!);
  for (let i = 2; i < p.length; i += 2) c.lineTo(p[i]!, p[i + 1]!);
  c.closePath();
  c.fill();
}

function linie(c: C, p: readonly number[], f: string, b: number): void {
  c.strokeStyle = f;
  c.lineWidth = b;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(p[0]!, p[1]!);
  for (let i = 2; i < p.length; i += 2) c.lineTo(p[i]!, p[i + 1]!);
  c.stroke();
}

/** Zacken ringsum: Stern, Stachelkugel. */
function zacken(c: C, n: number, innen: number, aussen: number, f: string): void {
  const p: number[] = [];
  for (let i = 0; i < n * 2; i++) {
    const w = (i * Math.PI) / n;
    const r = i % 2 === 0 ? aussen : innen;
    p.push(Math.cos(w) * r, Math.sin(w) * r);
  }
  vieleck(c, p, f);
}

/** Sichel zwischen zwei Bögen: Banane. */
function sichel(c: C, dicke: number, f: string): void {
  c.fillStyle = f;
  c.beginPath();
  c.moveTo(-1.2, -0.5);
  c.quadraticCurveTo(0, 1.6, 1.2, -0.5);
  c.quadraticCurveTo(0, 1.6 - dicke * 2, -1.2, -0.5);
  c.fill();
}

const flug = (zeichne: FormZeichner['zeichne']): FormZeichner => ({ haltung: 'flug', zeichne });
const dreh = (zeichne: FormZeichner['zeichne']): FormZeichner => ({ haltung: 'dreh', zeichne });
const fest = (zeichne: FormZeichner['zeichne']): FormZeichner => ({ haltung: 'fest', zeichne });

/** Formen mit vorgezeichnetem Bild; der Balken des Kehrbesens ist zu lang dafür (geschoss.ts). */
export type BildForm = Exclude<Form, 'eigen' | 'balken'>;

export const FORMEN: Record<BildForm, FormZeichner> = {
  kugel: fest((c, f) => {
    kreis(c, 0, 0, 1, f);
    kreis(c, -0.25, -0.3, 0.42, HELL);
  }),
  // weißer Kern, der Rand leuchtet in der Farbe
  lichtkugel: fest((c, f) => {
    kreis(c, 0, 0, 1.1, f);
    kreis(c, 0, 0, 0.78, '#ffffff');
  }),
  feuerball: flug((c, f) => {
    kreis(c, 0.25, 0, 0.85, f);
    vieleck(c, [-1.9, 0, 0.1, -0.82, 0.1, 0.82], f);
    kreis(c, 0.35, 0, 0.5, '#ffe14d');
    vieleck(c, [-0.9, 0, 0.25, -0.46, 0.25, 0.46], '#ffe14d');
  }),
  // grüne Kugel mit Gittermuster und Bügel
  granate: dreh((c, f) => {
    vieleck(c, [-0.35, -0.8, -0.35, -1.35, 0.35, -1.35, 0.35, -0.8], '#9fb8a0');
    linie(c, [0.3, -1.25, 0.95, -0.95, 1.1, -0.35], '#dfe8df', 0.18);
    kreis(c, 0, 0, 1, f);
    for (const d of [-0.45, 0.05, 0.55]) {
      const h = Math.sqrt(1 - d * d) * 0.92;
      linie(c, [d, -h, d, h], '#0b7a1e', 0.13);
      linie(c, [-h, d, h, d], '#0b7a1e', 0.13);
    }
    kreis(c, -0.35, -0.4, 0.22, HELL);
  }),
  tropfen: flug((c, f) => {
    kreis(c, 0.3, 0, 0.75, f);
    vieleck(c, [-1.4, 0, 0.1, -0.72, 0.1, 0.72], f);
    kreis(c, 0.45, -0.25, 0.28, '#ffffff');
  }),
  // runder Flammenball: roter Rand, hellgelber Kern
  glut: fest((c, f) => {
    kreis(c, 0, 0, 1.15, '#d81e00');
    kreis(c, 0, 0, 0.92, f);
    kreis(c, 0, 0, 0.55, '#fff2a0');
  }),
  // wie ein Wasserball: Segmente abwechselnd farbig und weiß
  ball: dreh((c, f) => {
    kreis(c, 0, 0, 1, '#ffffff');
    c.fillStyle = f;
    for (let i = 0; i < 3; i++) {
      const w = (i * Math.PI * 2) / 3;
      c.beginPath();
      c.moveTo(0, 0);
      c.arc(0, 0, 1, w, w + Math.PI / 3);
      c.closePath();
      c.fill();
    }
    kreis(c, 0, 0, 0.2, '#ffffff');
  }),
  funkelstern: dreh((c, f) => {
    zacken(c, 4, 0.4, 1.8, f);
    zacken(c, 4, 0.26, 1.3, '#ffffff');
  }),
  nadel: flug((c, f) => {
    linie(c, [-2, 0, 2, 0], f, 0.55);
    linie(c, [0.8, 0, 2, 0], '#ffffff', 0.4);
  }),
  kaktus: dreh((c, f) => {
    zacken(c, 11, 0.8, 1.5, '#d9ffd0');
    kreis(c, 0, 0, 1, f);
    linie(c, [-0.4, -0.75, -0.55, 0, -0.4, 0.75], DUNKEL, 0.12);
    linie(c, [0, -0.85, 0, 0.85], DUNKEL, 0.12);
    linie(c, [0.4, -0.75, 0.55, 0, 0.4, 0.75], DUNKEL, 0.12);
  }),
  banane: dreh((c, f) => {
    sichel(c, 0.85, f);
    linie(c, [-0.85, -0.05, -0.3, 0.42, 0.3, 0.42, 0.85, -0.05], '#c99a12', 0.13);
    kreis(c, -1.15, -0.5, 0.2, '#5a3a14');
    kreis(c, 1.15, -0.5, 0.2, '#5a3a14');
  }),
  frucht: flug((c) => {
    linie(c, [-1.05, 0, 1.05, 0], '#fff7c4', 0.75);
    linie(c, [-0.9, -0.12, 0.9, -0.12], '#ffffff', 0.25);
  }),
  // offene Schale mit drei Zipfeln
  schale: fest((c, f) => {
    linie(c, [-1.2, 0.7, -0.5, -0.1, 0, -0.6, 0.5, -0.1, 1.2, 0.7], f, 0.5);
    linie(c, [0, -0.5, 0, 0.7], '#fff6b8', 0.45);
    kreis(c, 0, -0.85, 0.2, '#5a3a14');
  }),
  bombe: fest((c, f) => {
    kreis(c, 0, 0, 1.1, f);
    kreis(c, 0, 0, 0.88, '#ffc4d4');
    ellipse(c, 0, 0.25, 0.5, 0.45, '#ffffff');
  }),
  platte: dreh((c, f) => {
    vieleck(c, [-1, -1, 1, -1, 1, 1, -1, 1], f);
    vieleck(c, [-0.6, -0.6, 0.6, -0.6, 0.6, 0.6, -0.6, 0.6], DUNKEL);
    linie(c, [-0.35, 0.35, 0.35, -0.35], f, 0.3);
  }),
};

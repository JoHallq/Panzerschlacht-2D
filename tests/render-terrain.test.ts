import { describe, expect, it } from 'vitest';
import {
  baueDreiecksgitter,
  baueGelaendeform,
  flaeche,
  hash3,
  oberkanten,
  umrisseAusMaske,
  vereinfache,
} from '../src/render/terrainMesh';

function maske(w: number, h: number, boden: (x: number, y: number) => boolean): Uint8Array {
  const m = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (boden(x, y)) m[y * w + x] = 1;
  return m;
}

function zaehle(m: Uint8Array): number {
  let n = 0;
  for (const v of m) if (v) n++;
  return n;
}

/** Netto-Fläche des Bodens: Summe der Umrissflächen, Löcher haben das umgekehrte Vorzeichen. */
function nettoFlaeche(umrisse: { x: number; y: number }[][]): number {
  return Math.abs(umrisse.reduce((s, u) => s + flaeche(u), 0));
}

const W = 300;
const H = 160;
const huegel = (x: number, y: number): boolean =>
  x >= 10 && x < W - 10 && y < H - 10 && y > 100 - 40 * Math.exp(-(((x - 150) / 60) ** 2));

describe('Umrisse aus der Maske', () => {
  it('ein einfacher Hügel ergibt genau einen geschlossenen Umriss', () => {
    const u = umrisseAusMaske(maske(W, H, huegel), W, H, 5);
    expect(u).toHaveLength(1);
    expect(u[0]!.length).toBeGreaterThan(10);
    // Ränder reichen höchstens einen Schritt über die Maske hinaus
    for (const p of u[0]!) {
      expect(p.x).toBeGreaterThanOrEqual(-5);
      expect(p.x).toBeLessThanOrEqual(W + 5);
      expect(p.y).toBeLessThanOrEqual(H + 5);
    }
  });

  it('leere Maske ergibt keine Umrisse, volle Maske genau einen', () => {
    expect(umrisseAusMaske(new Uint8Array(W * H), W, H, 5)).toHaveLength(0);
    expect(
      umrisseAusMaske(
        maske(W, H, () => true),
        W,
        H,
        5,
      ),
    ).toHaveLength(1);
  });

  it('ein Loch in der Mitte wird nicht gefüllt', () => {
    const loch = (x: number, y: number): boolean => (x - 150) ** 2 + (y - 90) ** 2 < 30 * 30;
    // Abstand zum Rand: dort läuft der Umriss bewusst eine halbe Zelle über die Maske hinaus
    const m = maske(W, H, (x, y) => x >= 10 && x < W - 10 && y > 40 && y < H - 10 && !loch(x, y));
    const u = umrisseAusMaske(m, W, H, 5);
    expect(u).toHaveLength(2);
    const vorzeichen = u.map((l) => Math.sign(flaeche(l))).sort();
    expect(vorzeichen).toEqual([-1, 1]); // ein äußerer Umriss, ein Loch
    expect(nettoFlaeche(u)).toBeGreaterThan(zaehle(m) * 0.97);
    expect(nettoFlaeche(u)).toBeLessThan(zaehle(m) * 1.03);
  });

  it('schwebende Inseln sind eigene Umrisse', () => {
    const m = maske(
      W,
      H,
      (x, y) =>
        y > 130 ||
        (x > 60 && x < 100 && y > 40 && y < 60) ||
        (x > 200 && x < 240 && y > 70 && y < 90),
    );
    expect(umrisseAusMaske(m, W, H, 5)).toHaveLength(3);
  });

  it('die Fläche der Umrisse entspricht der Fläche der Maske', () => {
    const m = maske(W, H, huegel);
    const u = umrisseAusMaske(m, W, H, 5);
    const soll = zaehle(m);
    expect(nettoFlaeche(u)).toBeGreaterThan(soll * 0.97);
    expect(nettoFlaeche(u)).toBeLessThan(soll * 1.03);
  });
});

describe('Vereinfachung', () => {
  it('entfernt Punkte auf geraden Strecken, behält die Ecken', () => {
    const quadrat = [];
    for (let i = 0; i < 10; i++) quadrat.push({ x: i * 10, y: 0 });
    for (let i = 0; i < 10; i++) quadrat.push({ x: 100, y: i * 10 });
    for (let i = 0; i < 10; i++) quadrat.push({ x: 100 - i * 10, y: 100 });
    for (let i = 0; i < 10; i++) quadrat.push({ x: 0, y: 100 - i * 10 });
    const v = vereinfache(quadrat, 1);
    expect(v).toHaveLength(4);
    expect(Math.abs(flaeche(v))).toBeCloseTo(10000, 3);
  });

  it('verändert die Fläche eines Geländes kaum, hat aber deutlich weniger Punkte', () => {
    const m = maske(W, H, huegel);
    const roh = umrisseAusMaske(m, W, H, 5);
    const f = baueGelaendeform(m, W, H, { step: 5, toleranz: 1.6 });
    const punkteRoh = roh.reduce((s, u) => s + u.length, 0);
    const punkteNeu = f.umrisse.reduce((s, u) => s + u.length, 0);
    expect(punkteNeu).toBeLessThan(punkteRoh / 2);
    expect(nettoFlaeche(f.umrisse)).toBeGreaterThan(zaehle(m) * 0.96);
    expect(nettoFlaeche(f.umrisse)).toBeLessThan(zaehle(m) * 1.04);
  });
});

describe('Oberkanten', () => {
  it('liegen nur oben auf dem Hügel, nicht an Seiten oder Unterseite', () => {
    const f = baueGelaendeform(maske(W, H, huegel), W, H);
    expect(f.oberkanten.length).toBeGreaterThan(0);
    for (const lauf of f.oberkanten) for (const p of lauf) expect(p.y).toBeLessThan(110);
  });

  it('unter einem Überhang gibt es keine Oberkante, auf der Insel schon', () => {
    // Insel über dem Boden: ihre Unterseite zeigt nach unten und darf keine Linie bekommen
    const m = maske(W, H, (x, y) => y > 140 || (x > 100 && x < 200 && y > 60 && y < 80));
    const o = oberkanten(umrisseAusMaske(m, W, H, 5));
    const alleY = o.flatMap((l) => l.map((p) => p.y));
    expect(alleY.some((y) => y < 70)).toBe(true);
    expect(alleY.every((y) => y < 75 || y > 135)).toBe(true);
  });
});

describe('Dreiecksgitter', () => {
  it('überdeckt das ganze Spielfeld', () => {
    const g = baueDreiecksgitter(1600, 900);
    let summe = 0;
    for (let k = 0; k < g.anzahl; k++) {
      const o = k * 6;
      const p = g.punkte;
      summe +=
        Math.abs(
          (p[o + 2]! - p[o]!) * (p[o + 5]! - p[o + 1]!) -
            (p[o + 4]! - p[o]!) * (p[o + 3]! - p[o + 1]!),
        ) / 2;
    }
    expect(summe).toBeGreaterThanOrEqual(1600 * 900);
  });

  it('ist deterministisch, die Dreiecksfarben bleiben also stabil', () => {
    const a = baueDreiecksgitter(1600, 900);
    const b = baueDreiecksgitter(1600, 900);
    expect(Array.from(a.seeds)).toEqual(Array.from(b.seeds));
    expect(Array.from(a.punkte)).toEqual(Array.from(b.punkte));
    expect(hash3(1, 2, 3)).toBe(hash3(1, 2, 3));
    expect(hash3(1, 2, 3)).not.toBe(hash3(3, 2, 1));
  });
});

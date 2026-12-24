import { describe, expect, it } from 'vitest';
import { LEISTE_OBEN } from '../src/render/panelLayout';
import { Hasher } from '../src/sim/hash';
import {
  AIR,
  DIRT,
  ROCK,
  ROCK_H,
  SETTLE_SPEED,
  Terrain,
  WORLD_H,
  WORLD_W,
} from '../src/sim/terrain';

/** Liegt irgendwo Luft unter Erde? */
function keineHoehlen(t: Terrain): boolean {
  for (let x = 0; x < t.width; x++) {
    let luft = false;
    for (let y = t.height - 1; y >= 0; y--) {
      const v = t.get(x, y);
      if (v === AIR) luft = true;
      else if (luft && v === DIRT) return false;
    }
  }
  return true;
}

function zaehleErde(t: Terrain): number {
  let n = 0;
  for (const v of t.mask) if (v === DIRT) n++;
  return n;
}

function hashOf(t: Terrain): number {
  const h = new Hasher();
  t.addToHash(h);
  return h.digest();
}

describe('Terrain.generate', () => {
  it('der Fels reicht über die Kampfleiste: kein Panzer fällt dahinter', () => {
    expect(WORLD_H - ROCK_H).toBeLessThan(LEISTE_OBEN);
  });

  it('gleicher Seed ergibt die gleiche Maske, anderer Seed eine andere', () => {
    expect(hashOf(Terrain.generate(42))).toBe(hashOf(Terrain.generate(42)));
    expect(hashOf(Terrain.generate(42))).not.toBe(hashOf(Terrain.generate(43)));
  });

  it('Oberfläche liegt überall im spielbaren Bereich, unten liegt überall Fels', () => {
    for (const seed of [1, 2, 3, 42, 1234, 99999, 0xdeadbeef]) {
      const t = Terrain.generate(seed);
      let fehler = 0;
      for (let x = 0; x < t.width; x++) {
        const s = t.surfaceY(x);
        if (s < Math.floor(WORLD_H * 0.35) || s > Math.floor(WORLD_H * 0.85)) fehler++;
        for (let y = WORLD_H - ROCK_H; y < WORLD_H; y++) if (t.get(x, y) !== ROCK) fehler++;
        // Erde ohne Lücken von der Oberfläche bis zum Fels
        for (let y = s; y < WORLD_H - ROCK_H; y++) if (t.get(x, y) !== DIRT) fehler++;
      }
      expect(fehler).toBe(0);
    }
  });

  it('die Ränder sind flach und das Gelände dazwischen hügelig', () => {
    for (const seed of [1, 7, 42, 555]) {
      const t = Terrain.generate(seed);
      const edge = Math.floor(WORLD_W / 10);
      for (let x = 1; x < edge; x++) expect(t.surfaceY(x)).toBe(t.surfaceY(0));
      for (let x = WORLD_W - edge; x < WORLD_W; x++) {
        expect(t.surfaceY(x)).toBe(t.surfaceY(WORLD_W - 1));
      }
      let lo = WORLD_H;
      let hi = 0;
      for (let x = 0; x < WORLD_W; x++) {
        lo = Math.min(lo, t.surfaceY(x));
        hi = Math.max(hi, t.surfaceY(x));
      }
      expect(hi - lo).toBeGreaterThan(30);
    }
  });

  it('Referenz-Hash für Seed 42 (fällt auf, wenn der Generator sich ändert)', () => {
    expect(hashOf(Terrain.generate(42))).toBe(REFERENZ_HASH);
  });
});

describe('Terrain.carve und fill', () => {
  it('carve sprengt einen runden Krater, knapp außerhalb bleibt alles gleich', () => {
    const t = Terrain.generate(42);
    const vorher = t.mask.slice();
    const cx = 800;
    const cy = t.surfaceY(cx) + 20;
    const r = 40;
    const n = t.carve(cx, cy, r);
    expect(n).toBeGreaterThan(0);
    let removed = 0;
    for (let y = cy - r - 3; y <= cy + r + 3; y++) {
      for (let x = cx - r - 3; x <= cx + r + 3; x++) {
        const d2 = (x - cx) ** 2 + (y - cy) ** 2;
        const i = y * t.width + x;
        if (d2 <= r * r) {
          expect(t.mask[i]).toBe(AIR);
          if (vorher[i] !== AIR) removed++;
        } else {
          expect(t.mask[i]).toBe(vorher[i]);
        }
      }
    }
    expect(removed).toBe(n);
  });

  it('Krater unter der Oberfläche: kurz ein Überhang, dann strömt die Erde nach', () => {
    const t = Terrain.generate(42);
    const cx = 800;
    const s = t.surfaceY(cx);
    const r = 25;
    t.carve(cx, s + 60, r);
    // direkt nach der Explosion steht die Decke noch
    expect(t.get(cx, s + 10)).toBe(DIRT);
    expect(t.get(cx, s + 60)).toBe(AIR);
    expect(t.isSettled()).toBe(false);
    t.settleAll();
    expect(t.isSettled()).toBe(true);
    // keine Höhle mehr: die Erde ist um die Kratertiefe nachgerutscht
    expect(t.get(cx, s + 60)).toBe(DIRT);
    expect(t.surfaceY(cx)).toBe(s + 2 * r + 1);
    expect(keineHoehlen(t)).toBe(true);
  });

  it('schräg seitlicher Krater: auch die Erde neben dem Krater rutscht nach', () => {
    const t = Terrain.generate(42);
    const cx = 800;
    const sBefore = t.surfaceY(cx - 30);
    t.carve(cx, t.surfaceY(cx) + 50, 30);
    t.settleAll();
    expect(t.surfaceY(cx - 30)).toBeGreaterThan(sBefore);
    expect(keineHoehlen(t)).toBe(true);
  });

  it('Nachrutschen ist sichtbar: pro Tick fällt die Erde höchstens SETTLE_SPEED Pixel', () => {
    const t = Terrain.generate(42);
    const cx = 800;
    const s = t.surfaceY(cx);
    t.carve(cx, s + 60, 25);
    const v = t.version;
    expect(t.settle()).toBe(true);
    expect(t.version).toBe(v + 1);
    expect(t.surfaceY(cx)).toBe(s + SETTLE_SPEED);
    let ticks = 1;
    while (t.settle()) ticks++;
    // 51 Pixel Lücke bei 4 Pixeln pro Tick
    expect(ticks).toBe(Math.ceil(51 / SETTLE_SPEED));
    expect(t.settle()).toBe(false);
  });

  it('aufgeschüttete Erde in der Luft fällt herunter und bildet einen Haufen', () => {
    const t = Terrain.generate(42);
    const cx = 800;
    const s = t.surfaceY(cx);
    const n = t.fill(cx, s - 150, 20);
    t.settleAll();
    expect(keineHoehlen(t)).toBe(true);
    expect(t.surfaceY(cx)).toBeLessThan(s);
    // es geht keine Erde verloren
    expect(zaehleErde(t)).toBe(zaehleErde(Terrain.generate(42)) + n);
  });

  it('Nachrutschen ist deterministisch, auch nach clone mitten im Rutschen', () => {
    const a = Terrain.generate(7);
    a.carve(400, a.surfaceY(400) + 40, 30);
    a.carve(900, a.surfaceY(900) + 20, 50);
    a.settle();
    a.settle();
    const b = a.clone();
    expect(hashOf(b)).toBe(hashOf(a));
    a.settleAll();
    b.settleAll();
    expect(hashOf(b)).toBe(hashOf(a));
  });

  it('ruhendes Gelände ändert sich durch settle nicht', () => {
    const t = Terrain.generate(42);
    expect(t.isSettled()).toBe(true);
    expect(t.settle()).toBe(false);
    expect(t.version).toBe(0);
    expect(keineHoehlen(t)).toBe(true);
  });

  it('Fels ist unzerstörbar', () => {
    const t = Terrain.generate(42);
    t.carve(800, WORLD_H, 200);
    for (let x = 0; x < t.width; x++) {
      for (let y = WORLD_H - ROCK_H; y < WORLD_H; y++) expect(t.get(x, y)).toBe(ROCK);
    }
    expect(t.get(800, WORLD_H - ROCK_H - 1)).toBe(AIR);
  });

  it('fill baut Erde nur in Luft auf, Fels bleibt Fels', () => {
    const t = Terrain.generate(42);
    const s = t.surfaceY(800);
    const n = t.fill(800, s, 30);
    expect(n).toBeGreaterThan(0);
    expect(t.get(800, s - 20)).toBe(DIRT);
    expect(t.surfaceY(800)).toBe(s - 30);
    // vorhandene Erde zählt nicht mit
    const vorher = t.mask.slice();
    expect(t.fill(800, s, 30)).toBe(0);
    expect(t.mask).toEqual(vorher);
    // Fels bleibt Fels
    t.fill(800, WORLD_H - 1, 50);
    expect(t.get(800, WORLD_H - 1)).toBe(ROCK);
  });

  it('Krater am Rand der Karte und ganz außerhalb sind unproblematisch', () => {
    const t = Terrain.generate(42);
    expect(() => t.carve(-10, 400, 50)).not.toThrow();
    expect(() => t.carve(WORLD_W + 10, 400, 50)).not.toThrow();
    expect(t.carve(-500, -500, 20)).toBe(0);
    expect(t.carve(800, 500, 0)).toBeLessThanOrEqual(1);
  });

  it('version steigt nur, wenn sich wirklich etwas ändert', () => {
    const t = Terrain.generate(42);
    const cy = t.surfaceY(800) + 10;
    expect(t.version).toBe(0);
    t.carve(800, 100, 20); // nur Luft
    expect(t.version).toBe(0);
    t.carve(800, cy, 20);
    expect(t.version).toBe(1);
    t.carve(800, cy, 20); // schon leer
    expect(t.version).toBe(1);
    t.fill(800, cy, 20);
    expect(t.version).toBe(2);
    t.fill(800, cy, 20); // schon voll
    expect(t.version).toBe(2);
  });

  it('carve mit r = 80 ist schnell', () => {
    const t = Terrain.generate(42);
    const start = performance.now();
    for (let i = 0; i < 200; i++) t.carve(300 + i * 5, t.surfaceY(300 + i * 5) + 10, 80);
    const proKrater = (performance.now() - start) / 200;
    expect(proKrater).toBeLessThan(2);
  });
});

describe('Terrain.get, isSolid, clone', () => {
  it('außerhalb der Grenzen: links, rechts, oben Luft, unten Fels', () => {
    const t = Terrain.generate(42);
    expect(t.get(-1, 500)).toBe(AIR);
    expect(t.get(WORLD_W, 500)).toBe(AIR);
    expect(t.get(500, -1)).toBe(AIR);
    expect(t.get(500, WORLD_H)).toBe(ROCK);
    expect(t.get(-1, WORLD_H + 5)).toBe(ROCK);
    expect(t.isSolid(-1, 500)).toBe(false);
    expect(t.isSolid(500, -1)).toBe(false);
    expect(t.isSolid(500, WORLD_H)).toBe(true);
    expect(t.isSolid(500, WORLD_H - 1)).toBe(true);
    expect(t.surfaceY(-1)).toBe(WORLD_H);
  });

  it('clone ist unabhängig vom Original', () => {
    const a = Terrain.generate(42);
    const b = a.clone();
    expect(hashOf(b)).toBe(hashOf(a));
    b.carve(800, b.surfaceY(800) + 10, 30);
    expect(hashOf(b)).not.toBe(hashOf(a));
    expect(a.version).toBe(0);
    expect(b.version).toBe(1);
    expect(a.get(800, a.surfaceY(800) + 10)).toBe(DIRT);
  });
});

describe('Terrain.surfaceSlope', () => {
  it('flaches Gelände ergibt 0, Steigung nach rechts positiv, Gefälle negativ', () => {
    const flat = new Terrain(100, 100);
    for (let x = 0; x < 100; x++) for (let y = 60; y < 100; y++) flat.mask[y * 100 + x] = DIRT;
    expect(flat.surfaceSlope(50, 5)).toBe(0);

    const rampe = new Terrain(100, 100);
    for (let x = 0; x < 100; x++) for (let y = 99 - x; y < 100; y++) rampe.mask[y * 100 + x] = DIRT;
    expect(rampe.surfaceSlope(50, 5)).toBe(450);
    const fall = new Terrain(100, 100);
    for (let x = 0; x < 100; x++) for (let y = x; y < 100; y++) fall.mask[y * 100 + x] = DIRT;
    expect(fall.surfaceSlope(50, 5)).toBe(-450);
  });
});

const REFERENZ_HASH = 1874349632;

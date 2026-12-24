import { describe, expect, it } from 'vitest';
import { WEAPONS, waffeNamens } from '../src/sim/weapons';
import { BODEN, FERN, GEGNER, ICH, maskeGleich, welt, werfe } from './paket3-hilfe';

/** Senkrechter Fall aus 30 Pixeln Höhe über dem Boden bei x. */
const fall = (x: number) => ({ x, y: BODEN - 30 });

describe('Paket 3: Daten', () => {
  it('87 Waffen in 28 Familien, Stufen lückenlos 1..n, Namen eindeutig', () => {
    expect(WEAPONS.length).toBe(87);
    expect(new Set(WEAPONS.map((w) => w.name)).size).toBe(87);
    const familien = new Set(WEAPONS.map((w) => w.familie));
    expect(familien.size).toBe(28);
    for (const f of familien) {
      const stufen = WEAPONS.filter((w) => w.familie === f)
        .map((w) => w.stufe)
        .sort((a, b) => a - b);
      expect(stufen).toEqual(stufen.map((_, i) => i + 1));
    }
  });
  it('die 20 Stufen aus Paket 3 mit den richtigen Familien und Stufen', () => {
    const soll: [string, string, number][] = [
      ['Maulwurf', 'Maulwurf', 1],
      ['Großmaulwurf', 'Maulwurf', 2],
      ['Baggersee', 'Maulwurf', 3],
      ['Erdloch', 'Erdloch', 1],
      ['Bodenfalle', 'Erdloch', 2],
      ['Kraterfeld', 'Erdloch', 3],
      ['Wühlmaus', 'Wühlmaus', 1],
      ['Torpedoschwarm', 'Wühlmaus', 2],
      ['Untergrundbewegung', 'Wühlmaus', 3],
      ['Riesenwühler', 'Wühlmaus', 4],
      ['Luftpost', 'Luftpost', 1],
      ['Hubschrauberpost', 'Luftpost', 2],
      ['Bombenpost', 'Luftpost', 3],
      ['Donnergrollen', 'Luftpost', 4],
      ['Amboss', 'Amboss', 1],
      ['Bodenstoß', 'Amboss', 2],
      ['Ananasregen', 'Ananas', 4],
      ['Kakteenhagel', 'Stachelbeere', 2],
      ['Maulwurfsauge', 'Adlerauge', 2],
      ['Spürnase', 'Adlerauge', 3],
    ];
    for (const [name, familie, stufe] of soll) {
      const w = waffeNamens(name);
      expect([w.familie, w.stufe]).toEqual([familie, stufe]);
    }
  });
});

describe('Maulwurf (Graben)', () => {
  const REIHE: [string, number, number, number, number][] = [
    // Name, Explosionen, Radius, Schaden, Tiefer je Explosion
    ['Maulwurf', 5, 33, 12, 5],
    ['Großmaulwurf', 4, 40, 18, 7],
  ];
  for (const [name, n, r, schaden, tiefer] of REIHE) {
    it(`${name}: ${n} Explosionen an derselben Stelle, je ${tiefer} Pixel tiefer, gräbt ein Loch`, () => {
      const w = welt([ICH, FERN]);
      const l = werfe(w, name, fall(1010));
      expect(l.explosionen.length).toBe(n);
      l.explosionen.sort((a, b) => a.tick - b.tick);
      const y0 = l.explosionen[0]!.y;
      l.explosionen.forEach((e, i) => {
        expect(e.x).toBe(1010);
        expect(e.r).toBe(r);
        expect(e.y).toBe(y0 + i * tiefer);
      });
      // das Loch ist tiefer als bei einem einzigen Schuss dieser Größe
      expect(w.terrain.surfaceY(1010)).toBeGreaterThan(y0 + (n - 1) * tiefer + r - 4);
      expect(l.verlust).toBe(0);
      expect(schaden).toBeGreaterThan(0);
    });
  }
  it('Maulwurf: ein Panzer über dem Loch nimmt von jeder Explosion im Radius den Schaden', () => {
    const w = welt([ICH, GEGNER]);
    const l = werfe(w, 'Maulwurf', fall(1010));
    expect(l.explosionen.filter((e) => e.nah).length).toBeGreaterThanOrEqual(1);
    expect(l.verlust).toBe(12 * l.explosionen.filter((e) => e.nah).length);
  });
  it('Maulwurf: trifft er direkt einen Panzer, gibt es Schaden, aber kein Loch (keine Sprengwaffe)', () => {
    const w = welt([ICH, GEGNER]);
    const vorher = w.terrain.mask.slice();
    const l = werfe(w, 'Maulwurf', { x: 1010, y: BODEN - 60 });
    expect(l.explosionen.length).toBe(5);
    // der Panzer sinkt nicht ein, die tieferen Explosionen erreichen ihn nicht mehr
    expect(l.verlust).toBe(12 * l.explosionen.filter((e) => e.nah).length);
    expect(l.verlust).toBeGreaterThanOrEqual(24);
    expect(maskeGleich(w.terrain.mask, vorher)).toBe(true);
  });
  it('Maulwurf: Explosionen kommen im Takt von 14 Ticks', () => {
    const l = werfe(welt([ICH, FERN]), 'Maulwurf', fall(1010));
    const ticks = l.explosionen.map((e) => e.tick).sort((a, b) => a - b);
    for (let i = 1; i < ticks.length; i++) expect(ticks[i]! - ticks[i - 1]!).toBe(14);
  });
  it('Baggersee: 12 Maulwürfe mit je 4 Sprüngen = 48 Explosionen, jede woanders', () => {
    const w = welt([ICH, FERN]);
    const l = werfe(w, 'Baggersee', { ...fall(1010), fan: 1 });
    expect(l.explosionen.length).toBe(48);
    expect(new Set(l.explosionen.map((e) => e.r))).toEqual(new Set([26]));
    const xs = l.explosionen.map((e) => e.x);
    expect(new Set(xs).size).toBeGreaterThan(20);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(40);
    // der Fächer landet links und rechts vom Ziel, die Sprünge (je bis 38 Pixel) kommen dazu
    expect(Math.min(...xs)).toBeLessThan(1010 - 60);
    expect(Math.max(...xs)).toBeGreaterThan(1010 + 60);
    expect(l.verlust).toBe(0);
  });
  it('Baggersee: Schaden 6 je Explosion im Radius', () => {
    const w = welt([ICH, GEGNER]);
    const l = werfe(w, 'Baggersee', { ...fall(1010), fan: 1 });
    expect(l.verlust).toBe(6 * l.explosionen.filter((e) => e.nah).length);
    expect(l.verlust).toBeGreaterThan(0);
  });
});

describe('Erdloch (Explosionen im Boden)', () => {
  it('Erdloch: 4 Explosionen in einer Reihe, 3 Durchgänge, 10 Pixel unter der Oberfläche', () => {
    const w = welt([ICH, FERN]);
    const l = werfe(w, 'Erdloch', fall(1010));
    const ex = l.explosionen.sort((a, b) => a.tick - b.tick);
    expect(ex.map((e) => e.x)).toEqual([1, 2, 3].flatMap(() => [983, 1001, 1019, 1037]));
    for (const e of ex) {
      expect(e.y).toBe(BODEN - 1 + 10);
      expect(e.r).toBe(13);
    }
    // die Reihe sackt ein: tiefer als die Oberfläche, Boden darüber gibt es nicht mehr
    expect(w.terrain.surfaceY(1010)).toBeGreaterThan(BODEN + 15);
  });
  it('Erdloch: Panzer im Radius bekommt 10 je Explosion, 30 je Stelle', () => {
    const w = welt([ICH, GEGNER]);
    const l = werfe(w, 'Erdloch', fall(1010));
    expect(l.verlust).toBe(10 * l.explosionen.filter((e) => e.nah).length);
    expect(l.verlust).toBeGreaterThanOrEqual(50);
    expect(l.verlust).toBeLessThanOrEqual(120);
  });
  const ZUFALL: [string, number, number, number, number][] = [
    // Name, Zahl, Streuung, Tiefe, Radius
    ['Bodenfalle', 12, 70, 30, 40],
    ['Kraterfeld', 15, 110, 40, 53],
  ];
  for (const [name, n, streu, tiefe, r] of ZUFALL) {
    it(`${name}: ${n} zufällige Explosionen bis ${streu} Pixel seitlich und ${tiefe} Pixel tief`, () => {
      const w = welt([ICH, FERN]);
      const vorher = w.terrain.mask.slice();
      const l = werfe(w, name, fall(1010));
      expect(l.explosionen.length).toBe(n);
      for (const e of l.explosionen) {
        expect(Math.abs(e.x - 1010)).toBeLessThanOrEqual(streu);
        expect(e.y).toBeGreaterThanOrEqual(BODEN);
        expect(e.y).toBeLessThanOrEqual(BODEN - 1 + 1 + tiefe);
        expect(e.r).toBe(r);
      }
      expect(new Set(l.explosionen.map((e) => e.x)).size).toBeGreaterThan(n / 2);
      expect(maskeGleich(w.terrain.mask, vorher)).toBe(false);
      // gleicher Seed, gleicher Ablauf
      const w2 = welt([ICH, FERN]);
      expect(werfe(w2, name, fall(1010)).explosionen.map((e) => e.x)).toEqual(
        l.explosionen.map((e) => e.x),
      );
    });
  }
  it('Erdloch: Panzertreffer macht Schaden ohne Krater, Aufschlag im Boden gräbt wie immer', () => {
    const w = welt([ICH, GEGNER]);
    const vorher = w.terrain.mask.slice();
    const l = werfe(w, 'Erdloch', { x: 1010, y: BODEN - 60 });
    expect(l.explosionen.length).toBe(12);
    expect(l.verlust).toBeGreaterThanOrEqual(40);
    expect(maskeGleich(w.terrain.mask, vorher)).toBe(true);
  });
  it('Bodenfalle und Kraterfeld: Schaden 10 je Explosion im Radius', () => {
    for (const name of ['Bodenfalle', 'Kraterfeld']) {
      const l = werfe(welt([ICH, GEGNER]), name, fall(1010));
      expect(l.verlust).toBe(10 * l.explosionen.filter((e) => e.nah).length);
      expect(l.verlust).toBeGreaterThan(0);
    }
  });
});

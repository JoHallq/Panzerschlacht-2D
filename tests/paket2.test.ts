import { describe, expect, it } from 'vitest';
import { AIR, DIRT } from '../src/sim/terrain';
import { tankCol } from '../src/sim/tank';
import { waffeNamens } from '../src/sim/weapons';
import { World } from '../src/sim/world';
import { BODEN, B, bisRuhe, ende, fallAufPanzer, welt, ziel } from './waffen-hilfe';

/** Waffen aus Paket 2 (Schritt 2.5): Aufteilen, Rollen, Rutschen, Funken, Hüpfburg. */

/** Feuert Waffe von Panzer 0 (450°/Kraft 50) und gibt die Welt vor dem ersten Tick zurück. */
function feuer(w: World, name: string, winkel = 450, kraft = 50): void {
  w.step([
    {
      tankId: 0,
      move: 0,
      angle: winkel,
      power: kraft,
      weaponId: waffeNamens(name).id,
      confirm: true,
    },
  ]);
}

/** Läuft Tick für Tick bis zur Ruhe; ruft pro Tick `beobachte` auf. Gibt die Explosionen zurück. */
function lauf(w: World, beobachte?: (w: World) => void): number {
  const gesehen = new Set(w.explosions);
  for (let i = 0; i < 6000 && !w.isQuiet(); i++) {
    w.step();
    beobachte?.(w);
    for (const e of w.explosions) gesehen.add(e);
  }
  expect(w.isQuiet()).toBe(true);
  return gesehen.size;
}

describe('Ananas-Familie: Granaten', () => {
  it('Ananas: prallt 4-mal ab, explodiert beim 5. Bodenkontakt, Sprengwaffe', () => {
    const waffe = waffeNamens('Ananas');
    expect([waffe.bounces, waffe.radius, waffe.damage, waffe.blastOnTank]).toEqual([
      4,
      53,
      50,
      true,
    ]);
    const w = welt([200]);
    feuer(w, 'Ananas');
    const p = w.projectiles[0]!;
    let abpraller = 0;
    const version = w.terrain.version;
    const explosionen = lauf(w, () => {
      if (p.bouncesLeft < 4 - abpraller) {
        abpraller++;
        expect(w.terrain.version).toBe(version);
      }
    });
    expect(abpraller).toBe(4);
    expect(explosionen).toBe(1);
    const r = fallAufPanzer('Ananas');
    expect(r.schaden).toBe(50);
    expect(r.boden).toBeLessThan(r.vorher);
  });

  it.each([
    ['Ananas-Trio', 3, 25, 25, 33],
    ['Obstsalat', 5, 20, 20, 33],
  ])(
    '%s: Explosion plus %i kleine Granaten (%i + n × %i, Radius %i)',
    (name, teile, schaden0, schaden, radius) => {
      const waffe = waffeNamens(name);
      expect(waffe.damage).toBe(schaden0);
      const w = welt([200]);
      feuer(w, name);
      w.projectiles[0]!.boost = 2;
      let geteilt = false;
      const explosionen = lauf(w, () => {
        if (!geteilt && w.projectiles.length > 1) {
          geteilt = true;
          expect(w.projectiles.length).toBe(teile);
          for (const p of w.projectiles) {
            expect([p.damage, p.radius, p.bouncesLeft, p.boost]).toEqual([schaden, radius, 2, 2]);
            expect([p.owner, p.weapon]).toEqual([0, waffe.id]);
          }
          // die Hauptgranate ist explodiert
          expect(w.explosions.length).toBe(1);
        }
      });
      expect(geteilt).toBe(true);
      expect(explosionen).toBe(1 + teile);
    },
  );

  it('Treffer am Panzer: Explosion und Granaten, Krater; senkrecht hoch fliegende fallen zurück', () => {
    const trio = fallAufPanzer('Ananas-Trio');
    // 25 für die Granate, dazu die mittlere Granate, die senkrecht hochfliegt und zurückfällt
    expect(trio.schaden).toBe(25 + 25);
    expect(trio.boden).toBeLessThan(trio.vorher);
    const salat = fallAufPanzer('Obstsalat');
    expect(salat.schaden).toBe(20 + 20);
  });
});

describe('Bruchpilot-Familie: bricht in Teile, die seitlich wegfliegen', () => {
  it.each([
    ['Bruchpilot', 2, 20, 40],
    ['Doppelbruch', 4, 18, 33],
    ['Scherbenhaufen', 9, 15, 26],
  ])(
    '%s: %i Teile à %i Schaden, Radius %i, keine eigene Explosion',
    (name, teile, schaden, radius) => {
      const w = welt([200]);
      feuer(w, name);
      let geteilt = false;
      const explosionen = lauf(w, () => {
        if (!geteilt && w.projectiles.length > 1) {
          geteilt = true;
          expect(w.projectiles.length).toBe(teile);
          expect(w.explosions.length).toBe(0);
          for (const p of w.projectiles) expect([p.damage, p.radius]).toEqual([schaden, radius]);
          // gleichmäßig von links nach rechts
          const vx = w.projectiles.map((p) => p.vx);
          expect(vx).toEqual([...vx].sort((a, b) => a - b));
          expect(vx[0]).toBe(-vx[teile - 1]!);
          expect(w.projectiles.every((p) => p.vy < 0)).toBe(true);
        }
      });
      expect(explosionen).toBe(teile);
      // die Teile landen links und rechts vom Aufschlagpunkt
      const spuren = w.trails.get(0)!;
      expect(spuren.length).toBe(1 + teile);
      const xs = spuren.slice(1).map((s) => ende(s).x);
      const mitte = ende(spuren[0]!).x;
      expect(Math.min(...xs)).toBeLessThan(mitte);
      expect(Math.max(...xs)).toBeGreaterThan(mitte);
    },
  );

  it('Kettenreaktion: 2, 4, dann 8 Teile; jede Welle explodiert, die Kugel selbst nicht', () => {
    const w = welt([200]);
    feuer(w, 'Kettenreaktion');
    const gesehen = new Set<number>();
    const explosionen = lauf(w, () => gesehen.add(w.projectiles.length));
    expect([...gesehen].filter((n) => n > 1)).toEqual(expect.arrayContaining([2, 4, 8]));
    expect(Math.max(...gesehen)).toBe(8);
    expect(explosionen).toBe(2 + 4 + 8);
    expect(waffeNamens('Kettenreaktion').damage).toBe(18);
  });

  it('Treffer am Panzer: Schaden wie ein Teil, dazu höchstens vier Teile, die in der Nähe landen', () => {
    for (const [name, schaden] of [
      ['Bruchpilot', 20],
      ['Doppelbruch', 18],
      ['Scherbenhaufen', 15],
      ['Kettenreaktion', 18],
    ] as const) {
      const r = fallAufPanzer(name);
      expect(r.schaden % schaden).toBe(0);
      expect(r.schaden).toBeGreaterThan(0);
      expect(r.schaden).toBeLessThanOrEqual(schaden * (name === 'Kettenreaktion' ? 15 : 5));
      // der Treffer selbst gräbt nicht; die Krater der Teile daneben reichen bis unter ihn
      const tief = waffeNamens(name).radius * (name === 'Kettenreaktion' ? 3 : 1);
      expect(r.w.terrain.surfaceY(tankCol(r.w.tanks[1]!))).toBeLessThan(BODEN + tief);
    }
  });
});

describe('Stachelbeere: zerfällt kurz vor dem Aufprall in 12 Stacheln', () => {
  it('teilt sich in der Luft, ohne Explosion, dann 12 Explosionen', () => {
    const w = welt([200]);
    feuer(w, 'Stachelbeere');
    const version = w.terrain.version;
    let geteilt = false;
    const explosionen = lauf(w, () => {
      if (!geteilt && w.projectiles.length > 1) {
        geteilt = true;
        expect(w.projectiles.length).toBe(12);
        expect(w.explosions.length).toBe(0);
        expect(w.terrain.version).toBe(version);
        // noch in der Luft, aber kurz vor dem Boden
        const y = Math.floor(w.projectiles[0]!.y / 4096);
        expect(y).toBeLessThan(BODEN - 5);
        expect(y).toBeGreaterThanOrEqual(BODEN - 55);
      }
    });
    expect(geteilt).toBe(true);
    expect(explosionen).toBe(12);
    // Stacheln fächern sich waagerecht auf
    const xs = w.trails
      .get(0)!
      .slice(1)
      .map((s) => ende(s).x);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(20);
  });

  it('Stacheln machen je 10 Schaden', () => {
    const r = fallAufPanzer('Stachelbeere');
    // von oben fallen nur die Stacheln in der Mitte auf den Panzer
    expect(r.schaden).toBeGreaterThan(0);
    expect(r.schaden % 10).toBe(0);
    expect(r.schaden).toBeLessThanOrEqual(120);
  });
});

/** Spalte, an der ein Roller (450°/Kraft 50 von Spalte 200) zum ersten Mal am Boden aufsetzt. */
function landeX(name: string): number {
  const w = welt([200]);
  feuer(w, name);
  const p = w.projectiles[0]!;
  for (let i = 0; i < 2000 && p.st['rollen.an'] !== 1; i++) w.step();
  expect(p.st['rollen.an']).toBe(1);
  return Math.floor(p.x / 4096);
}

describe('Rollen: Kullerkeks, Rückwärtsrolle', () => {
  // [Name, Richtung, Weg, Radius, Schaden]
  it.each([
    ['Kullerkeks', 1, 240, 20, 20],
    ['Dampfwalze', 1, 140, 40, 40],
    ['Rückwärtsrolle', -1, 240, 20, 20],
    ['Schwere Rückwärtsrolle', -1, 140, 33, 40],
  ])('%s: rollt %i × %i Pixel und explodiert dann', (name, richtung, weg, radius, schaden) => {
    const waffe = waffeNamens(name);
    expect([waffe.radius, waffe.damage]).toEqual([radius, schaden]);
    const w = welt([200]);
    feuer(w, name);
    const p = w.projectiles[0]!;
    let landeX = -1;
    const version = w.terrain.version;
    const explosionen = lauf(w, () => {
      if (landeX < 0 && p.st['rollen.an'] === 1) {
        landeX = Math.floor(p.x / 4096);
        // beim Landen kein Krater: es rollt erst
        expect(w.terrain.version).toBe(version);
      }
    });
    expect(explosionen).toBe(1);
    expect(landeX).toBeGreaterThan(0);
    const e = ende(w.trails.get(0)![0]!);
    expect(e.x - landeX).toBe(richtung * weg);
    expect(e.y).toBe(BODEN);
    // Krater am Ende der Rolle, nicht an der Landung
    expect(w.terrain.surfaceY(e.x)).toBeGreaterThan(BODEN + radius / 2);
    expect(w.terrain.surfaceY(landeX)).toBe(BODEN);
  });

  it('Schneeball: wächst beim Rollen von 5 auf 48 Schaden', () => {
    for (const [name, richtung] of [
      ['Schneeball', 1],
      ['Rückwärts-Schneeball', -1],
    ] as const) {
      const w = welt([200]);
      feuer(w, name);
      const p = w.projectiles[0]!;
      const schaden: number[] = [];
      const radien: number[] = [];
      lauf(w, () => {
        if (p.st['rollen.an'] === 1) {
          schaden.push(p.damage);
          radien.push(p.radius);
        }
      });
      expect(schaden[0]).toBe(5);
      expect(schaden[schaden.length - 1]).toBeGreaterThan(44);
      expect(schaden.every((d, i) => i === 0 || d >= schaden[i - 1]!)).toBe(true);
      expect(radien[0]).toBeLessThan(radien[radien.length - 1]!);
      expect(radien[radien.length - 1]).toBeLessThanOrEqual(33);
      expect(Math.sign(ende(w.trails.get(0)![0]!).x - landeX(name))).toBe(richtung);
    }
  });

  it('explodiert bei Panzerkontakt, ohne den Panzer einzugraben', () => {
    const landung = landeX('Kullerkeks');
    const w = welt([200, landung + 100]);
    const version = w.terrain.version;
    feuer(w, 'Kullerkeks');
    expect(lauf(w)).toBe(1);
    const e = ende(w.trails.get(0)![0]!);
    expect(e.x).toBeLessThan(landung + 100);
    expect(e.x).toBeGreaterThan(landung + 60);
    expect(w.tanks[1]!.maxHp - w.tanks[1]!.hp).toBe(20);
    expect(w.terrain.version).toBe(version);
  });

  it('Schneeball richtet mehr an, je weiter er gerollt ist', () => {
    const landung = landeX('Schneeball');
    const schaden = (abstand: number): number => {
      const w = welt([200, landung + abstand]);
      feuer(w, 'Schneeball');
      lauf(w);
      return w.tanks[1]!.maxHp - w.tanks[1]!.hp;
    };
    const nah = schaden(60);
    const fern = schaden(250);
    expect(nah).toBeGreaterThanOrEqual(5);
    expect(fern).toBeGreaterThan(nah);
    expect(fern).toBeLessThanOrEqual(48);
  });

  it('folgt dem Gelände: steigt Stufen hinauf und klettert über jede Wand', () => {
    const landung = landeX('Kullerkeks');
    // Treppe: alle 10 Pixel 2 Pixel höher
    const treppe = welt([200]);
    for (let x = landung + 20; x < B; x++) {
      const hoch = 2 * Math.floor((x - landung - 20) / 10 + 1);
      for (let y = BODEN - hoch; y < BODEN; y++) treppe.terrain.mask[y * B + x] = DIRT;
    }
    const hoehe = treppe.terrain.surfaceY(landung + 240);
    expect(hoehe).toBeLessThan(BODEN - 20);
    feuer(treppe, 'Kullerkeks');
    expect(lauf(treppe)).toBe(1);
    const e = ende(treppe.trails.get(0)![0]!);
    expect(e.x - landung).toBe(240);
    expect(e.y).toBe(hoehe);

    // senkrechte Wände, niedrig und sehr hoch: der Weg zählt nur waagerecht
    for (const hoch of [12, 200]) {
      const wand = welt([200]);
      for (let x = landung + 80; x < B; x++)
        for (let y = BODEN - hoch; y < BODEN; y++) wand.terrain.mask[y * B + x] = DIRT;
      feuer(wand, 'Kullerkeks');
      expect(lauf(wand)).toBe(1);
      const ew = ende(wand.trails.get(0)![0]!);
      expect(ew.x).toBe(landung + 240);
      expect(ew.y).toBe(BODEN - hoch);
    }
  });

  it('trifft es im Flug eine Klippe, klettert es von dort hinauf', () => {
    const klippe = landeX('Kullerkeks') - 60;
    const w = welt([200]);
    for (let x = klippe; x < B; x++)
      for (let y = BODEN - 200; y < BODEN; y++) w.terrain.mask[y * B + x] = DIRT;
    feuer(w, 'Kullerkeks');
    expect(lauf(w)).toBe(1);
    const e = ende(w.trails.get(0)![0]!);
    expect(e.x).toBeGreaterThan(klippe + 200);
    expect(e.y).toBe(BODEN - 200);
  });

  it('rollt über eine Kante: fällt, landet und rollt den Rest des Wegs', () => {
    const landung = landeX('Kullerkeks');
    const w = welt([200]);
    for (let x = landung + 100; x < B; x++)
      for (let y = BODEN; y < BODEN + 30; y++) w.terrain.mask[y * B + x] = AIR;
    feuer(w, 'Kullerkeks');
    const p = w.projectiles[0]!;
    let frei = false;
    let wieder = false;
    expect(
      lauf(w, () => {
        if (frei && p.st['rollen.an'] === 1) wieder = true;
        if (p.st['rollen.an'] === 0 && p.st['rollen.weg']! > 0) frei = true;
      }),
    ).toBe(1);
    expect(frei).toBe(true);
    expect(wieder).toBe(true);
    const e = ende(w.trails.get(0)![0]!);
    // der Weg zählt nur die Rollschritte: der Fall kommt dazu
    expect(e.x).toBeGreaterThanOrEqual(landung + 240);
    expect(e.y).toBe(BODEN + 30);
  });
});

describe('Bananenschale: Frucht und rutschende Schale', () => {
  /** Landestelle der Frucht, 450°/Kraft 50. */
  const spalte = ziel('Bananenschale');

  it('Bananenschale: teilt sich kurz vor dem Boden in Frucht (45) und Schale (15)', () => {
    const waffe = waffeNamens('Bananenschale');
    expect(waffe.terrain).toBe('none');
    const w = welt([200]);
    const version = w.terrain.version;
    feuer(w, 'Bananenschale');
    let geteilt = false;
    const explosionen = lauf(w, () => {
      if (!geteilt && w.projectiles.length > 1) {
        geteilt = true;
        expect(w.projectiles.map((p) => p.damage).sort((a, b) => a - b)).toEqual([15, 45]);
        expect(w.projectiles.map((p) => p.st['rutschen.schale'])).toEqual([0, 1]);
        expect(w.explosions.length).toBe(0);
        const y = Math.floor(w.projectiles[0]!.y / 4096);
        expect(y).toBeLessThan(BODEN - 5);
      }
    });
    expect(geteilt).toBe(true);
    expect(explosionen).toBe(2);
    expect(w.terrain.version).toBe(version);
    // die Schale rutscht deutlich weiter als die Frucht liegt
    const [, frucht, schale] = w.trails.get(0)!.map((s) => ende(s).x);
    expect(Math.abs(schale! - frucht!)).toBeGreaterThan(150);
  });

  it('die Schale wird langsamer, bis sie steht, und explodiert dann', () => {
    const w = welt([200]);
    feuer(w, 'Bananenschale');
    const tempi: number[] = [];
    lauf(w, () => {
      const schale = w.projectiles.find((p) => p.st['rutschen.an'] === 1);
      if (schale) tempi.push(schale.st['rutschen.v']!);
    });
    expect(tempi.length).toBeGreaterThan(30);
    for (let i = 1; i < tempi.length; i++) expect(tempi[i]).toBeLessThan(tempi[i - 1]!);
    expect(tempi[tempi.length - 1]).toBeLessThanOrEqual(8);
  });

  it('die Schale rutscht über eine Klippe und bleibt nicht daran hängen', () => {
    const klippe = spalte + 100;
    const w = welt([200]);
    for (let x = klippe; x < B; x++)
      for (let y = BODEN - 200; y < BODEN; y++) w.terrain.mask[y * B + x] = DIRT;
    feuer(w, 'Bananenschale');
    expect(lauf(w)).toBe(2);
    const schale = w.trails
      .get(0)!
      .map((t) => ende(t))
      .sort((p, q) => q.x - p.x)[0]!;
    expect(schale.x).toBeGreaterThan(klippe);
    expect(schale.y).toBe(BODEN - 200);
  });

  it('Treffer am Panzer: Frucht und Schale zusammen 45 + 15', () => {
    const r = fallAufPanzer('Bananenschale');
    expect(r.schaden).toBe(45 + 15);
    expect(r.boden).toBe(r.vorher);
  });

  it('eine rutschende Schale trifft einen Panzer auf ihrem Weg (15 Schaden)', () => {
    const w = welt([200, spalte + 120]);
    feuer(w, 'Bananenschale');
    expect(lauf(w)).toBe(2);
    expect(w.tanks[1]!.maxHp - w.tanks[1]!.hp).toBe(15);
  });

  it('Bananensplit: zwei Früchte (25) und zwei Schalen (10), höchstens 70', () => {
    const w = welt([200]);
    feuer(w, 'Bananensplit');
    let n = 0;
    expect(
      lauf(w, () => {
        n = Math.max(n, w.projectiles.length);
      }),
    ).toBe(4);
    expect(n).toBe(4);
    expect(fallAufPanzer('Bananensplit').schaden).toBe(2 * 25 + 2 * 10);
  });

  it('Bananenstaude: fünf Früchte à 15 und fünf Schalen à 5', () => {
    const w = welt([200]);
    feuer(w, 'Bananenstaude');
    let n = 0;
    expect(
      lauf(w, () => {
        n = Math.max(n, w.projectiles.length);
      }),
    ).toBe(10);
    expect(n).toBe(10);
    expect(w.projectiles.length).toBe(0);
    expect(fallAufPanzer('Bananenstaude').schaden).toBe(5 * 15 + 5 * 5);
  });
});

describe('Glühwürmchen-Familie: Funkenregen am Einschlag', () => {
  /** Schaden an einem Panzer unter dem Einschlag, je Rng-Seed. */
  function schaeden(name: string, seeds: number[]): number[] {
    const col = ziel(name);
    return seeds.map((s) => {
      const w = welt([200, col], 0, s);
      feuer(w, name);
      lauf(w);
      return w.tanks[1]!.maxHp - w.tanks[1]!.hp;
    });
  }

  it.each([
    ['Glühwürmchen', 15, 5, 4],
    ['Wunderkerze', 17, 7, 7],
    ['Knisterknall', 19, 9, 9],
  ])(
    '%s: %i Funken à %i Schaden, Radius %i, Gelände bleibt heil',
    (name, anzahl, schaden, radius) => {
      const waffe = waffeNamens(name);
      expect([waffe.radius, waffe.damage, waffe.terrain]).toEqual([radius, schaden, 'none']);
      const w = welt([200]);
      const version = w.terrain.version;
      feuer(w, name);
      let wolke = false;
      const explosionen = lauf(w, () => {
        if (w.effekte.some((e) => e.art === 'funken')) wolke = true;
      });
      expect(wolke).toBe(true);
      // keine Explosion des Geschosses, nur die Funken
      expect(explosionen).toBe(anzahl);
      expect(w.terrain.version).toBe(version);
      // die Trefferzahl ist zufällig: ganze Vielfache des Funkenschadens, von Seed zu Seed anders
      const s = schaeden(name, [1, 2, 3, 4, 5, 6, 7, 8]);
      for (const x of s) {
        expect(x % schaden).toBe(0);
        expect(x).toBeLessThanOrEqual(anzahl * schaden);
      }
      expect(Math.max(...s)).toBeGreaterThan(0);
      expect(new Set(s).size).toBeGreaterThan(1);
    },
  );

  it('gleicher Seed, gleiches Ergebnis', () => {
    expect(schaeden('Wunderkerze', [3, 3])).toEqual(schaeden('Wunderkerze', [3, 3]));
    const [a, b] = schaeden('Wunderkerze', [3, 3]);
    expect(a).toBe(b);
  });

  it('Wunderkerze trifft auch mehrere Panzer', () => {
    const col = ziel('Wunderkerze');
    let beide = false;
    for (let seed = 1; seed <= 12 && !beide; seed++) {
      const w = welt([200, col - 25, col + 25], 0, seed);
      feuer(w, 'Wunderkerze');
      lauf(w);
      beide = w.tanks[1]!.hp < w.tanks[1]!.maxHp && w.tanks[2]!.hp < w.tanks[2]!.maxHp;
    }
    expect(beide).toBe(true);
  });
});

describe('Hüpfburg-Familie: explodiert bei jedem Aufprall', () => {
  it.each([
    ['Hüpfburg', 1, 9, 40],
    ['Doppelhüpfburg', 2, 7, 37],
    ['Hüpfburg-Festival', 3, 6, 33],
  ])(
    '%s: %i Burgen mit je %i Sprüngen (Radius %i), jeder Aufprall explodiert',
    (name, burgen, spruenge, radius) => {
      const waffe = waffeNamens(name);
      expect([waffe.count, waffe.radius, waffe.damage]).toEqual([burgen, radius, 10]);
      const w = welt([200]);
      feuer(w, name);
      expect(w.projectiles.length).toBe(burgen);
      // jede Burg: eine Spur je Sprung
      expect(lauf(w)).toBe(burgen * spruenge);
      expect(w.trails.get(0)!.length).toBe(burgen * spruenge);
      // Höchstschaden 90, 140, 180
      expect(burgen * spruenge * waffe.damage).toBe([90, 140, 180][burgen - 1]);
    },
  );

  it('die Sprünge liegen nacheinander auf der Bahn und werden kürzer, es bleibt Zeit zum Hüpfen', () => {
    const w = welt([200]);
    feuer(w, 'Hüpfburg');
    lauf(w);
    const xs = w.trails.get(0)!.map((s) => ende(s).x);
    expect(xs.length).toBe(9);
    // jeder Sprung landet an einer anderen Stelle (ohne Randwand-Abpraller kein Hängen im Loch)
    expect(new Set(xs).size).toBeGreaterThan(5);
    expect(w.tick).toBeLessThan(1200);
  });

  it('hüpft auch auf einem Panzer weiter: senkrecht getroffen, zählen alle 9 Sprünge', () => {
    const r = fallAufPanzer('Hüpfburg');
    expect(r.schaden).toBe(90);
    expect(r.w.projectiles.length).toBe(0);
  });
});

describe('alle Waffen aus Paket 2 kommen zur Ruhe', () => {
  it.each([
    'Ananas',
    'Ananas-Trio',
    'Obstsalat',
    'Bruchpilot',
    'Doppelbruch',
    'Scherbenhaufen',
    'Kettenreaktion',
    'Stachelbeere',
    'Kullerkeks',
    'Dampfwalze',
    'Schneeball',
    'Rückwärtsrolle',
    'Schwere Rückwärtsrolle',
    'Rückwärts-Schneeball',
    'Bananenschale',
    'Bananensplit',
    'Bananenstaude',
    'Glühwürmchen',
    'Wunderkerze',
    'Knisterknall',
    'Hüpfburg',
    'Doppelhüpfburg',
    'Hüpfburg-Festival',
  ])('%s auch in Wind, steil und flach geschossen', (name) => {
    for (const [winkel, kraft, wind] of [
      [800, 40, 20],
      [100, 70, -20],
      [1500, 50, 0],
      [3500, 30, 0],
    ] as const) {
      const w = welt([200, 1300], wind);
      w.step([
        {
          tankId: 0,
          move: 0,
          angle: winkel,
          power: kraft,
          weaponId: waffeNamens(name).id,
          confirm: true,
        },
      ]);
      bisRuhe(w);
    }
  });
});

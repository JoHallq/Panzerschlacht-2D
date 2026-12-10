import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testBaustein } from '../src/sim/bausteine';
import { loadMatch, saveMatch } from '../src/sim/save';
import { Rng } from '../src/sim/rng';
import { createTank } from '../src/sim/tank';
import { DIRT, ROCK, ROCK_H, Terrain } from '../src/sim/terrain';
import { Match } from '../src/sim/turn';
import { waffeNamens, type BausteinRef, type WeaponDef } from '../src/sim/weapons';
import { World } from '../src/sim/world';

/**
 * Die Haken der Verhaltensbausteine mit einem Test-Baustein: Beim Aufschlag entstehen zwei
 * Teile und ein Effekt, der dreimal an derselben Stelle explodiert (wie später der Maulwurf).
 */
const B = 1600;
const H = 900;
const BODEN = 700;

function welt(): World {
  const t = new Terrain(B, H);
  for (let x = 0; x < B; x++) {
    for (let y = BODEN; y < H; y++) t.mask[y * B + x] = y >= H - ROCK_H ? ROCK : DIRT;
  }
  return new World(1, t, [createTank(0, 0, 200, t), createTank(1, 1, 1400, t)], new Rng(5));
}

const KNALLERBSE = waffeNamens('Knallerbse') as WeaponDef;
const austragen: (() => void)[] = [];

beforeAll(() => {
  austragen.push(
    testBaustein({
      art: 'test.teilen',
      abschuss(p, ref) {
        p.st['test.stufe'] = Number(ref.stufe);
      },
      aufschlag(p, _ref, welt, x, y) {
        if (p.st['test.stufe'] === 0) return;
        for (const vx of [-4096, 4096]) {
          welt.spawn({
            ...p,
            x: x * 4096,
            y: (y - 3) * 4096,
            vx,
            vy: -3 * 4096,
            st: { 'test.stufe': 0 },
            trail: [x, y - 3],
          });
        }
        welt.addEffekt({
          art: 'test.teilen',
          owner: p.owner,
          weapon: p.weapon,
          x,
          y,
          st: { n: 3 },
        });
        return false;
      },
      effekt(e, welt) {
        if (e.age % 10 !== 9) return true;
        welt.explodeAt({ radius: 10, damage: 1, terrain: 'destroy' }, e.x, e.y, {
          shooter: e.owner,
        });
        e.st['n']!--;
        return e.st['n']! > 0;
      },
    }),
  );
  KNALLERBSE.bausteine = [{ art: 'test.teilen', stufe: 1 } as BausteinRef];
});

afterAll(() => {
  delete KNALLERBSE.bausteine;
  for (const f of austragen) f();
});

function schiessen(w: World): void {
  w.step([{ tankId: 0, move: 0, angle: 600, power: 55, weaponId: KNALLERBSE.id, confirm: true }]);
}

describe('Verhaltensbausteine', () => {
  it('abschuss setzt Zustand, aufschlag erzeugt Teile und einen Effekt statt der Explosion', () => {
    const w = welt();
    schiessen(w);
    expect(w.projectiles.map((p) => p.st['test.stufe'])).toEqual([1]);
    const gesehen = new Set(w.explosions);
    let mitEffekt = false;
    for (let i = 0; i < 5000 && !w.isQuiet(); i++) {
      w.step();
      for (const e of w.explosions) gesehen.add(e);
      if (w.effekte.length > 0) mitEffekt = true;
    }
    expect(w.isQuiet()).toBe(true);
    expect(mitEffekt).toBe(true);
    // keine Explosion des ersten Geschosses, zwei Teile, drei Explosionen des Effekts
    expect(gesehen.size).toBe(5);
    // die Teile hängen an der Schussspur des Panzers
    expect(w.trails.get(0)!.length).toBe(3);
  });

  it('Speichern und Laden mitten im Effekt ändert nichts am Ablauf', () => {
    const a = new Match(welt());
    const b = new Match(welt());
    schiessen(a.world);
    schiessen(b.world);
    let bm = b;
    let geladen = false;
    for (let i = 0; i < 3000 && !a.world.isQuiet(); i++) {
      a.world.step();
      bm.world.step();
      if (!geladen && bm.world.effekte.length > 0) {
        bm = loadMatch(JSON.parse(JSON.stringify(saveMatch(bm))));
        expect(bm.world.hash()).toBe(a.world.hash());
        geladen = true;
      }
    }
    expect(geladen).toBe(true);
    expect(bm.world.hash()).toBe(a.world.hash());
  });

  it('boost vervielfacht den Schaden', () => {
    const w = welt();
    delete KNALLERBSE.bausteine;
    try {
      w.step([{ tankId: 0, move: 0, angle: 0, power: 30, weaponId: KNALLERBSE.id }]);
      w.tanks[1]!.armor = 0;
      const vorher = w.tanks[1]!.hp;
      // Geschoss direkt neben dem Gegner fallen lassen
      schiessen(w);
      const p = w.projectiles[0]!;
      p.x = 1400 * 4096;
      p.y = (BODEN - 40) * 4096;
      p.vx = 0;
      p.vy = 0;
      p.leftOwner = true;
      p.boost = 2;
      for (let i = 0; i < 2000 && !w.isQuiet(); i++) w.step();
      expect(vorher - w.tanks[1]!.hp).toBe(2 * KNALLERBSE.damage);
    } finally {
      KNALLERBSE.bausteine = [{ art: 'test.teilen', stufe: 1 } as BausteinRef];
    }
  });
});

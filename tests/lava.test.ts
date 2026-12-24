import { describe, expect, it } from 'vitest';
import { Statistik } from '../src/app/statistik';
import { BotPlayer } from '../src/bot/bot';
import { fluchtSpalte } from '../src/bot/flucht';
import { LAVA_SCHADEN, LAVA_SCHRITT, inLava, lavaHoehe } from '../src/sim/lava';
import { Rng } from '../src/sim/rng';
import { loadMatch, saveMatch } from '../src/sim/save';
import { createTank, tankCol } from '../src/sim/tank';
import { DIRT, Terrain } from '../src/sim/terrain';
import { Match } from '../src/sim/turn';
import type { MatchOptions } from '../src/sim/matchTypen';
import { World, type Input } from '../src/sim/world';

const PAAR = [
  { team: 0, col: 130 },
  { team: 1, col: 1470 },
];

function eingaben(m: Match, bots: BotPlayer[]): Input[] {
  return bots.map((b) => b.input(m)).filter((x): x is Input => x !== null);
}

/** Lässt alle nur die Zugzeit verstreichen, bis die Runde beginnt. */
function bisRunde(m: Match, runde: number): void {
  for (let i = 0; i < 200000 && m.round < runde && m.phase !== 'over'; i++) m.step();
  expect(m.round).toBe(runde);
}

/** Links eine Senke (Boden bei y = 800), ab x = 400 eine Rampe hinauf auf y = 700. */
function stufenland(): Terrain {
  const t = new Terrain(1600, 900);
  for (let x = 0; x < t.width; x++) {
    const top = x < 360 ? 800 : Math.max(700, 800 - Math.floor((x - 360) / 2));
    for (let y = top; y < t.height; y++) t.mask[y * t.width + x] = DIRT;
  }
  return t;
}

function matchAuf(terrain: Terrain, cols: number[], options: MatchOptions): Match {
  const tanks = cols.map((c, i) => createTank(i, i, c, terrain));
  return new Match(new World(1, terrain, tanks, new Rng(1)), options);
}

describe('Lava: Ablauf', () => {
  it('steigt ab der Runde um eine feste Höhe', () => {
    expect([2, 3, 4, 7].map((r) => lavaHoehe(3, r))).toEqual([0, 1, 2, 5].map((n) => n * 40));
    expect(lavaHoehe(0, 20)).toBe(0);
    const m = Match.create(5, PAAR, { lavaAb: 3 });
    bisRunde(m, 2);
    expect(m.world.lava.hoehe).toBe(0);
    bisRunde(m, 3);
    expect(m.world.lava.hoehe).toBe(LAVA_SCHRITT);
    bisRunde(m, 5);
    expect(m.world.lava.hoehe).toBe(3 * LAVA_SCHRITT);
  });

  it('brennt einmal am Ende der Runde, niemand bekommt etwas dafür', () => {
    const m = matchAuf(stufenland(), [200, 1000], { lavaAb: 3 });
    const statistik = new Statistik(m);
    const [unten, oben] = m.world.tanks;
    bisRunde(m, 4); // Spiegel bei y = 820: noch alle trocken
    const hp = unten!.hp;
    expect(inLava(m.world, unten!)).toBe(false);
    bisRunde(m, 5); // Spiegel bei y = 780: nur die Senke (800) steht darin
    expect(inLava(m.world, unten!)).toBe(true);
    expect(unten!.hp).toBe(hp); // erst hat jeder noch seinen Zug
    bisRunde(m, 6);
    expect(unten!.hp).toBe(hp - LAVA_SCHADEN);
    expect(oben!.hp).toBe(hp);
    expect(statistik.von(unten!.id).eingesteckt).toBe(LAVA_SCHADEN);
    expect(statistik.von(oben!.id).ausgeteilt).toBe(0);
  });

  it('das Item Schild hält die Lava ab', () => {
    const m = matchAuf(stufenland(), [200, 1000], { lavaAb: 3 });
    m.world.lava.hoehe = 120;
    const t = m.world.tanks[0]!;
    t.schild = true;
    m.world.hurt(t, LAVA_SCHADEN, { lava: true });
    expect(t.hp).toBe(t.maxHp);
  });

  it('man kann durch die Lava fahren', () => {
    const m = matchAuf(stufenland(), [200, 1000], { turnMode: 'einzeln' });
    m.world.lava.hoehe = 200;
    const t = m.world.tank(m.current)!;
    const vorher = tankCol(t);
    for (let i = 0; i < 60; i++) {
      m.step([{ tankId: t.id, move: 1, angle: t.angle, power: t.power }]);
    }
    expect(tankCol(t)).toBeGreaterThan(vorher + 20);
  });

  it('Punkte-Modus und Training haben keine Lava', () => {
    for (const modus of ['punkte', 'training'] as const) {
      expect(Match.create(5, PAAR, { lavaAb: 3, modus }).world.lava.ab).toBe(0);
    }
  });

  it.each(['einzeln', 'gleichzeitig'] as const)(
    'ein Match, in dem niemand etwas tut, endet (%s)',
    (turnMode) => {
      const m = Match.create(5, PAAR, { lavaAb: 3, turnMode, turnSeconds: 20 });
      for (let i = 0; i < 600000 && m.phase !== 'over'; i++) m.step();
      expect(m.phase).toBe('over');
    },
  );

  it('Juggernaut mit Lava endet am Rundenlimit', () => {
    const drei = [...PAAR, { team: 2, col: 800 }];
    const m = Match.create(5, drei, { lavaAb: 3, modus: 'juggernaut', turnSeconds: 20 });
    for (let i = 0; i < 600000 && m.phase !== 'over'; i++) m.step();
    expect(m.phase).toBe('over');
  });

  it('Speichern und Laden mitten im Match rechnet gleich weiter', () => {
    const m = Match.create(12, PAAR, { lavaAb: 3, windMax: 10 });
    const bots = [new BotPlayer(0, 'mittel'), new BotPlayer(1, 'mittel')];
    for (let i = 0; i < 100000 && m.round < 4; i++) m.step(eingaben(m, bots));
    const m2 = loadMatch(JSON.parse(JSON.stringify(saveMatch(m))));
    expect(m2.world.lava).toEqual(m.world.lava);
    expect(m2.hash()).toBe(m.hash());
    for (let i = 0; i < 3000 && m.phase !== 'over'; i++) {
      const e = eingaben(m, bots);
      m.step(e);
      m2.step(e);
    }
    expect(m2.hash()).toBe(m.hash());
  }, 60000);
});

describe('Lava: Bots', () => {
  it('die Flucht findet den nächsten trockenen Platz, sonst den höchsten', () => {
    const m = matchAuf(stufenland(), [330, 1000], {});
    const t = m.world.tanks[0]!;
    expect(fluchtSpalte(m.world, t, 0)).toBeNull();
    const ziel = fluchtSpalte(m.world, t, 120)!;
    expect(ziel).toBeGreaterThanOrEqual(398);
    expect(ziel).toBeLessThan(420);
    // zu weit für den Treibstoff: so hoch wie möglich
    expect(fluchtSpalte(m.world, t, 180)!).toBeGreaterThan(450);
    // ganz oben ist nichts besser
    expect(fluchtSpalte(m.world, m.world.tanks[1]!, 400)).toBeNull();
  });

  it.each(['leicht', 'schwer'] as const)(
    'ein Bot (%s) verlässt die Lava',
    (stufe) => {
      const m = matchAuf(stufenland(), [330, 1000], { turnMode: 'gleichzeitig' });
      m.world.lava.ab = 3;
      m.world.lava.hoehe = 120;
      const t = m.world.tanks[0]!;
      const bot = new BotPlayer(0, stufe);
      for (let i = 0; i < 1800 && m.phase === 'plan' && !m.isLocked(0); i++) {
        m.step(eingaben(m, [bot]));
      }
      expect(inLava(m.world, t)).toBe(false);
    },
    60000,
  );

  it('ein Bot-Match mit Lava endet', () => {
    const m = Match.create(31, PAAR, { lavaAb: 3, windMax: 10 });
    const bots = [new BotPlayer(0, 'leicht'), new BotPlayer(1, 'leicht')];
    for (let i = 0; i < 400000 && m.phase !== 'over'; i++) m.step(eingaben(m, bots));
    expect(m.phase).toBe('over');
  }, 120000);
});

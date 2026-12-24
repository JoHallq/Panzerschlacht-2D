import { describe, expect, it } from 'vitest';
import { BotPlayer, VERHALTEN, itemWahl, planShot, type BotLevel } from '../src/bot/bot';
import { PERSOENLICHKEITEN, persoenlichkeitVon } from '../src/bot/persoenlichkeit';
import { bisZumEnde, planSchritte } from '../src/bot/plan';
import { probefahrt } from '../src/bot/platz';
import { toFp } from '../src/sim/fixed';
import { ITEM_ARTEN } from '../src/sim/items';
import type { Kiste } from '../src/sim/kisten';
import { neueObjekte } from '../src/sim/objekte';
import { Rng } from '../src/sim/rng';
import { createTank, tankCol } from '../src/sim/tank';
import { DIRT, ROCK, ROCK_H, Terrain } from '../src/sim/terrain';
import { Match } from '../src/sim/turn';
import { gibWaffe } from '../src/sim/vorrat';
import { waffeNamens } from '../src/sim/weapons';
import { World } from '../src/sim/world';

const B = 1600;
const H = 900;
const BODEN = 700;

function eben(): Terrain {
  const t = new Terrain(B, H);
  for (let x = 0; x < B; x++) {
    for (let y = BODEN; y < H; y++) t.mask[y * B + x] = y >= H - ROCK_H ? ROCK : DIRT;
  }
  return t;
}

function match(cols: number[], seed = 1): Match {
  const terrain = eben();
  const tanks = cols.map((c, i) => createTank(i, i, c, terrain));
  const w = new World(seed, terrain, tanks, new Rng(7));
  w.objekte = neueObjekte({ kisten: true });
  const m = new Match(w, { turnSeconds: 40 });
  w.wind = 0;
  return m;
}

/** Spielt Ticks, bis Panzer 0 geschossen hat (oder max Ticks); gibt die Eingaben von Bot 0 zurück. */
function zug(m: Match, bot: BotPlayer, max = 2400): { schuss: boolean; zuege: number[] } {
  const zuege: number[] = [];
  const schuesse = m.world.shotsFired;
  for (let i = 0; i < max && m.world.shotsFired === schuesse; i++) {
    const inp = bot.input(m);
    if (inp) zuege.push(inp.move);
    m.step(inp ? [inp] : []);
  }
  return { schuss: m.world.shotsFired > schuesse, zuege };
}

function bereit(m: Match): void {
  // Panzer 0 ist dran
  while (m.current !== 0) {
    m.step([]);
  }
}

describe('Bots: Persönlichkeit', () => {
  it('fest aus Seed und id, alle drei kommen vor', () => {
    expect(persoenlichkeitVon(5, 2)).toBe(persoenlichkeitVon(5, 2));
    const alle = new Set<string>();
    for (let s = 0; s < 30; s++) for (let id = 0; id < 4; id++) alle.add(persoenlichkeitVon(s, id));
    expect(alle).toEqual(new Set(PERSOENLICHKEITEN));
  });
});

describe('Bots: Planung über mehrere Ticks', () => {
  it('der Generator liefert denselben Plan wie planShot', () => {
    const m = match([300, 1200]);
    const a = planShot(m.world, 0);
    const b = bisZumEnde(planSchritte(m.world, 0));
    expect(b).toEqual(a);
  });

  it('kein Tick rechnet lange: der Bot verteilt die Suche', () => {
    const m = match([300, 1200]);
    bereit(m);
    const bot = new BotPlayer(0, 'unmoeglich');
    let laengster = 0;
    const schuesse = m.world.shotsFired;
    for (let i = 0; i < 2400 && m.world.shotsFired === schuesse; i++) {
      const t0 = performance.now();
      const inp = bot.input(m);
      laengster = Math.max(laengster, performance.now() - t0);
      m.step(inp ? [inp] : []);
    }
    expect(m.world.shotsFired).toBeGreaterThan(schuesse);
    // die ganze Suche dauert mehrere hundert Millisekunden, ein Tick nur einen Bruchteil
    expect(laengster).toBeLessThan(120);
  });
});

describe('Bots: Fahren und Kisten', () => {
  it('Leicht fährt nie', () => {
    const m = match([300, 1200]);
    bereit(m);
    const { schuss, zuege } = zug(m, new BotPlayer(0, 'leicht'));
    expect(schuss).toBe(true);
    expect(zuege.every((z) => z === 0)).toBe(true);
    expect(VERHALTEN.leicht.versatz).toHaveLength(0);
  });

  it('Schwer fährt zu einer liegenden Kiste in Reichweite und holt sie', () => {
    const m = match([300, 1500]);
    bereit(m);
    const k: Kiste = {
      id: 99,
      art: 'boden',
      x: toFp(400),
      y: toFp(BODEN),
      vy: 0,
      inhalt: [{ art: 'item', id: 3 }],
    };
    m.world.objekte.kisten.push(k);
    const vorher = m.world.tank(0)!.items[3]!;
    const { schuss, zuege } = zug(m, new BotPlayer(0, 'schwer'));
    expect(schuss).toBe(true);
    expect(zuege.some((z) => z === 1)).toBe(true);
    expect(m.world.objekte.kisten).toHaveLength(0);
    expect(m.world.tank(0)!.items[3]).toBe(vorher + 1);
  });

  it('die Probefahrt verändert den echten Panzer nicht', () => {
    const m = match([300, 1200]);
    const t = m.world.tank(0)!;
    const { t: kopie } = probefahrt(m.world, t, 360);
    expect(tankCol(kopie)).toBe(360);
    expect(tankCol(t)).toBe(300);
  });
});

describe('Bots: Items', () => {
  const reparatur = ITEM_ARTEN.indexOf('reparatur');
  const schild = ITEM_ARTEN.indexOf('schild');

  it('Reparatur ab Mittel bei höchstens halben Leben, Schild ab Schwer bei wenig Leben', () => {
    const t = createTank(0, 0, 300, eben());
    t.items = [1, 1, 1, 1];
    t.hp = 150;
    for (const l of ['leicht', 'mittel', 'schwer'] as BotLevel[]) expect(itemWahl(t, l)).toBe(-1);
    t.hp = 100;
    expect(itemWahl(t, 'leicht')).toBe(-1);
    expect(itemWahl(t, 'mittel')).toBe(reparatur);
    t.items[reparatur] = 0;
    t.hp = 50;
    expect(itemWahl(t, 'mittel')).toBe(-1);
    expect(itemWahl(t, 'schwer')).toBe(schild);
    t.schild = true;
    expect(itemWahl(t, 'schwer')).toBe(-1);
  });

  it('der Bot setzt die Reparatur im Zug ein und schießt trotzdem', () => {
    const m = match([300, 1200]);
    bereit(m);
    const t = m.world.tank(0)!;
    t.items = [0, 0, 1, 0];
    t.hp = 60;
    const { schuss } = zug(m, new BotPlayer(0, 'schwer'));
    expect(schuss).toBe(true);
    expect(t.items[reparatur]).toBe(0);
    expect(t.hp).toBeGreaterThan(60);
  });
});

describe('Bots: Baumeister', () => {
  it('trifft er niemanden, baut er Deckung vor sich', () => {
    const m = match([300, 1200]);
    const w = m.world;
    // Gegner in einem Felsbunker: kein Schuss kommt durch
    const gegner = tankCol(w.tank(1)!);
    for (let x = gegner - 180; x <= gegner + 180; x++) {
      for (let y = BODEN - 200; y < BODEN; y++) {
        const rand = x < gegner - 170 || x > gegner + 170 || y < BODEN - 190;
        if (rand) w.terrain.mask[y * B + x] = ROCK;
      }
    }
    const t = w.tank(0)!;
    t.unbegrenzt = false;
    t.waffen = [waffeNamens('Beule').id];
    const plan = planShot(w, 0, VERHALTEN.schwer.sicht, 'baumeister');
    expect(plan.weaponId).toBe(waffeNamens('Beule').id);
    // der Hügel endet vor ihm: er trifft sich nicht selbst
    w.step([{ tankId: 0, move: 0, ...plan, confirm: true }]);
    for (let i = 0; i < 3000 && !w.isQuiet(); i++) w.step();
    expect(t.hp).toBe(t.maxHp);
    gibWaffe(t, waffeNamens('Beule').id);
    const anders = planShot(w, 0, VERHALTEN.schwer.sicht, 'raufbold');
    expect(anders.score).toBeLessThanOrEqual(0);
  });
});

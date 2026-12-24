import { describe, expect, it } from 'vitest';
import { BotPlayer, planShot, withAimError, type BotLevel, type ShotPlan } from '../src/bot/bot';
import { Rng } from '../src/sim/rng';
import { tankCol, tankFoot } from '../src/sim/tank';
import { Match } from '../src/sim/turn';
import { gibWaffe, verteileStart } from '../src/sim/vorrat';
import { waffeNamens } from '../src/sim/weapons';
import { World } from '../src/sim/world';

const AUFBAU = [
  { team: 0, col: 130 },
  { team: 1, col: 1470 },
];

/** Welt, in der Panzer 0 nur die fünf einfachen Waffen der ersten Messungen (2.0) hat. */
function welt(seed: number): World {
  const w = World.create(seed, AUFBAU);
  const t = w.tanks[0]!;
  t.unbegrenzt = false;
  for (const n of ['Knallerbse', 'Dreierpack', 'Hüpfer', 'Beule', 'Erbsenpistole']) {
    gibWaffe(t, waffeNamens(n).id);
  }
  return w;
}

/** Feuert den Schuss in der Welt ab und wartet, bis alles ruht: Hat der Gegner Schaden genommen? */
function feuere(w: World, p: ShotPlan): boolean {
  const ziel = w.tanks[1]!;
  const vorher = ziel.hp;
  w.step([
    { tankId: 0, move: 0, angle: p.angle, power: p.power, weaponId: p.weaponId, confirm: true },
  ]);
  for (let i = 0; i < 5000 && !w.isQuiet(); i++) w.step();
  const treffer = ziel.hp < vorher;
  ziel.hp = ziel.maxHp;
  w.tanks[0]!.hp = w.tanks[0]!.maxHp;
  return treffer;
}

/** Plan mit Zielfehler der Stufe in einer frischen Welt abfeuern. */
function trifft(seed: number, level: BotLevel, plan: ShotPlan, rngSeed = seed * 7): boolean {
  const w = welt(seed);
  return feuere(w, withAimError(w, 0, plan, level, new Rng(rngSeed + level.length)));
}

// Die Suche rechnet viele Flugbahnen durch: großzügige Zeitgrenzen
describe('Bot', { timeout: 60000 }, () => {
  const SEEDS = Array.from({ length: 12 }, (_, i) => 1000 + i * 37);
  const plaene = new Map<number, ShotPlan>();
  const planFuer = (seed: number) => {
    if (!plaene.has(seed)) plaene.set(seed, planShot(welt(seed), 0));
    return plaene.get(seed)!;
  };
  /** Trefferquote über alle Seeds, je Seed mit mehreren Zufallszügen für den Zielfehler. */
  const quote = (level: BotLevel, zuege = 1): number => {
    let treffer = 0;
    for (const s of SEEDS)
      for (let z = 0; z < zuege; z++) if (trifft(s, level, planFuer(s), s * 7 + z * 101)) treffer++;
    return treffer / (SEEDS.length * zuege);
  };

  it('ohne Zielfehler trifft der geplante Schuss fast immer', () => {
    const treffer = SEEDS.filter((s) => trifft(s, 'unmoeglich', planFuer(s))).length;
    expect(treffer).toBeGreaterThanOrEqual(SEEDS.length - 1);
  });

  // Messung 2.0 (30 Maps erster Schuss plus Grube in drei Abständen, ohne Wind):
  // Leicht 7 %, Mittel 29 %, Schwer 70 %, Unmöglich 100 %. Siehe docs/umgesetzt.md.
  // Mit Kreisen als Geschossen über 48 Maps: Mittel 28 %, Schwer 68 %; diese 12 liegen darunter.
  it('Abstufung: Leicht trifft höchstens etwa jeden zehnten Schuss, Schwer meistens', () => {
    const leicht = quote('leicht', 8);
    const mittel = quote('mittel', 4);
    const schwer = quote('schwer', 4);
    expect(leicht).toBeLessThanOrEqual(0.15);
    expect(mittel).toBeGreaterThan(leicht);
    expect(mittel).toBeLessThanOrEqual(0.45);
    expect(schwer).toBeGreaterThan(mittel);
    expect(schwer).toBeGreaterThanOrEqual(0.5);
  });

  it('Leicht trifft auch einen Panzer in einer Grube nicht Zug für Zug', () => {
    let treffer = 0;
    let schuesse = 0;
    for (const seed of [5000, 5053, 5106]) {
      const w = World.create(seed, [AUFBAU[0]!, { team: 1, col: 900 }]);
      w.wind = 0;
      const ziel = w.tanks[1]!;
      w.terrain.carve(tankCol(ziel), tankFoot(ziel), 18);
      for (let i = 0; i < 3000 && !w.isQuiet(); i++) w.step();
      for (let zug = 0; zug < 5; zug++) {
        const rng = new Rng((w.hash() ^ 0x9e3779b9) >>> 0);
        schuesse++;
        if (feuere(w, withAimError(w, 0, planShot(w, 0), 'leicht', rng))) treffer++;
      }
    }
    expect(treffer).toBeLessThanOrEqual(Math.ceil(schuesse * 0.2));
  });

  it('plant schnell genug für einen Zug', () => {
    // mit 12 gezogenen Waffen, davon höchstens 8 bewertet (2.8); der Beste von drei Läufen und
    // eine großzügige Grenze, damit die Last der anderen Testdateien nicht stört
    const w = World.create(4242, AUFBAU);
    verteileStart(w.tanks, w.rng, 'eigen', false, () => 1);
    let beste = Infinity;
    for (let i = 0; i < 3; i++) {
      const start = performance.now();
      planShot(w, 0);
      beste = Math.min(beste, performance.now() - start);
    }
    expect(beste).toBeLessThan(800);
  });

  it('Bot gegen Bot: das Match läuft bis zum Ende und ist reproduzierbar', () => {
    const lauf = (level: BotLevel): { hash: number; phase: string; runden: number } => {
      const m = Match.create(31337, AUFBAU, { windMax: 10 });
      const bots = [new BotPlayer(0, level), new BotPlayer(1, level)];
      for (let i = 0; i < 400000 && m.phase !== 'over'; i++) {
        const inputs = bots.map((b) => b.input(m)).filter((x) => x !== null);
        m.step(inputs);
      }
      return { hash: m.hash(), phase: m.phase, runden: m.round };
    };
    const a = lauf('schwer');
    expect(a.phase).toBe('over');
    expect(lauf('schwer')).toEqual(a);
  });
});

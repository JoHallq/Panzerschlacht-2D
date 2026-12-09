import { describe, expect, it } from 'vitest';
import { BotPlayer, planShot, withAimError, type BotLevel } from '../src/bot/bot';
import { Rng } from '../src/sim/rng';
import { Match } from '../src/sim/turn';
import { World } from '../src/sim/world';

const AUFBAU = [
  { team: 0, col: 130 },
  { team: 1, col: 1470 },
];

/** Feuert den geplanten Schuss in der echten Welt ab: Hat der Gegner Schaden genommen? */
function trifft(
  seed: number,
  level: BotLevel,
  plan = planShot(World.create(seed, AUFBAU), 0),
): boolean {
  const w = World.create(seed, AUFBAU);
  const p = withAimError(plan, level, new Rng(seed * 7 + level.length));
  w.step([
    { tankId: 0, move: 0, angle: p.angle, power: p.power, weaponId: p.weaponId, confirm: true },
  ]);
  for (let i = 0; i < 5000 && !w.isQuiet(); i++) w.step();
  return w.tanks[1]!.hp < w.tanks[1]!.maxHp;
}

// Die Suche rechnet viele Flugbahnen durch: großzügige Zeitgrenzen
describe('Bot', { timeout: 60000 }, () => {
  const SEEDS = Array.from({ length: 12 }, (_, i) => 1000 + i * 37);
  const plaene = new Map<number, ReturnType<typeof planShot>>();
  const planFuer = (seed: number) => {
    if (!plaene.has(seed)) plaene.set(seed, planShot(World.create(seed, AUFBAU), 0));
    return plaene.get(seed)!;
  };

  it('ohne Zielfehler trifft der geplante Schuss fast immer', () => {
    const treffer = SEEDS.filter((s) => trifft(s, 'unmoeglich', planFuer(s))).length;
    expect(treffer).toBeGreaterThanOrEqual(SEEDS.length - 1);
  });

  it('auf „Schwer“ trifft er meistens, auf „Leicht“ oft daneben', () => {
    const quote = (level: BotLevel): number =>
      SEEDS.filter((s) => trifft(s, level, planFuer(s))).length / SEEDS.length;
    const schwer = quote('schwer');
    const leicht = quote('leicht');
    expect(schwer).toBeGreaterThanOrEqual(0.7);
    expect(leicht).toBeLessThanOrEqual(0.5);
    expect(leicht).toBeLessThan(schwer);
  });

  it('plant schnell genug für einen Zug', () => {
    const w = World.create(4242, AUFBAU);
    const start = performance.now();
    planShot(w, 0);
    expect(performance.now() - start).toBeLessThan(400);
  });

  it('Bot gegen Bot: das Match läuft bis zum Ende und ist reproduzierbar', () => {
    const lauf = (): { hash: number; phase: string; runden: number } => {
      const m = Match.create(31337, AUFBAU, { windMax: 10 });
      const bots = [new BotPlayer(0, 'schwer'), new BotPlayer(1, 'schwer')];
      for (let i = 0; i < 200000 && m.phase !== 'over'; i++) {
        const inputs = bots.map((b) => b.input(m)).filter((x) => x !== null);
        m.step(inputs);
      }
      return { hash: m.hash(), phase: m.phase, runden: m.round };
    };
    const a = lauf();
    expect(a.phase).toBe('over');
    expect(lauf()).toEqual(a);
  });
});

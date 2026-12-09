import { describe, expect, it } from 'vitest';
import { Statistik } from '../src/app/statistik';
import { BotPlayer, type BotLevel } from '../src/bot/bot';
import { Match } from '../src/sim/turn';

const AUFBAU = [
  { team: 0, col: 130 },
  { team: 1, col: 1470 },
];

function spiele(seed: number, a: BotLevel, b: BotLevel): { m: Match; s: Statistik } {
  const m = Match.create(seed, AUFBAU, { windMax: 0 });
  const s = new Statistik(m);
  const bots = [new BotPlayer(0, a), new BotPlayer(1, b)];
  for (let i = 0; i < 200000 && m.phase !== 'over'; i++) {
    m.step(bots.map((bot) => bot.input(m)).filter((x) => x !== null));
    s.beobachte(m);
  }
  return { m, s };
}

describe('Statistik', { timeout: 60000 }, () => {
  it('passt über ein ganzes Match zur Simulation', () => {
    const { m, s } = spiele(4711, 'schwer', 'leicht');
    expect(m.phase).toBe('over');
    const [blau, rot] = [s.von(0), s.von(1)];
    // jeder abgefeuerte Schuss ist genau einmal gezählt
    expect(blau.schuesse + rot.schuesse).toBe(m.world.shotsFired);
    // eingesteckt = verlorene Leben plus Rüstung (Rüstung startet bei 0)
    for (const t of m.world.tanks) {
      expect(s.von(t.id).eingesteckt).toBe(t.maxHp - t.hp - t.armor);
    }
    expect(blau.treffer).toBeLessThanOrEqual(blau.schuesse);
    expect(rot.treffer).toBeLessThanOrEqual(rot.schuesse);
    // Schaden geht nur an den Gegner oder an einen selbst: ausgeteilt ≤ eingesteckt des Gegners
    expect(blau.ausgeteilt).toBeLessThanOrEqual(rot.eingesteckt);
    expect(rot.ausgeteilt).toBeLessThanOrEqual(blau.eingesteckt);
    // der Sieger hat ausgeteilt
    expect(s.von(m.winner).ausgeteilt).toBeGreaterThan(0);
  });

  it('ein verfallener Zug zählt nicht als Schuss', () => {
    const m = Match.create(99, AUFBAU, { windMax: 0, turnSeconds: 20 });
    const s = new Statistik(m);
    const erster = m.current;
    // niemand schießt: der Zug verfällt, dann ist der Nächste dran
    for (let i = 0; i < 5000 && m.current === erster; i++) {
      m.step([]);
      s.beobachte(m);
    }
    expect(m.current).not.toBe(erster);
    expect(s.von(erster).schuesse).toBe(0);
    expect(s.von(erster).eingesteckt).toBe(0);
  });
});

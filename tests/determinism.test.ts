import { describe, expect, it } from 'vitest';
import { BotPlayer } from '../src/bot/bot';
import { SAVE_VERSION, decodeRuns, encodeRuns, loadMatch, saveMatch } from '../src/sim/save';
import { Match } from '../src/sim/turn';
import type { Input } from '../src/sim/world';

const AUFBAU = [
  { team: 0, col: 130 },
  { team: 1, col: 1470 },
];
const SEED = 31337;
const OPTIONEN = { windMax: 10 };

/** Speichern, als JSON-Text durchreichen und laden, wie ein echter Spielstand. */
function durchJson(m: Match): Match {
  return loadMatch(JSON.parse(JSON.stringify(saveMatch(m))));
}

/** Prüfsumme jede Sekunde vergleichen: sie rechnet über die ganze Maske und kostet etwa 2 ms. */
const VERGLEICH_ALLE = 60;

interface Aufnahme {
  eingaben: Input[][];
  /** Prüfsumme nach Tick t, für jedes t, das durch VERGLEICH_ALLE teilbar ist. */
  hashes: Map<number, number>;
  endHash: number;
  /** Ticks mit besonderem Zustand, an denen der Test speichert und lädt. */
  stellen: Record<string, number>;
}

/** Bot gegen Bot bis zum Ende; zeichnet Eingaben, Prüfsummen und Speicherstellen auf. */
function aufnehmen(): Aufnahme {
  const m = Match.create(SEED, AUFBAU, OPTIONEN);
  const bots = [new BotPlayer(0, 'schwer'), new BotPlayer(1, 'leicht')];
  const eingaben: Input[][] = [];
  const hashes = new Map<number, number>();
  const stellen: Record<string, number> = {};
  const merke = (name: string, bedingung: boolean, ab = 0): void => {
    if (bedingung && stellen[name] === undefined && eingaben.length >= ab) {
      stellen[name] = eingaben.length;
    }
  };
  for (let i = 0; i < 200000 && m.phase !== 'over'; i++) {
    const w = m.world;
    merke('Planen mitten im Zug', m.phase === 'plan' && w.shotsFired > 0, 50);
    merke('Geschoss im Flug', w.projectiles.length > 1 || w.projectiles.some((p) => p.age > 20));
    merke('Erde rutscht', !w.terrain.isSettled());
    merke(
      'Panzer fällt',
      w.tanks.some((t) => t.vy !== 0),
    );
    merke('Auflösen ruht', m.phase === 'resolve' && m.quietTicks > 5);
    merke('zweite Runde', m.round === 2);
    const inputs = bots.map((b) => b.input(m)).filter((x) => x !== null);
    const tick = eingaben.length;
    eingaben.push(inputs.map((x) => ({ ...x })));
    m.step(inputs);
    if (tick % VERGLEICH_ALLE === 0) hashes.set(tick, m.hash());
  }
  expect(m.phase).toBe('over');
  return { eingaben, hashes, endHash: m.hash(), stellen };
}

/** Spielt die Eingaben ab; vor den Ticks in speichernBei wird gespeichert und neu geladen. */
function abspielen(a: Aufnahme, speichernBei: ReadonlySet<number>): Match {
  let m = Match.create(SEED, AUFBAU, OPTIONEN);
  a.eingaben.forEach((inputs, tick) => {
    if (speichernBei.has(tick)) {
      const vorher = m.hash();
      const stand = saveMatch(m);
      m = durchJson(m);
      expect(m.hash()).toBe(vorher);
      // erneutes Speichern ergibt genau denselben Spielstand
      expect(saveMatch(m)).toEqual(stand);
    }
    m.step(inputs);
    if (tick % VERGLEICH_ALLE === 0) expect(m.hash(), `Tick ${tick}`).toBe(a.hashes.get(tick));
  });
  return m;
}

describe('Determinismus', { timeout: 120000 }, () => {
  const a = aufnehmen();

  it('findet alle Speicherstellen im Match', () => {
    // Fällt kein Panzer, liegt das am Match, nicht am Speichern: diese Stelle ist optional
    for (const name of [
      'Planen mitten im Zug',
      'Geschoss im Flug',
      'Erde rutscht',
      'Auflösen ruht',
      'zweite Runde',
    ]) {
      expect(a.stellen[name], name).toBeTypeOf('number');
    }
  });

  it('gleicher Seed und gleiche Eingaben: dieselbe Prüfsumme im ganzen Match', () => {
    const m = abspielen(a, new Set());
    expect(m.hash()).toBe(a.endHash);
    expect(m.phase).toBe('over');
  });

  it('Speichern und Laden mitten im Match ändert nichts am Ergebnis', () => {
    const m = abspielen(a, new Set(Object.values(a.stellen)));
    expect(m.hash()).toBe(a.endHash);
  });

  it('Speichern und Laden alle 500 Ticks ändert nichts am Ergebnis', () => {
    const ticks = new Set<number>();
    for (let t = 0; t < a.eingaben.length; t += 500) ticks.add(t);
    const m = abspielen(a, ticks);
    expect(m.hash()).toBe(a.endHash);
  });

  it('ein anderer Seed ergibt eine andere Prüfsumme', () => {
    const m1 = Match.create(SEED, AUFBAU, OPTIONEN);
    const m2 = Match.create(SEED + 1, AUFBAU, OPTIONEN);
    expect(m1.hash()).not.toBe(m2.hash());
  });
});

describe('Spielstand', () => {
  it('Lauflängenkodierung hin und zurück', () => {
    const data = new Uint8Array([0, 0, 0, 1, 1, 2, 0, 0, 2]);
    const runs = encodeRuns(data);
    expect(runs).toEqual([0, 3, 1, 2, 2, 1, 0, 2, 2, 1]);
    expect(decodeRuns(runs, data.length)).toEqual(data);
    expect(() => decodeRuns(runs, data.length + 1)).toThrow();
    expect(() => decodeRuns(runs, data.length - 1)).toThrow();
  });

  it('der Spielstand eines neuen Matches ist klein', () => {
    const text = JSON.stringify(saveMatch(Match.create(SEED, AUFBAU, OPTIONEN)));
    expect(text.length).toBeLessThan(60000);
  });

  it('lehnt Spielstände mit anderer Version ab', () => {
    const stand = saveMatch(Match.create(SEED, AUFBAU, OPTIONEN));
    expect(() => loadMatch({ ...stand, version: SAVE_VERSION + 1 })).toThrow();
  });

  it('geladene Welt teilt keine Daten mit dem Original', () => {
    const m = Match.create(SEED, AUFBAU, OPTIONEN);
    const kopie = durchJson(m);
    kopie.world.terrain.carve(800, 500, 40);
    kopie.world.tanks[0]!.hp = 1;
    kopie.step([{ tankId: kopie.current, move: 1, angle: 450, power: 50 }]);
    expect(m.world.terrain.mask).not.toEqual(kopie.world.terrain.mask);
    expect(m.world.tanks[0]!.hp).toBe(200);
    expect(m.world.tick).toBe(0);
  });
});

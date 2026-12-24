import { describe, expect, it } from 'vitest';
import { BotPlayer } from '../src/bot/bot';
import { aufstellung } from '../src/sim/setup';
import { mapAusCode } from '../src/sim/maps';
import type { SpielModus } from '../src/sim/modus';
import { SAVE_VERSION, decodeRuns, encodeRuns, loadMatch, saveMatch } from '../src/sim/save';
import { Match, type MatchOptions } from '../src/sim/turn';
import { ITEM_ARTEN } from '../src/sim/items';
import { tankCol } from '../src/sim/tank';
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

/** Spielarten (2.12) auf einer vorgefertigten Map (2.15): Bots, Aufnahme, Wiedergabe mit Speichern und Laden. */
describe('Determinismus: Punkte-Modus und Juggernaut', { timeout: 120000 }, () => {
  const map = mapAusCode('SCH-50-60-100-35-48213')!;
  const aufbau = aufstellung([0, 1, 2, 3], 'gemischt', map.seed);
  const optionen = (modus: SpielModus): MatchOptions => ({
    windMax: 10,
    modus,
    roundLimit: 2,
    map: map.params,
    turnSeconds: 20,
  });

  for (const modus of ['punkte', 'juggernaut'] as const) {
    it(`${modus}: gleiche Eingaben ergeben dieselbe Prüfsumme, auch mit Speichern und Laden`, () => {
      const m = Match.create(map.seed, aufbau, optionen(modus));
      const bots = aufbau.map((_, i) => new BotPlayer(i, 'mittel'));
      const eingaben: Input[][] = [];
      const hashes = new Map<number, number>();
      while (m.phase !== 'over' && eingaben.length < 300000) {
        const inputs = bots.map((b) => b.input(m)).filter((x) => x !== null);
        eingaben.push(inputs.map((x) => ({ ...x })));
        m.step(inputs);
        if (eingaben.length % 120 === 0) hashes.set(eingaben.length, m.hash());
      }
      expect(m.phase).toBe('over');
      expect(m.world.modus.punkte.some((p) => p > 0)).toBe(true);

      let n = Match.create(map.seed, aufbau, optionen(modus));
      eingaben.forEach((inputs, tick) => {
        if (tick % 900 === 450) {
          const vorher = n.hash();
          n = durchJson(n);
          expect(n.hash()).toBe(vorher);
        }
        n.step(inputs);
        if ((tick + 1) % 120 === 0) expect(n.hash(), `Tick ${tick + 1}`).toBe(hashes.get(tick + 1));
      });
      expect(n.hash()).toBe(m.hash());
      expect(n.winner).toBe(m.winner);
      expect(n.world.modus).toEqual(m.world.modus);
    });
  }
});

/** Map-Objekte (2.9, 2.10, 2.13) und Kisten: Bumper, Felder, Portale, Bots, Speichern und Laden. */
describe('Determinismus: Map-Objekte', { timeout: 120000 }, () => {
  const map = mapAusCode('SCH-50-60-100-35-48223')!;
  const aufbau = aufstellung([0, 1, 2], 'gemischt', map.seed);
  const optionen: MatchOptions = {
    windMax: 10,
    roundLimit: 4,
    map: map.params,
    turnSeconds: 20,
    objekte: { bumper: true, felder: true, portale: true, kisten: true },
  };

  it('gleiche Eingaben ergeben dieselbe Prüfsumme, auch mit Speichern und Laden', () => {
    const m = Match.create(map.seed, aufbau, optionen);
    const bots = aufbau.map((_, i) => new BotPlayer(i, 'mittel'));
    const eingaben: Input[][] = [];
    const hashes = new Map<number, number>();
    let rundenAenderung = 0;
    let letzte = JSON.stringify(m.world.objekte);
    let bumper = 0;
    let portale = 0;
    let kisten = 0;
    let felder = 0;
    while (m.phase !== 'over' && eingaben.length < 300000) {
      const inputs = bots.map((b) => b.input(m)).filter((x) => x !== null);
      eingaben.push(inputs.map((x) => ({ ...x })));
      m.step(inputs);
      bumper = Math.max(bumper, m.world.objekte.bumper.length);
      portale = Math.max(portale, m.world.objekte.portale.length);
      kisten = Math.max(kisten, m.world.objekte.kisten.length);
      felder = Math.max(felder, m.world.objekte.felder.length);
      const jetzt = JSON.stringify(m.world.objekte);
      if (jetzt !== letzte) rundenAenderung++;
      letzte = jetzt;
      if (eingaben.length % 120 === 0) hashes.set(eingaben.length, m.hash());
    }
    expect(m.phase).toBe('over');
    // die Objekte wurden jede Runde neu gewürfelt, Bumper und Portale kamen vor
    expect(rundenAenderung).toBeGreaterThan(0);
    expect(bumper).toBeGreaterThan(0);
    expect(portale).toBeGreaterThan(0);
    expect(kisten).toBeGreaterThan(0);
    expect(felder).toBeGreaterThan(0);

    let n = Match.create(map.seed, aufbau, optionen);
    eingaben.forEach((inputs, tick) => {
      if (tick % 900 === 450) {
        const vorher = n.hash();
        n = durchJson(n);
        expect(n.hash()).toBe(vorher);
        expect(n.world.objekte).toEqual(saveMatch(n).world.objekte);
      }
      n.step(inputs);
      if ((tick + 1) % 120 === 0) expect(n.hash(), `Tick ${tick + 1}`).toBe(hashes.get(tick + 1));
    });
    expect(n.hash()).toBe(m.hash());
    expect(n.world.objekte).toEqual(m.world.objekte);
  });
});

/**
 * Bots mit gezogenen Einmal-Waffen (2.8) und Items (2.11): Ziehen, Verbrauch, Nachschub nach
 * 6 Runden, Schild, Radar, Sprung und Reparatur; Aufnahme, Wiedergabe mit Speichern und Laden.
 */
describe('Determinismus: Einmal-Waffen und Items', { timeout: 120000 }, () => {
  const aufbau = aufstellung([0, 1, 2], 'gemischt', 777);
  const optionen: MatchOptions = {
    windMax: 10,
    roundLimit: 8,
    turnSeconds: 20,
    waffen: 'eigen',
    items: true,
  };

  /** Zu Beginn jedes Zugs setzt der Panzer ein Item ein, reihum (nach der Zugnummer). */
  function itemEingabe(m: Match): Input | null {
    if (m.phase !== 'plan' || m.timer !== m.turnTicks - 1 || m.turnMode !== 'einzeln') return null;
    const t = m.currentTank();
    const item = m.turn % ITEM_ARTEN.length;
    const x = tankCol(t) + (t.x < 800 * 256 ? 80 : -80);
    const y = m.world.terrain.surfaceY(x) - 10;
    return { tankId: t.id, move: 0, angle: t.angle, power: t.power, item, itemX: x, itemY: y };
  }

  it('gleiche Eingaben ergeben dieselbe Prüfsumme, auch mit Speichern und Laden', () => {
    const m = Match.create(4711, aufbau, optionen);
    const bots = aufbau.map((_, i) => new BotPlayer(i, 'mittel'));
    const eingaben: Input[][] = [];
    const hashes = new Map<number, number>();
    const benutzt = new Set<number>();
    while (m.phase !== 'over' && eingaben.length < 400000) {
      const inputs = bots.map((b) => b.input(m)).filter((x) => x !== null);
      const extra = itemEingabe(m);
      if (extra) {
        inputs.push(extra);
        benutzt.add(extra.item!);
      }
      eingaben.push(inputs.map((x) => ({ ...x })));
      m.step(inputs);
      if (eingaben.length % 120 === 0) hashes.set(eingaben.length, m.hash());
    }
    expect(m.phase).toBe('over');
    expect(benutzt.size).toBe(ITEM_ARTEN.length);
    // es wurde mit gezogenen Waffen gespielt: Vorrat verbraucht, Nachschub gekommen
    expect(m.round).toBeGreaterThan(6);
    expect(m.world.tanks.every((t) => !t.unbegrenzt)).toBe(true);
    expect(m.world.tanks.some((t) => t.waffen.length < 24 && t.waffen.length > 0)).toBe(true);

    let n = Match.create(4711, aufbau, optionen);
    eingaben.forEach((inputs, tick) => {
      if (tick % 900 === 450) {
        const vorher = n.hash();
        n = durchJson(n);
        expect(n.hash()).toBe(vorher);
      }
      n.step(inputs);
      if ((tick + 1) % 120 === 0) expect(n.hash(), `Tick ${tick + 1}`).toBe(hashes.get(tick + 1));
    });
    expect(n.hash()).toBe(m.hash());
    expect(n.world.tanks).toEqual(m.world.tanks);
  });
});

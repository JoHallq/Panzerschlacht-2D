import { describe, expect, it } from 'vitest';
import { Statistik } from '../src/app/statistik';
import { BotPlayer, chooseTarget, type BotLevel } from '../src/bot/bot';
import { loadMatch, saveMatch } from '../src/sim/save';
import { MAX_TANKS, aufstellung, startColumns } from '../src/sim/setup';
import { Match, type MatchOptions } from '../src/sim/turn';
import type { Input, TankSetup } from '../src/sim/world';

function teamsAn(setups: TankSetup[], ids: number[]): number[] {
  return ids.map((id) => setups[id]!.team);
}

/** Ids von links nach rechts. */
function vonLinks(setups: TankSetup[]): number[] {
  return setups
    .map((s, id) => ({ id, col: s.col }))
    .sort((a, b) => a.col - b.col)
    .map((x) => x.id);
}

describe('Startaufstellung (2.1)', () => {
  it('gleichmäßig über die Breite, auch mit einem und acht Panzern', () => {
    expect(startColumns(2)).toEqual([128, 1472]);
    expect(startColumns(1)).toEqual([800]);
    const acht = startColumns(MAX_TANKS);
    const abstaende = acht.slice(1).map((c, i) => c - acht[i]!);
    expect(Math.max(...abstaende) - Math.min(...abstaende)).toBeLessThanOrEqual(1);
  });

  it('gemischt wechseln sich die Teams ab, in Blöcken stehen sie zusammen', () => {
    const teams = [0, 0, 1, 1, 0, 1];
    const gemischt = aufstellung(teams, 'gemischt', 7);
    const reihe = teamsAn(gemischt, vonLinks(gemischt));
    for (let i = 1; i < reihe.length; i++) expect(reihe[i]).not.toBe(reihe[i - 1]);
    const bloecke = aufstellung(teams, 'bloecke', 7);
    const r2 = teamsAn(bloecke, vonLinks(bloecke));
    expect(r2.filter((t, i) => i > 0 && t !== r2[i - 1]).length).toBe(1);
    // gleicher Seed, gleiche Aufstellung; Teams bleiben je id erhalten
    expect(aufstellung(teams, 'gemischt', 7)).toEqual(gemischt);
    expect(() => aufstellung([0, NaN], 'gemischt', 7)).toThrow(RangeError);
    expect(gemischt.map((s) => s.team)).toEqual(teams);
  });

  it('ungleiche Teams: gemischt, bis das kleinere aufgebraucht ist', () => {
    const s = aufstellung([0, 0, 0, 1], 'gemischt', 3);
    expect(new Set(s.map((x) => x.col)).size).toBe(4);
  });
});

/** Lässt Züge verfallen und schreibt mit, wer jeweils dran war. */
function reihenfolge(setups: TankSetup[], options: MatchOptions, zuege: number): number[][] {
  const m = Match.create(5, setups, { windMax: 0, turnSeconds: 20, ...options });
  const out: number[][] = [];
  let zug = 0;
  for (let i = 0; i < 200000 && out.length < zuege; i++) {
    if (m.phase === 'plan' && m.turn !== zug) {
      zug = m.turn;
      out.push([...m.active]);
    }
    m.step([]);
  }
  return out;
}

describe('Zugreihenfolge mit Teams (2.1)', () => {
  it('einzeln: Teams wechseln sich ab, im Team reihum, das kleinere Team öfter', () => {
    const setups = aufstellung([0, 0, 1], 'bloecke', 1);
    const r = reihenfolge(setups, {}, 8).map((a) => a[0]!);
    const teams = r.map((id) => setups[id]!.team);
    for (let i = 1; i < teams.length; i++) expect(teams[i]).not.toBe(teams[i - 1]);
    const a = r.filter((id) => setups[id]!.team === 0);
    for (let i = 1; i < a.length; i++) expect(a[i]).not.toBe(a[i - 1]);
    expect(r.filter((id) => id === 2).length).toBe(4);
  });

  it('einzeln: eine Runde ist um, wenn jeder lebende Panzer dran war', () => {
    const m = Match.create(5, aufstellung([0, 0, 1], 'bloecke', 1), {
      windMax: 0,
      turnSeconds: 20,
    });
    const runden: number[] = [];
    let zug = 0;
    for (let i = 0; i < 200000 && runden.length < 6; i++) {
      if (m.phase === 'plan' && m.turn !== zug) {
        zug = m.turn;
        runden.push(m.round);
      }
      m.step([]);
    }
    // A1 B A2 | B A1 … : nach drei Zügen waren alle dran (welcher anfängt, ist Zufall)
    expect(runden[0]).toBe(1);
    expect(runden[runden.length - 1]).toBeGreaterThanOrEqual(2);
    expect(runden.filter((r) => r === 1).length).toBeGreaterThanOrEqual(2);
  });

  it('gleichzeitig: das ganze Team plant zugleich, im Alle-gegen-alle alle', () => {
    const setups = aufstellung([0, 1, 0, 1], 'gemischt', 2);
    const r = reihenfolge(setups, { turnMode: 'gleichzeitig' }, 4);
    for (const aktiv of r) {
      expect(aktiv.length).toBe(2);
      expect(new Set(aktiv.map((id) => setups[id]!.team)).size).toBe(1);
    }
    expect(setups[r[0]![0]!]!.team).not.toBe(setups[r[1]![0]!]!.team);
    const ffa = reihenfolge(aufstellung([0, 1, 2], 'gemischt', 2), { turnMode: 'gleichzeitig' }, 2);
    expect(ffa[0]).toEqual([0, 1, 2]);
  });

  it('gleichzeitig: Bestätigen loggt ein, gefeuert wird, wenn alle eingeloggt sind', () => {
    const m = Match.create(5, aufstellung([0, 1, 0, 1], 'gemischt', 2), {
      windMax: 0,
      turnMode: 'gleichzeitig',
    });
    const [a, b] = m.active as [number, number];
    const zielen = (id: number, confirm: boolean): Input => ({
      tankId: id,
      move: 0,
      angle: 900,
      power: 30,
      confirm,
    });
    m.step([zielen(a, true), zielen(b, false)]);
    expect(m.isLocked(a)).toBe(true);
    expect(m.isActive(a)).toBe(false);
    expect(m.phase).toBe('plan');
    expect(m.world.shotsFired).toBe(0);
    // Eingaben eines eingeloggten Panzers zählen nicht mehr
    m.step([{ tankId: a, move: 1, angle: 450, power: 90, confirm: true }]);
    expect(m.world.tank(a)!.angle).toBe(900);
    m.step([zielen(b, true)]);
    expect(m.phase).toBe('resolve');
    expect(m.world.shotsFired).toBe(2);
    expect(m.world.projectiles.length).toBe(2);
  });
});

describe('Bot mit mehreren Gegnern (2.1)', () => {
  it('wählt ein angeschlagenes Ziel vor einem gleich nahen gesunden', () => {
    const m = Match.create(9, [
      { team: 0, col: 800 },
      { team: 1, col: 500 },
      { team: 1, col: 1100 },
    ]);
    const ich = m.world.tank(0)!;
    m.world.tank(2)!.hp = 40;
    expect(chooseTarget(m.world, ich)!.id).toBe(2);
    m.world.tank(2)!.hp = 200;
    m.world.tank(1)!.hp = 40;
    expect(chooseTarget(m.world, ich)!.id).toBe(1);
  });
});

/** Bot-Match bis zum Ende; nimmt die Eingaben je Tick auf. */
function botMatch(
  teams: number[],
  options: MatchOptions,
  level: BotLevel = 'schwer',
): { m: Match; s: Statistik; eingaben: Input[][] } {
  const m = neuesMatch(teams, options);
  const s = new Statistik(m);
  const bots = teams.map((_, id) => new BotPlayer(id, level));
  const eingaben: Input[][] = [];
  for (let i = 0; i < 600000 && m.phase !== 'over'; i++) {
    const e = bots.map((b) => b.input(m)).filter((x) => x !== null);
    eingaben.push(e);
    m.step(e);
  }
  return { m, s, eingaben };
}

function neuesMatch(teams: number[], options: MatchOptions): Match {
  return Match.create(2024, aufstellung(teams, 'gemischt', 2024), { windMax: 5, ...options });
}

describe('Matches mit mehreren Panzern (2.1/2.2)', { timeout: 180000 }, () => {
  const faelle: [string, number[], MatchOptions][] = [
    ['4 Bots alle gegen alle, einzeln', [0, 1, 2, 3], {}],
    ['2 gegen 2, einzeln', [0, 1, 0, 1], {}],
    ['2 gegen 2, gleichzeitig', [0, 1, 0, 1], { turnMode: 'gleichzeitig' }],
    ['3 Bots alle gegen alle, gleichzeitig', [0, 1, 2], { turnMode: 'gleichzeitig' }],
  ];
  const aufnahmen = new Map<string, ReturnType<typeof botMatch>>();
  for (const [name, teams, options] of faelle) {
    it(`${name}: läuft bis zum Ende, ist reproduzierbar, Statistik passt`, () => {
      const a = botMatch(teams, options);
      aufnahmen.set(name, a);
      expect(a.m.phase).toBe('over');
      // dieselben Eingaben ergeben denselben Ablauf
      const b = neuesMatch(teams, options);
      for (const e of a.eingaben) b.step(e);
      expect(b.hash()).toBe(a.m.hash());
      // Statistik: jeder Schuss einmal gezählt, eingesteckt = verlorene Leben plus Rüstung
      const st = [...a.s.werte.values()];
      expect(st.reduce((n, x) => n + x.schuesse, 0)).toBe(a.m.world.shotsFired);
      for (const t of a.m.world.tanks) {
        expect(a.s.von(t.id).eingesteckt).toBe(t.maxHp - Math.max(0, t.hp) - t.armor);
      }
      // bei Unentschieden (winner -1) gibt es keinen Sieger, den die Platzierung bestätigen könnte
      if (a.m.winner >= 0) expect(a.s.platzierung()[0]).toBe(a.m.winner);
    });
  }

  it('gleichzeitig: Speichern und Laden mitten im Zug ändert nichts', () => {
    const teams = [0, 1, 0, 1];
    const options: MatchOptions = { turnMode: 'gleichzeitig' };
    const a = aufnahmen.get('2 gegen 2, gleichzeitig') ?? botMatch(teams, options);
    // erneut abspielen; dort speichern und laden, wo gerade ein Schuss eingeloggt ist
    let m = neuesMatch(teams, options);
    let geladen = 0;
    for (const e of a.eingaben) {
      m.step(e);
      if (m.phase === 'plan' && m.state().locked.length === 1 && geladen < 5) {
        m = loadMatch(JSON.parse(JSON.stringify(saveMatch(m))));
        geladen++;
      }
    }
    expect(geladen).toBeGreaterThan(0);
    expect(m.hash()).toBe(a.m.hash());
  });
});

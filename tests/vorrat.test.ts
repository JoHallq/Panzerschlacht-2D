import { describe, expect, it } from 'vitest';
import { Rng } from '../src/sim/rng';
import { loadMatch, saveMatch } from '../src/sim/save';
import { Match } from '../src/sim/turn';
import {
  NACHSCHUB_WAFFEN,
  START_WAFFEN,
  gibItem,
  gibWaffe,
  hatWaffe,
  verbrauche,
  waffenListe,
  ziehe,
} from '../src/sim/vorrat';
import { WEAPONS, waffeNamens } from '../src/sim/weapons';
import { World } from '../src/sim/world';

const AUFBAU = [
  { team: 0, col: 200 },
  { team: 1, col: 1400 },
];

const durchJson = (m: Match): Match => loadMatch(JSON.parse(JSON.stringify(saveMatch(m))));

/** Spielt ohne Eingaben, bis die Runde round beginnt (die Zeit läuft jeweils ab, keiner schießt). */
function bisRunde(m: Match, round: number): void {
  for (let i = 0; i < 100000 && m.round < round; i++) m.step([]);
  expect(m.round).toBe(round);
}

describe('Ziehen (2.8)', () => {
  it('jeder Panzer zieht zu Beginn 12 Waffen aus dem Pool', () => {
    const m = Match.create(5, AUFBAU, { waffen: 'eigen' });
    for (const t of m.world.tanks) {
      expect(t.unbegrenzt).toBe(false);
      expect(t.waffen).toHaveLength(START_WAFFEN);
      expect(t.waffen.every((id) => id >= 0 && id < WEAPONS.length)).toBe(true);
      expect([...t.waffen].sort((a, b) => a - b)).toEqual(t.waffen);
    }
  });

  it('gleicher Seed, gleicher Vorrat; anderer Seed, anderer Vorrat', () => {
    const a = Match.create(5, AUFBAU, { waffen: 'eigen' });
    const b = Match.create(5, AUFBAU, { waffen: 'eigen' });
    const c = Match.create(6, AUFBAU, { waffen: 'eigen' });
    expect(b.world.tanks.map((t) => t.waffen)).toEqual(a.world.tanks.map((t) => t.waffen));
    expect(c.world.tanks.map((t) => t.waffen)).not.toEqual(a.world.tanks.map((t) => t.waffen));
    expect(b.hash()).toBe(a.hash());
  });

  it('Eigener und Ganzer Pool sind vorerst gleich, Alle Waffen ist unbegrenzt', () => {
    const eigen = Match.create(5, AUFBAU, { waffen: 'eigen' });
    const ganz = Match.create(5, AUFBAU, { waffen: 'ganz' });
    expect(ganz.world.tanks.map((t) => t.waffen)).toEqual(eigen.world.tanks.map((t) => t.waffen));
    const alle = Match.create(5, AUFBAU, { waffen: 'alle' });
    for (const t of alle.world.tanks) {
      expect(t.unbegrenzt).toBe(true);
      expect(t.waffen).toEqual([]);
      expect(waffenListe(t)).toHaveLength(WEAPONS.length);
      expect(hatWaffe(t, WEAPONS.length - 1)).toBe(true);
    }
  });

  it('ohne Einstellung wird nichts gezogen und jede Waffe ist erlaubt', () => {
    const m = Match.create(5, AUFBAU);
    expect(m.world.tanks.every((t) => t.unbegrenzt && t.waffen.length === 0)).toBe(true);
  });

  it('dieselbe Waffe kann mehrfach kommen und ist dann ein Platz mit Anzahl', () => {
    const rng = new Rng(1);
    const gezogen = Array.from({ length: 400 }, () => ziehe(rng));
    expect(new Set(gezogen).size).toBeLessThan(400);
    expect(new Set(gezogen).size).toBeGreaterThan(WEAPONS.length / 2);
    // niedrige Stufen kommen häufiger als hohe
    const nachStufe = [0, 0, 0, 0, 0];
    for (const id of gezogen) nachStufe[WEAPONS[id]!.stufe]!++;
    expect(nachStufe[1]!).toBeGreaterThan(nachStufe[4]!);
    const t = World.create(1, AUFBAU).tanks[0]!;
    t.unbegrenzt = false;
    gibWaffe(t, 3, 2);
    gibWaffe(t, 1);
    expect(waffenListe(t)).toEqual([
      { id: 1, anzahl: 1 },
      { id: 3, anzahl: 2 },
    ]);
  });

  it('nach 6 Runden kommen 12 dazu, nach weiteren 6 noch einmal', () => {
    const m = Match.create(9, AUFBAU, { waffen: 'eigen', turnSeconds: 20 });
    bisRunde(m, 6);
    expect(m.world.tanks.map((t) => t.waffen.length)).toEqual([12, 12]);
    bisRunde(m, 7);
    expect(m.world.tanks.map((t) => t.waffen.length)).toEqual([24, 24]);
    bisRunde(m, 12);
    expect(m.world.tanks.map((t) => t.waffen.length)).toEqual([24, 24]);
    bisRunde(m, 13);
    expect(m.world.tanks.map((t) => t.waffen.length)).toEqual([24 + NACHSCHUB_WAFFEN, 36]);
  });

  it('Juggernaut zieht doppelt so viele Waffen, auch beim Nachschub', () => {
    const aufbau = [0, 1, 2].map((team, i) => ({ team, col: 200 + 500 * i }));
    const m = Match.create(9, aufbau, {
      waffen: 'eigen',
      modus: 'juggernaut',
      roundLimit: 20,
      turnSeconds: 20,
    });
    const jug = m.world.modus.juggernaut;
    for (const t of m.world.tanks) {
      expect(t.waffen).toHaveLength(t.id === jug ? 2 * START_WAFFEN : START_WAFFEN);
    }
    bisRunde(m, 7);
    for (const t of m.world.tanks) {
      expect(t.waffen).toHaveLength(t.id === jug ? 4 * 12 : 24);
    }
  });
});

describe('Verbrauch (2.8)', () => {
  const welt = (): World => {
    const w = World.create(3, AUFBAU);
    for (const t of w.tanks) t.unbegrenzt = false;
    return w;
  };
  const knall = waffeNamens('Knallerbse').id;
  const drei = waffeNamens('Dreierpack').id;

  it('ein Schuss verbraucht die Waffe, ohne sie geht nichts los', () => {
    const w = welt();
    const t = w.tanks[0]!;
    gibWaffe(t, knall, 2);
    const eingabe = { tankId: 0, move: 0, angle: 450, power: 50, weaponId: knall, confirm: true };
    w.step([eingabe]);
    expect(t.waffen).toEqual([knall]);
    expect(w.shotsFired).toBe(1);
    for (let i = 0; i < 3000 && !w.isQuiet(); i++) w.step();
    w.step([eingabe]);
    expect(t.waffen).toEqual([]);
    expect(w.shotsFired).toBe(2);
    for (let i = 0; i < 3000 && !w.isQuiet(); i++) w.step();
    w.step([eingabe]);
    expect(w.shotsFired).toBe(2);
  });

  it('eine Waffe, die der Panzer nicht hat, wird weder gewählt noch abgefeuert', () => {
    const w = welt();
    const t = w.tanks[0]!;
    gibWaffe(t, knall);
    w.step([{ tankId: 0, move: 0, angle: 450, power: 50, weaponId: drei, confirm: true }]);
    expect(t.weapon).toBe(knall);
    expect(t.waffen).toEqual([]);
    expect(w.shotsFired).toBe(1);
    // gewählte Waffe ist weg: ein weiterer Schuss mit ihr geht nicht
    for (let i = 0; i < 3000 && !w.isQuiet(); i++) w.step();
    w.step([{ tankId: 0, move: 0, angle: 450, power: 50, weaponId: drei, confirm: true }]);
    expect(w.shotsFired).toBe(1);
  });

  it('bei „Alle Waffen“ wird nichts verbraucht', () => {
    const t = World.create(3, AUFBAU).tanks[0]!;
    expect(verbrauche(t, drei)).toBe(true);
    expect(verbrauche(t, drei)).toBe(true);
    expect(t.waffen).toEqual([]);
  });

  it('gleichzeitig: ein Schuss mit fehlender Waffe wird nicht eingeloggt', () => {
    const m = Match.create(3, AUFBAU, { turnMode: 'gleichzeitig', waffen: 'eigen' });
    const t = m.world.tanks[0]!;
    t.waffen = [];
    t.weapon = knall;
    m.step([{ tankId: 0, move: 0, angle: 450, power: 50, confirm: true }]);
    expect(m.isLocked(0)).toBe(false);
  });
});

describe('Kisten-Funktionen und Spielstand', () => {
  it('gibWaffe und gibItem fügen hinzu, ungültiges wird ignoriert', () => {
    const t = World.create(3, AUFBAU).tanks[0]!;
    t.unbegrenzt = false;
    gibWaffe(t, WEAPONS.length + 5);
    gibWaffe(t, 2, 0);
    expect(t.waffen).toEqual([]);
    gibItem(t, 2, 3);
    gibItem(t, 9);
    expect(t.items).toEqual([0, 0, 3, 0]);
  });

  it('Vorrat und Items überleben Speichern und Laden und werden nicht geteilt', () => {
    const m = Match.create(9, AUFBAU, { waffen: 'eigen', items: true });
    const t = m.world.tanks[0]!;
    t.schild = true;
    t.radar = true;
    const k = durchJson(m);
    expect(k.hash()).toBe(m.hash());
    expect(k.waffen).toBe('eigen');
    expect(k.world.tanks[0]).toEqual(t);
    k.world.tanks[0]!.waffen.pop();
    k.world.tanks[0]!.items[0] = 7;
    expect(t.waffen).toHaveLength(START_WAFFEN);
    expect(t.items).toEqual([1, 1, 1, 1]);
    expect(k.hash()).not.toBe(m.hash());
  });

  it('der Vorrat geht in die Prüfsumme ein', () => {
    const a = Match.create(9, AUFBAU, { waffen: 'eigen' });
    const b = Match.create(9, AUFBAU, { waffen: 'eigen' });
    gibWaffe(b.world.tanks[0]!, 0);
    expect(b.hash()).not.toBe(a.hash());
  });
});

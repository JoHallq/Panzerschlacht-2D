import { describe, expect, it } from 'vitest';
import { Rng } from '../src/sim/rng';
import { FUEL_MAX, createTank } from '../src/sim/tank';
import { DIRT, ROCK, ROCK_H, Terrain } from '../src/sim/terrain';
import { Match, RESOLVE_PAUSE, WRECK_EXPLOSION } from '../src/sim/turn';
import { WEAPONS } from '../src/sim/weapons';
import { World, type Input } from '../src/sim/world';

const B = 1600;
const H = 900;

function eben(): Terrain {
  const t = new Terrain(B, H);
  for (let x = 0; x < B; x++) {
    for (let y = 700; y < H; y++) t.mask[y * B + x] = y >= H - ROCK_H ? ROCK : DIRT;
  }
  return t;
}

function welt(cols: number[]): World {
  const terrain = eben();
  return new World(
    1,
    terrain,
    cols.map((c, i) => createTank(i, i, c, terrain)),
    new Rng(3),
  );
}

/** Rechnet, bis die Phase wechselt oder max Ticks vorbei sind. */
function bisPhasenwechsel(m: Match, inputs: () => Input[] = () => [], max = 20000): void {
  const phase = m.phase;
  const current = m.current;
  for (let i = 0; i < max && m.phase === phase && m.current === current; i++) m.step(inputs());
}

/** Lässt den Zug ohne Schuss verstreichen. */
function zugVerstreichen(m: Match): void {
  bisPhasenwechsel(m); // plan → resolve
  bisPhasenwechsel(m); // resolve → plan des Nächsten (oder over)
}

describe('Zugablauf', () => {
  it('ein ganzes 1-gegen-1-Match läuft von Start bis Sieg', () => {
    // Kräfte suchen, mit denen Blau Rot auf ebenem Boden trifft; die Mitte davon nehmen
    const treffer: number[] = [];
    for (let p = 20; p <= 100; p++) {
      const w = welt([200, 500]);
      w.step([{ tankId: 0, move: 0, angle: 450, power: p, confirm: true }]);
      for (let i = 0; i < 2000 && !w.isQuiet(); i++) w.step();
      if (w.tanks[1]!.hp < 200) treffer.push(p);
    }
    expect(treffer.length).toBeGreaterThan(0);
    const kraft = treffer[Math.floor(treffer.length / 2)]!;

    const m = new Match(welt([200, 500]), { windMax: 0 });
    // Rot hält zwei Treffer aus und lässt seine Züge verstreichen
    m.world.tank(1)!.hp = 2 * WEAPONS[0]!.damage;
    const eingabe = (): Input[] =>
      m.current === 0 ? [{ tankId: 0, move: 0, angle: 450, power: kraft, confirm: true }] : [];
    const zuege: number[] = [];
    for (let i = 0; i < 100000 && m.phase !== 'over'; i++) {
      if (m.phase === 'plan' && zuege[zuege.length - 1] !== m.round * 10 + m.current) {
        zuege.push(m.round * 10 + m.current);
      }
      m.step(eingabe());
    }
    expect(m.phase).toBe('over');
    // Blau, Rot, Blau (und Rot davor, wenn Rot anfängt)
    expect(zuege.filter((z) => z % 10 === 0).length).toBe(2);
    expect(zuege.length).toBeGreaterThanOrEqual(3);
    expect(m.winner).toBe(0);
    const verlierer = m.world.tank(1)!;
    expect(verlierer.hp).toBe(0);
    expect(verlierer.exploded).toBe(true);
    expect(m.round).toBe(2);
  });

  it('läuft die Zeit ab, ist ohne Schuss der Nächste dran', () => {
    const m = new Match(welt([200, 1000]), { turnSeconds: 20, windMax: 0 });
    const erster = m.current;
    let ticks = 0;
    while (m.phase === 'plan') {
      m.step();
      ticks++;
    }
    expect(ticks).toBe(20 * 60);
    expect(m.world.projectiles.length).toBe(0);
    bisPhasenwechsel(m);
    expect(m.phase).toBe('plan');
    expect(m.current).toBe(1 - erster);
    expect(m.round).toBe(1);
    zugVerstreichen(m);
    expect(m.current).toBe(erster);
    expect(m.round).toBe(2);
  });

  it('die Zugzeit bleibt zwischen 20 und 40 Sekunden', () => {
    expect(new Match(welt([200, 1000]), { turnSeconds: 5 }).turnTicks).toBe(20 * 60);
    expect(new Match(welt([200, 1000]), { turnSeconds: 90 }).turnTicks).toBe(40 * 60);
  });

  it('nimmt nur Eingaben vom Panzer am Zug an', () => {
    const m = new Match(welt([200, 1000]), { windMax: 0 });
    const andere = m.world.tank(1 - m.current)!;
    const x = andere.x;
    for (let i = 0; i < 30; i++) {
      m.step([{ tankId: andere.id, move: 1, angle: 450, power: 60, confirm: true }]);
    }
    expect(andere.x).toBe(x);
    expect(m.world.projectiles.length).toBe(0);
    expect(m.phase).toBe('plan');
  });

  it('nach dem Schuss wird gewartet, bis alles ruht', () => {
    const m = new Match(welt([200, 1000]), { windMax: 0 });
    const erster = m.current;
    const angle = erster === 0 ? 450 : 1350;
    m.step([{ tankId: erster, move: 0, angle, power: 60, confirm: true }]);
    expect(m.phase).toBe('resolve');
    let ruhigSeit = -1;
    let i = 0;
    for (; m.phase === 'resolve' && i < 5000; i++) {
      m.step([{ tankId: 1 - erster, move: 1, angle: 0, power: 0, confirm: true }]);
      if (m.world.isQuiet() && ruhigSeit < 0) ruhigSeit = i;
      if (!m.world.isQuiet()) ruhigSeit = -1;
    }
    expect(m.phase).toBe('plan');
    expect(m.current).toBe(1 - erster);
    expect(i - ruhigSeit).toBeGreaterThanOrEqual(RESOLVE_PAUSE);
  });

  it('tankt zu Beginn des eigenen Zugs auf', () => {
    const m = new Match(welt([400, 1000]), { windMax: 0 });
    const erster = m.current;
    for (let i = 0; i < 60; i++) m.step([{ tankId: erster, move: 1, angle: 0, power: 50 }]);
    expect(m.world.tank(erster)!.fuel).toBeLessThan(FUEL_MAX);
    zugVerstreichen(m);
    zugVerstreichen(m);
    expect(m.current).toBe(erster);
    expect(m.world.tank(erster)!.fuel).toBe(FUEL_MAX);
  });

  it('pro Runde neuer Wind, innerhalb der Runde bleibt er', () => {
    const m = new Match(welt([200, 1000]), { windMax: 20 });
    const winde: number[] = [];
    for (let r = 1; r <= 8; r++) {
      expect(m.round).toBe(r);
      const wind = m.world.wind;
      expect(Math.abs(wind)).toBeLessThanOrEqual(20);
      winde.push(wind);
      zugVerstreichen(m);
      expect(m.round).toBe(r);
      expect(m.world.wind).toBe(wind);
      zugVerstreichen(m);
    }
    expect(m.round).toBe(9);
    expect(new Set(winde).size).toBeGreaterThan(2);
  });

  it(`ein zerstörter Panzer explodiert: ${WRECK_EXPLOSION.damage} Schaden in der Nähe und ein Krater`, () => {
    const m = new Match(welt([400, 430]), { windMax: 0 });
    const opfer = m.world.tank(1)!;
    const nachbar = m.world.tank(0)!;
    opfer.hp = 0;
    const version = m.world.terrain.version;
    for (let i = 0; i < 20000 && m.phase !== 'over'; i++) m.step();
    expect(m.phase).toBe('over');
    expect(opfer.exploded).toBe(true);
    expect(nachbar.hp).toBe(200 - WRECK_EXPLOSION.damage);
    expect(m.world.terrain.version).toBeGreaterThan(version);
    expect(m.winner).toBe(0);
  });

  it('sterben beide, ist es unentschieden', () => {
    const m = new Match(welt([200, 1000]), { windMax: 0 });
    for (const t of m.world.tanks) t.hp = 0;
    for (let i = 0; i < 20000 && m.phase !== 'over'; i++) m.step();
    expect(m.phase).toBe('over');
    expect(m.winner).toBe(-1);
  });

  it('gleicher Seed und gleiche Eingaben ergeben dieselbe Prüfsumme', () => {
    const lauf = (): number => {
      const m = Match.create(77, [
        { team: 0, col: 130 },
        { team: 1, col: 1470 },
      ]);
      for (let i = 0; i < 4000; i++) {
        const angle = m.current === 0 ? 500 : 1300;
        m.step([
          {
            tankId: m.current,
            move: i % 50 < 10 ? 1 : 0,
            angle,
            power: 75,
            confirm: i % 900 === 300,
          },
        ]);
      }
      return m.hash();
    };
    expect(lauf()).toBe(lauf());
  });
});

describe('Zugende bei sofortigem Aufschlag', () => {
  for (const weaponId of [0, 3]) {
    it(`ein Schuss direkt nach unten beendet den Zug (Waffe ${weaponId})`, () => {
      const m = new Match(welt([400, 1000]), { windMax: 0 });
      const erster = m.current;
      m.step([{ tankId: erster, move: 0, angle: 2700, power: 50, weaponId, confirm: true }]);
      expect(m.phase).toBe('resolve');
      const anzahl = m.world.shotsFired;
      m.step([{ tankId: erster, move: 0, angle: 2700, power: 50, weaponId, confirm: true }]);
      expect(m.world.shotsFired).toBe(anzahl);
    });
  }
});

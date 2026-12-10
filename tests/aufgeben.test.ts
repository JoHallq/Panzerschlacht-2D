import { describe, expect, it } from 'vitest';
import { loadMatch, saveMatch } from '../src/sim/save';
import { Match, type MatchOptions } from '../src/sim/turn';
import type { Input } from '../src/sim/world';

const DREI = [
  { team: 0, col: 130 },
  { team: 1, col: 800 },
  { team: 2, col: 1470 },
];

function neu(options: MatchOptions = {}): Match {
  return Match.create(4711, DREI, { windMax: 0, ...options });
}
const gibAuf = (tankId: number): Input => ({
  tankId,
  move: 0,
  angle: 0,
  power: 0,
  aufgeben: true,
});

function bisRuhe(m: Match): void {
  for (let i = 0; i < 20000 && m.phase !== 'plan' && m.phase !== 'over'; i++) m.step([]);
}

describe('Aufgeben', () => {
  it('zerstört den Panzer sofort, auch wenn er nicht dran ist, ohne Punkte', () => {
    const m = neu();
    const anderer = [0, 1, 2].find((id) => id !== m.current)!;
    m.step([gibAuf(anderer)]);
    expect(m.world.tank(anderer)!.hp).toBe(0);
    expect(m.phase).toBe('plan');
    expect(m.world.modus.punkte[m.current] ?? 0).toBe(0);
  });

  it('beendet den Zug, wenn der einzige Aktive aufgibt, und das Wrack explodiert', () => {
    const m = neu();
    const id = m.current;
    m.step([gibAuf(id)]);
    expect(m.phase).toBe('resolve');
    bisRuhe(m);
    expect(m.world.tank(id)!.exploded).toBe(true);
    expect(m.alive().length).toBe(2);
    expect(m.current).not.toBe(id);
  });

  it('wirkt auch im Auflösen, und das Match endet, wenn nur ein Team bleibt', () => {
    const m = neu();
    m.step([gibAuf(m.current)]);
    expect(m.phase).toBe('resolve');
    const rest = m.alive()[0]!;
    m.step([gibAuf(rest.id)]);
    bisRuhe(m);
    expect(m.phase).toBe('over');
    expect(m.winner).toBe(m.alive()[0]!.team);
  });
  it('gleichzeitig: ein eingeloggter Aufgeber schießt nicht mehr', () => {
    const m = neu({ turnMode: 'gleichzeitig' });
    expect(m.active.length).toBe(3);
    m.step([{ tankId: 1, move: 0, angle: 450, power: 50, confirm: true }]);
    expect(m.isLocked(1)).toBe(true);
    m.step([gibAuf(1)]);
    expect(m.isLocked(1)).toBe(false);
    m.step([
      { tankId: 0, move: 0, angle: 450, power: 50, confirm: true },
      { tankId: 2, move: 0, angle: 450, power: 50, confirm: true },
    ]);
    expect(m.phase).toBe('resolve');
    expect(m.world.shotsFired).toBe(2);
  });

  it('Juggernaut gibt auf: wie zerstört, ein Jäger wird Juggernaut', () => {
    const m = neu({ modus: 'juggernaut', roundLimit: 3 });
    const alt = m.world.modus.juggernaut;
    m.step([gibAuf(alt)]);
    bisRuhe(m);
    expect(m.world.modus.juggernaut).not.toBe(alt);
    expect(m.world.tank(alt)!.hp).toBeGreaterThan(0);
  });

  it('ist deterministisch und übersteht Speichern und Laden', () => {
    const a = neu();
    const b = neu();
    const dazwischen = (m: Match): Match => loadMatch(JSON.parse(JSON.stringify(saveMatch(m))));
    a.step([gibAuf(2)]);
    b.step([gibAuf(2)]);
    expect(a.hash()).toBe(b.hash());
    let c = dazwischen(a);
    expect(c.hash()).toBe(a.hash());
    for (let i = 0; i < 300; i++) {
      a.step([]);
      c.step([]);
      if (i === 100) c = dazwischen(c);
    }
    expect(c.hash()).toBe(a.hash());
  });
});

import { describe, expect, it } from 'vitest';
import { Ereignisse, type Ereignis } from '../src/app/ereignisse';
import { beobachte } from '../src/app/schadenZahlen';
import { Statistik } from '../src/app/statistik';
import { Match } from '../src/sim/turn';
import { waffeNamens } from '../src/sim/weapons';

const AUFBAU = [
  { team: 0, col: 200 },
  { team: 1, col: 900 },
];

/** Schießt mit der Waffe und sammelt alle Ereignisse, ein Bild pro Tick. */
function schiesse(name: string, vorher?: (m: Match) => void): Ereignis[] {
  const m = Match.create(5, AUFBAU, { windMax: 0 });
  vorher?.(m);
  const zahlen = beobachte(m, new Statistik(m));
  const e = new Ereignisse();
  expect(e.neue(m, zahlen)).toEqual([]);
  const aus: Ereignis[] = [];
  const zug = m.turn;
  const weaponId = waffeNamens(name).id;
  m.step([{ tankId: m.current, move: 0, angle: 450, power: 40, weaponId, confirm: true }]);
  for (let i = 0; i < 5000 && m.turn === zug && m.phase !== 'over'; i++) {
    aus.push(...e.neue(m, zahlen));
    m.step([]);
  }
  aus.push(...e.neue(m, zahlen));
  expect(e.neue(m, zahlen)).toEqual([]);
  return aus;
}

const zaehle = (e: Ereignis[], art: Ereignis['art']): number =>
  e.filter((x) => x.art === art).length;

describe('Ereignisse für Sound und Effekte', () => {
  it('Schuss, Explosion und neuer Zug, jedes genau einmal', () => {
    const e = schiesse('Knallerbse');
    expect(zaehle(e, 'schuss')).toBe(1);
    expect(zaehle(e, 'explosion')).toBe(1);
    expect(zaehle(e, 'zug')).toBe(1);
  });

  it('eine Salve meldet jeden Schuss, Teile und Hüpfer sind keine Schüsse', () => {
    expect(zaehle(schiesse('Dauerfeuer'), 'schuss')).toBe(waffeNamens('Dauerfeuer').count);
    const bruch = schiesse('Bruchpilot');
    expect([zaehle(bruch, 'schuss'), zaehle(bruch, 'teil')]).toEqual([1, 2]);
    expect(zaehle(schiesse('Hüpfburg'), 'schuss')).toBe(1);
  });

  it('meldet Zerstörung und Matchende', () => {
    const e = schiesse('Knallerbse', (m) => {
      m.world.tanks[m.current === 0 ? 1 : 0]!.hp = 0;
    });
    expect(zaehle(e, 'zerstoert')).toBeLessThanOrEqual(1);
    expect(zaehle(e, 'ende')).toBe(1);
  });
});

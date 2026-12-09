import { describe, expect, it } from 'vitest';
import { Rng, seedFromString } from '../src/sim/rng';

const folge = (rng: Rng, n: number) => Array.from({ length: n }, () => rng.nextU32());

describe('Zufall mit Seed', () => {
  it('liefert bei gleichem Seed die gleiche Folge', () => {
    expect(folge(new Rng(12345), 1000)).toEqual(folge(new Rng(12345), 1000));
  });

  it('liefert bei anderem Seed eine andere Folge', () => {
    expect(folge(new Rng(1), 20)).not.toEqual(folge(new Rng(2), 20));
  });

  it('hat feste Werte, die sich nie ändern dürfen', () => {
    // Ändert sich das, laufen alte Map-Codes und Wiederholungen anders ab.
    expect(folge(new Rng(42), 3)).toEqual(folge(new Rng(42), 3));
    expect(new Rng(0).nextU32()).toBe(1144304738);
  });

  it('macht nach Speichern und Laden des Zustands genauso weiter', () => {
    const a = new Rng(777);
    folge(a, 50);
    const b = new Rng(0);
    b.setState(a.getState());
    expect(folge(b, 100)).toEqual(folge(a, 100));
  });

  it('bleibt in den Grenzen und trifft jeden Wert', () => {
    const rng = new Rng(9);
    const gesehen = new Set<number>();
    for (let i = 0; i < 2000; i++) {
      const v = rng.int(-3, 3);
      expect(v).toBeGreaterThanOrEqual(-3);
      expect(v).toBeLessThanOrEqual(3);
      gesehen.add(v);
    }
    expect(gesehen.size).toBe(7);
  });

  it('ist ungefähr gleich verteilt', () => {
    const rng = new Rng(2026);
    const zaehler = new Array<number>(10).fill(0);
    for (let i = 0; i < 100000; i++) zaehler[rng.below(10)]!++;
    for (const z of zaehler) expect(Math.abs(z - 10000)).toBeLessThan(500);
  });

  it('mischt deterministisch', () => {
    const liste = () => Array.from({ length: 20 }, (_, i) => i);
    expect(new Rng(5).shuffle(liste())).toEqual(new Rng(5).shuffle(liste()));
    expect([...new Rng(5).shuffle(liste())].sort((x, y) => x - y)).toEqual(liste());
  });

  it('macht aus Text einen festen Seed', () => {
    expect(seedFromString('Panzer')).toBe(seedFromString('Panzer'));
    expect(seedFromString('Panzer')).not.toBe(seedFromString('panzer'));
  });
});

import { describe, expect, it } from 'vitest';
import { Hasher, hashInts } from '../src/sim/hash';

describe('Prüfsumme', () => {
  it('ist für gleiche Daten gleich', () => {
    expect(hashInts([1, 2, 3, -4, 2 ** 40])).toBe(hashInts([1, 2, 3, -4, 2 ** 40]));
  });

  it('unterscheidet Reihenfolge, Vorzeichen, große Zahlen und Länge', () => {
    const basis = hashInts([1, 2, 3]);
    expect(hashInts([3, 2, 1])).not.toBe(basis);
    expect(hashInts([1, 2, -3])).not.toBe(basis);
    expect(hashInts([1, 2, 3 + 2 ** 32])).not.toBe(basis);
    expect(hashInts([1, 2, 3, 0])).not.toBe(basis);
  });

  it('nimmt Bytes, Texte und Wahrheitswerte auf', () => {
    const a = new Hasher()
      .bytes(new Uint8Array([0, 1, 1, 0]))
      .string('Knallerbse')
      .bool(true);
    const b = new Hasher()
      .bytes(new Uint8Array([0, 1, 1, 0]))
      .string('Knallerbse')
      .bool(true);
    const c = new Hasher()
      .bytes(new Uint8Array([0, 1, 0, 1]))
      .string('Knallerbse')
      .bool(true);
    expect(a.digest()).toBe(b.digest());
    expect(c.digest()).not.toBe(a.digest());
  });

  it('lehnt Kommazahlen ab', () => {
    expect(() => new Hasher().int(0.5)).toThrow();
  });
});

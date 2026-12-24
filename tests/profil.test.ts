import { describe, expect, it } from 'vitest';
import { bereinigeProfil, neuesProfil } from '../src/profil/profil';

describe('Profil: Grundgerüst', () => {
  it('neues Profil ist leer, bereinigen macht aus Unsinn ein gültiges Profil', () => {
    expect(bereinigeProfil(null)).toEqual(neuesProfil());
    expect(bereinigeProfil('kaputt')).toEqual(neuesProfil());
    const p = bereinigeProfil({
      name: 'OTTO',
      xp: 120,
      muenzen: -5,
      waffenXp: { 3: 40, x: 9 },
      freigeschaltet: [1, 1, 'a', 2],
      techtree: { chassis: 30, ketten: 4 },
      aussehen: { farbe: 2 },
    });
    expect(p.name).toBe('OTTO');
    expect(p.xp).toBe(120);
    expect(p.muenzen).toBe(0);
    expect(p.waffenXp).toEqual({ 3: 40 });
    expect(p.freigeschaltet).toEqual([1, 2]);
    expect(p.techtree).toEqual({ chassis: 0, ketten: 4, waffe: 0 });
    expect(p.aussehen).toEqual({ farbe: 2, rumpf: 0, rohr: 0, spur: 0 });
  });
});

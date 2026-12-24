/** Aussehen der Waffen: Jede hat ein Symbol und eine Explosion, außer dem Schmied (bleibt wie er war). */
import { describe, expect, it } from 'vitest';
import { knallVon } from '../src/render/knall';
import { WAFFEN_ICONS } from '../src/render/waffenIcons';
import { WEAPONS } from '../src/sim/weapons';

describe('Aussehen der Waffen', () => {
  const ohneSchmied = WEAPONS.filter((w) => w.familie !== 'Schmied');

  it('jede Waffe hat ihr eigenes Symbol, kein Name ist vertippt', () => {
    expect(Object.keys(WAFFEN_ICONS).sort()).toEqual(ohneSchmied.map((w) => w.name).sort());
    expect(new Set(Object.values(WAFFEN_ICONS)).size).toBe(ohneSchmied.length);
  });

  it('wer sprengt oder aufschüttet, hat einen eigenen Knall; Wracks und Schmied den alten', () => {
    for (const w of ohneSchmied) {
      if (w.terrain !== 'none') expect(knallVon(w.id), w.name).toBeDefined();
    }
    for (const w of WEAPONS.filter((x) => x.familie === 'Schmied'))
      expect(knallVon(w.id)).toBeUndefined();
    expect(knallVon(undefined)).toBeUndefined();
  });
});

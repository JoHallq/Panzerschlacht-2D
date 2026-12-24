import { describe, expect, it } from 'vitest';
import { loadMatch, saveMatch } from '../src/sim/save';
import { Match } from '../src/sim/turn';
import { waffeNamens } from '../src/sim/weapons';
import { welt } from './paket4-hilfe';

/**
 * Speichern und Laden (JSON) mitten im Flug, im Effekt und im Flug eines abgespaltenen Geschosses
 * ergibt dieselbe Prüfsumme wie ohne, für Flammen, Wolke, Schlange, Kreis, Kette, Beben,
 * Pendeln, Amboss und den Strahl des Kehrbesens.
 */
const WAFFEN = [
  'Funke',
  'Horizont',
  'Kehrbesen',
  'Blumenstrauß',
  'Großes Rütteln',
  'Königskobra',
  'Zipperlein-Quartett',
  'Schmiedholdt',
];

function neu(): Match {
  return new Match(
    welt([
      { col: 200, team: 0 },
      { col: 1400, team: 1 },
    ]),
  );
}

describe('Paket 4: Determinismus', () => {
  for (const name of WAFFEN) {
    it(`${name}: Speichern und Laden mittendrin ändert nichts`, () => {
      const a = neu();
      let b = neu();
      const eingabe = [
        {
          tankId: 0,
          move: 0,
          angle: 600,
          power: 55,
          weaponId: waffeNamens(name).id,
          confirm: true,
        },
      ];
      a.world.step(eingabe);
      b.world.step(eingabe);
      const geladen = new Set<string>();
      const laden = (art: string): void => {
        if (geladen.has(art)) return;
        geladen.add(art);
        b = loadMatch(JSON.parse(JSON.stringify(saveMatch(b))));
        expect(b.world.hash()).toBe(a.world.hash());
      };
      for (let i = 0; i < 3000 && !a.world.isQuiet(); i++) {
        a.world.step();
        b.world.step();
        if (i === 10) laden('flug');
        if (b.world.effekte.length > 0 && i > 12) {
          // mitten im Effekt, ein paar Ticks nach dem Anlegen
          if (b.world.effekte[0]!.age >= 4) laden('effekt');
        }
        if (b.world.projectiles.some((p) => Object.keys(p.st).length > 0)) laden('teil');
        if (i % 30 === 0) expect(b.world.hash()).toBe(a.world.hash());
      }
      expect(geladen.has('flug')).toBe(true);
      expect(b.world.hash()).toBe(a.world.hash());
      if (name === 'Kehrbesen') expect(geladen.has('teil')).toBe(true);
      else expect(geladen.has('effekt')).toBe(true);
    });
  }
});

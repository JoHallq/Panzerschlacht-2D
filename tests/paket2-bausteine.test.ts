import { describe, expect, it } from 'vitest';
import { loadMatch, saveMatch } from '../src/sim/save';
import { Match } from '../src/sim/turn';
import { waffeNamens } from '../src/sim/weapons';
import type { World } from '../src/sim/world';
import { welt } from './waffen-hilfe';

/**
 * Determinismus der Bausteine aus Paket 2: Speichern und Laden (JSON) mitten im Flug, beim Rollen
 * oder Rutschen, nach dem Aufteilen, im Funkenregen und zwischen zwei Sprüngen ergibt dieselbe
 * Prüfsumme wie ein Lauf ohne Unterbrechung.
 */
function schiessen(w: World, name: string): void {
  w.step([
    { tankId: 0, move: 0, angle: 450, power: 50, weaponId: waffeNamens(name).id, confirm: true },
  ]);
}

const SZENARIEN: [string, string, (w: World) => boolean][] = [
  ['Stachelbeere', 'mitten im Flug', (w) => w.projectiles[0]!.age === 60],
  ['Kullerkeks', 'beim Rollen', (w) => w.projectiles.some((p) => (p.st['rollen.weg'] ?? 0) > 40)],
  ['Schneeball', 'beim Wachsen', (w) => w.projectiles.some((p) => (p.st['rollen.weg'] ?? 0) > 100)],
  [
    'Rückwärtsrolle',
    'beim Rückwärtsrollen',
    (w) => w.projectiles.some((p) => p.st['rollen.an'] === 1),
  ],
  ['Ananas-Trio', 'nach dem Aufteilen', (w) => w.projectiles.length > 1],
  ['Kettenreaktion', 'nach dem zweiten Aufteilen', (w) => w.projectiles.length >= 4],
  ['Bananenschale', 'beim Rutschen', (w) => w.projectiles.some((p) => p.st['rutschen.an'] === 1)],
  ['Wunderkerze', 'im Funkenregen', (w) => w.effekte.some((e) => (e.st['funken.rest'] ?? 99) < 10)],
  ['Doppelhüpfburg', 'nach dem ersten Sprung', (w) => w.explosions.length > 0],
];

describe('Bausteine Paket 2: Speichern und Laden ändert nichts am Ablauf', () => {
  it.each(SZENARIEN)('%s, %s', (name, _wann, bedingung) => {
    const a = new Match(welt([200, 1300]));
    let b = new Match(welt([200, 1300]));
    schiessen(a.world, name);
    schiessen(b.world, name);
    let geladen = false;
    for (let i = 0; i < 4000 && !a.world.isQuiet(); i++) {
      a.world.step();
      b.world.step();
      if (!geladen && bedingung(b.world)) {
        b = loadMatch(JSON.parse(JSON.stringify(saveMatch(b))));
        expect(b.world.hash()).toBe(a.world.hash());
        geladen = true;
      }
      if (i % 60 === 0) expect(b.world.hash()).toBe(a.world.hash());
    }
    expect(geladen).toBe(true);
    expect(a.world.isQuiet()).toBe(true);
    expect(b.world.hash()).toBe(a.world.hash());
  });

  it('zwei Läufe mit gleichem Seed sind gleich, ein anderer Seed ändert den Funkenregen', () => {
    const lauf = (seed: number): number => {
      const w = welt([200, 1300], 0, seed);
      schiessen(w, 'Knisterknall');
      for (let i = 0; i < 4000 && !w.isQuiet(); i++) w.step();
      return w.hash();
    };
    expect(lauf(7)).toBe(lauf(7));
    expect(lauf(7)).not.toBe(lauf(8));
  });
});

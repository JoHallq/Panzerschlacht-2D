import { describe, expect, it } from 'vitest';
import { loadMatch, saveMatch } from '../src/sim/save';
import { Match } from '../src/sim/turn';
import { waffeNamens } from '../src/sim/weapons';
import { welt } from './paket3-hilfe';

/**
 * Speichern und Laden (JSON) mitten im Flug durch den Boden, beim Graben, im Leuchtsignal-Angriff,
 * beim Anhalten und bei den Suchprojektilen ergibt dieselbe Prüfsumme wie ohne.
 */
interface Fall {
  name: string;
  /** Start des ersten Geschosses (Pixel, Pixel pro Tick), sonst ein normaler Schuss. */
  start?: { x: number; y: number; vx: number; vy: number };
  /** Zwischenzustände, in denen mindestens einmal gespeichert und geladen werden muss. */
  laden: string[];
}

const FAELLE: Fall[] = [
  { name: 'Wühlmaus', start: { x: 800, y: 640, vx: 4, vy: 6 }, laden: ['flug', 'boden'] },
  { name: 'Torpedoschwarm', start: { x: 800, y: 640, vx: 4, vy: 6 }, laden: ['flug', 'boden'] },
  { name: 'Maulwurf', start: { x: 1010, y: 670, vx: 0, vy: 0 }, laden: ['flug', 'effekt'] },
  { name: 'Baggersee', start: { x: 1010, y: 670, vx: 0, vy: 0 }, laden: ['flug', 'effekt'] },
  { name: 'Kraterfeld', start: { x: 1010, y: 670, vx: 0, vy: 0 }, laden: ['flug', 'effekt'] },
  {
    name: 'Luftpost',
    start: { x: 1010, y: 670, vx: 0, vy: 0 },
    laden: ['flug', 'effekt', 'bombe'],
  },
  { name: 'Kakteenhagel', start: { x: 1010, y: 670, vx: 0, vy: 0 }, laden: ['effekt', 'bombe'] },
  {
    name: 'Untergrundbewegung',
    start: { x: 1010, y: 670, vx: 0, vy: 0 },
    laden: ['effekt', 'boden'],
  },
  { name: 'Amboss', start: { x: 700, y: 500, vx: 4, vy: 0 }, laden: ['flug', 'halt'] },
  { name: 'Bodenstoß', start: { x: 700, y: 600, vx: 4, vy: 4 }, laden: ['boden', 'halt'] },
  { name: 'Spürnase', laden: ['flug', 'such'] },
];

function neu(f: Fall): Match {
  const m = new Match(
    welt([
      { col: 200, team: 0 },
      { col: f.name === 'Spürnase' ? 700 : 900, team: 1 },
    ]),
  );
  const eingabe = [
    {
      tankId: 0,
      move: 0,
      angle: 450,
      power: f.name === 'Spürnase' ? 58 : 55,
      weaponId: waffeNamens(f.name).id,
      confirm: true,
    },
  ];
  m.world.step(eingabe);
  if (f.start) {
    const n = m.world.projectiles.length;
    m.world.projectiles.forEach((p, i) => {
      p.x = f.start!.x * 4096;
      p.y = f.start!.y * 4096;
      p.vx = Math.round((f.start!.vx + (i - (n - 1) / 2) * 0.4) * 4096);
      p.vy = f.start!.vy * 4096;
      p.leftOwner = true;
    });
  }
  return m;
}

describe('Paket 3: Determinismus', () => {
  for (const f of FAELLE) {
    it(`${f.name}: Speichern und Laden mittendrin ändert nichts`, () => {
      const a = neu(f);
      let b = neu(f);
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
        const ps = b.world.projectiles;
        if (i === 10) laden('flug');
        if (b.world.effekte.length > 0 && b.world.effekte[0]!.age >= 4) laden('effekt');
        if (ps.some((p) => p.st['wuehlen.unter'] === 1)) laden('boden');
        if (ps.some((p) => p.st['leuchtsignal.bombe'])) laden('bombe');
        if (ps.some((p) => p.st['anhalten.stufe'] === 1)) laden('halt');
        if (ps.some((p) => p.st['spuernase.such'] === 1)) laden('such');
        if (i % 30 === 0) expect(b.world.hash()).toBe(a.world.hash());
      }
      for (const art of f.laden) expect(geladen.has(art), `${f.name}: ${art}`).toBe(true);
      expect(b.world.hash()).toBe(a.world.hash());
    });
  }
});

/** Gemeinsame Hilfen für die Waffentests: ebenes Gelände, Welt, Schuss bis zur Ruhe. */
import { expect } from 'vitest';
import { fire } from '../src/sim/projectile';
import { Rng } from '../src/sim/rng';
import { createTank, tankCol, tankFoot } from '../src/sim/tank';
import { DIRT, ROCK, ROCK_H, Terrain } from '../src/sim/terrain';
import { waffeNamens } from '../src/sim/weapons';
import { World } from '../src/sim/world';

export const B = 1600;
export const H = 900;
export const BODEN = 700;

export function eben(): Terrain {
  const t = new Terrain(B, H);
  for (let x = 0; x < B; x++) {
    for (let y = BODEN; y < H; y++) t.mask[y * B + x] = y >= H - ROCK_H ? ROCK : DIRT;
  }
  return t;
}

export function welt(cols: number[], wind = 0, seed = 5): World {
  const terrain = eben();
  const w = new World(
    1,
    terrain,
    cols.map((c, i) => createTank(i, i, c, terrain)),
    new Rng(seed),
  );
  w.wind = wind;
  return w;
}

/** Schuss mit Waffe (Name) von Panzer 0; läuft bis zur Ruhe. Gibt die gezählten Explosionen zurück. */
export function schuss(w: World, name: string, angle: number, power: number): number {
  w.step([{ tankId: 0, move: 0, angle, power, weaponId: waffeNamens(name).id, confirm: true }]);
  return bisRuhe(w);
}

/** Lässt die Welt bis zur Ruhe laufen und zählt die Explosionen (jede einmal). */
export function bisRuhe(w: World, max = 6000): number {
  const gesehen = new Set(w.explosions);
  for (let i = 0; i < max && !w.isQuiet(); i++) {
    w.step();
    for (const e of w.explosions) gesehen.add(e);
  }
  expect(w.isQuiet()).toBe(true);
  return gesehen.size;
}

/** Letzter Punkt einer Spur. */
export function ende(spur: number[]): { x: number; y: number } {
  return { x: spur[spur.length - 2]!, y: spur[spur.length - 1]! };
}

/**
 * Lässt ein Geschoss der Waffe senkrecht auf Panzer 1 fallen (aus 60 px Höhe, kein Wind);
 * gibt Welt und Schaden des Panzers zurück.
 */
export function fallAufPanzer(name: string): {
  w: World;
  schaden: number;
  boden: number;
  vorher: number;
} {
  const w = welt([200, 800]);
  const ziel = w.tanks[1]!;
  const col = tankCol(ziel);
  const zaehle = (): number => {
    let n = 0;
    for (let x = col - 60; x <= col + 60; x++)
      for (let y = BODEN - 60; y < BODEN + 60; y++) if (w.terrain.isSolid(x, y)) n++;
    return n;
  };
  const vorher = zaehle();
  const [p] = fire(w.tanks[0]!, waffeNamens(name));
  p!.x = col * 4096;
  p!.y = (tankFoot(ziel) - 60) * 4096;
  p!.vx = 0;
  p!.vy = 0;
  p!.leftOwner = true;
  w.projectiles.push(p!);
  bisRuhe(w);
  return { w, schaden: ziel.maxHp - ziel.hp, boden: zaehle(), vorher };
}

/** Wohin die erste Spur eines Schusses (450°/Kraft 50 von Spalte 200) führt: x des letzten Punktes. */
export function ziel(name: string, winkel = 450, kraft = 50): number {
  const w = welt([200]);
  schuss(w, name, winkel, kraft);
  return ende(w.trails.get(0)![0]!).x;
}

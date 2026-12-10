/** Hilfen für die Tests von Paket 3 (Graben, Untergrund, Leuchtsignal). Baut auf paket4-hilfe auf. */
import { expect } from 'vitest';
import { distanceToTank } from '../src/sim/projectile';
import { waffeNamens } from '../src/sim/weapons';
import type { World } from '../src/sim/world';

export { BODEN, eben, welt } from './paket4-hilfe';

export const ICH = { col: 200, team: 0 };
export const GEGNER = { col: 1010, team: 1 };
export const FERN = { col: 1500, team: 1 };

/** Wo und wie schnell das Geschoss beginnt: Pixel, Tempo in Pixeln pro Tick. */
export interface Start {
  x: number;
  y: number;
  vx?: number;
  vy?: number;
  /** Zusatz-Tempo je Geschoss i (Fächer): vx += (i - (n-1)/2) * fan */
  fan?: number;
}

export interface Ex {
  x: number;
  y: number;
  r: number;
  tick: number;
  /** Lag Panzer 1 beim Knall im Radius (Abstand zur Trefferfläche < r)? */
  nah: boolean;
}

export interface Lauf {
  explosionen: Ex[];
  /** Leben, die Panzer 1 verloren hat. */
  verlust: number;
  /** Tick, in dem zum ersten Mal ein Effekt existierte (-1: nie). */
  effektTick: number;
  /** Größte Bildschirmhöhe y (tiefster Punkt) aller Geschosse in Pixeln. */
  tiefstes: number;
  /** Spur des ersten Geschosses: x, y, vx, vy je Tick (Pixel bzw. 1/4096). */
  spur: { x: number; y: number; vx: number; vy: number }[];
  ticks: number;
}

/**
 * Feuert die Waffe mit Panzer 0 (Winkel 600, Kraft 55) und läuft bis zur Ruhe. Mit `start`
 * werden alle Geschosse vorher an diesen Ort mit diesem Tempo gesetzt.
 */
export function werfe(w: World, name: string, start?: Start, winkel = 600, kraft = 55): Lauf {
  w.step([
    {
      tankId: 0,
      move: 0,
      angle: winkel,
      power: kraft,
      weaponId: waffeNamens(name).id,
      confirm: true,
    },
  ]);
  if (start) {
    const n = w.projectiles.length;
    w.projectiles.forEach((p, i) => {
      p.x = start.x * 4096;
      p.y = start.y * 4096;
      p.vx = Math.round(((start.vx ?? 0) + (i - (n - 1) / 2) * (start.fan ?? 0)) * 4096);
      p.vy = Math.round((start.vy ?? 0) * 4096);
      p.leftOwner = true;
    });
  }
  const ziel = w.tanks[1]!;
  const gesehen = new Set(w.explosions);
  const lauf: Lauf = {
    explosionen: [],
    verlust: 0,
    effektTick: -1,
    tiefstes: 0,
    spur: [],
    ticks: 0,
  };
  const a = w.tick;
  const hp = ziel.hp;
  for (let i = 0; i < 6000 && !w.isQuiet(); i++) {
    // Lage des Ziels vor dem Schritt: Knälle geschehen, bevor es nachrutscht
    const vor = { ...ziel };
    const erste = w.projectiles[0];
    if (erste) {
      lauf.spur.push({ x: erste.x / 4096, y: erste.y / 4096, vx: erste.vx, vy: erste.vy });
    }
    w.step();
    if (lauf.effektTick < 0 && w.effekte.length > 0) lauf.effektTick = w.tick;
    for (const p of w.projectiles) lauf.tiefstes = Math.max(lauf.tiefstes, p.y / 4096);
    for (const e of w.explosions) {
      if (gesehen.has(e)) continue;
      gesehen.add(e);
      lauf.explosionen.push({
        x: e.x,
        y: e.y,
        r: e.r,
        tick: e.tick,
        nah: distanceToTank(vor, e.x, e.y) < e.r,
      });
    }
  }
  expect(w.isQuiet()).toBe(true);
  lauf.verlust = hp - ziel.hp;
  lauf.ticks = w.tick - a;
  return lauf;
}

export function maskeGleich(a: Uint8Array, b: Uint8Array): boolean {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

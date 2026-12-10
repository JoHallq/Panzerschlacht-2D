/**
 * Items (2.11): Schild, Sprung, Reparatur, Radar. Jedes Item ist ein Stück im Vorrat des Panzers
 * (Tank.items, Reihenfolge wie ITEM_ARTEN) und wird über die Eingabe benutzt (Input.item).
 *
 * - Schild: bis zum nächsten eigenen Zug prallt alles ab und jeder Schaden wird geschluckt.
 * - Sprung: setzt den Panzer an eine Stelle im Zielkreis, ohne Schaden und ohne den Zug zu verbrauchen.
 *   Ist dort Luft, fällt er danach auf den Boden (Fallen macht keinen Schaden).
 * - Reparatur: gibt die Hälfte der maximalen Leben zurück, höchstens bis zum Maximum.
 * - Radar: Der nächste Schuss zeigt vorab seine ganze Flugbahn, nur dieses eine Mal.
 */
import { FP_ONE, clamp, toFp } from './fixed';
import { MAX_FLIGHT, fire, stepProjectile, type Projectile } from './projectile';
import { TANK_HALF_W, tankCol, tankFoot, type Tank } from './tank';
import type { Terrain } from './terrain';
import { weapon } from './weapons';

export type ItemArt = 'schild' | 'sprung' | 'reparatur' | 'radar';
/** Die Items in der Reihenfolge der Plätze in der Leiste und in Tank.items. */
export const ITEM_ARTEN: readonly ItemArt[] = ['schild', 'sprung', 'reparatur', 'radar'];

/** Reichweite des Sprungs in Pixeln: der Zielkreis (render/aim.ts ZIEL_RADIUS) um den Turm. */
export const SPRUNG_RADIUS = 270;
/** Höhe des Turms über dem Fuß, Mittelpunkt des Zielkreises, in Pixeln. */
export const KREIS_HOEHE = 13;
/** Anteil der maximalen Leben, den die Reparatur zurückgibt, in Prozent. */
export const REPARATUR_PROZENT = 50;

/** Wohin der Sprung geht, in Pixeln (der angeklickte Punkt im Zielkreis). */
export interface SprungZiel {
  x: number;
  y: number;
}

/**
 * Sucht den Landeplatz für einen Sprung zum Punkt (x, y): die Spalte am Rand begrenzt; liegt der
 * Punkt im Boden, geht es nach oben auf die Oberfläche. Null, wenn der Punkt außerhalb des
 * Zielkreises liegt, unter ihm kein Boden ist oder dort schon ein Panzer steht.
 */
export function sprungPlatz(
  terrain: Terrain,
  t: Tank,
  tanks: readonly Tank[],
  x: number,
  y: number,
): { col: number; foot: number } | null {
  const mx = tankCol(t);
  const my = tankFoot(t) - KREIS_HOEHE;
  if ((x - mx) ** 2 + (y - my) ** 2 > SPRUNG_RADIUS ** 2) return null;
  const col = clamp(Math.trunc(x), TANK_HALF_W, terrain.width - 1 - TANK_HALF_W);
  let foot = clamp(Math.trunc(y), 0, terrain.height - 1);
  if (terrain.isSolid(col, foot)) {
    while (foot > 0 && terrain.isSolid(col, foot - 1)) foot--;
  } else {
    let boden = foot;
    while (boden < terrain.height && !terrain.isSolid(col, boden)) boden++;
    if (boden >= terrain.height) return null;
  }
  for (const o of tanks) {
    if (o.id === t.id || o.hp <= 0) continue;
    if (Math.abs(tankCol(o) - col) < 2 * TANK_HALF_W && Math.abs(tankFoot(o) - foot) < 16) {
      return null;
    }
  }
  return { col, foot };
}

/**
 * Benutzt das Item item (Index in ITEM_ARTEN) für den Panzer t. Gibt true zurück und verbraucht
 * ein Stück, wenn es gewirkt hat; sonst false (keins da, schon aktiv, Leben voll, Ziel ungültig).
 * Das Item Sprung braucht ziel.
 */
export function nutzeItem(
  t: Tank,
  item: number,
  terrain: Terrain,
  tanks: readonly Tank[],
  ziel?: SprungZiel,
): boolean {
  const art = ITEM_ARTEN[item];
  if (!art || t.hp <= 0 || (t.items[item] ?? 0) <= 0) return false;
  switch (art) {
    case 'schild':
      if (t.schild) return false;
      t.schild = true;
      break;
    case 'radar':
      if (t.radar) return false;
      t.radar = true;
      break;
    case 'reparatur': {
      if (t.hp >= t.maxHp) return false;
      t.hp = Math.min(t.maxHp, t.hp + Math.floor((t.maxHp * REPARATUR_PROZENT) / 100));
      break;
    }
    case 'sprung': {
      const platz = ziel && sprungPlatz(terrain, t, tanks, ziel.x, ziel.y);
      if (!platz) return false;
      t.x = toFp(platz.col) + FP_ONE / 2;
      t.y = toFp(platz.foot);
      t.vy = 0;
      break;
    }
  }
  t.items[item]!--;
  return true;
}

/**
 * Flugbahnen des nächsten Schusses (Radar): je Geschoss die Punkte x0, y0, x1, y1, … bis zum
 * Aufschlag. Rechnet nur die Hauptgeschosse über das heutige Gelände, verändert nichts.
 */
export function flugvorschau(
  terrain: Terrain,
  tanks: readonly Tank[],
  wind: number,
  t: Tank,
): number[][] {
  const bahnen: number[][] = [];
  for (const p of fire(t, weapon(t.weapon))) {
    for (let i = 0; i < MAX_FLIGHT + p.wait; i++) {
      const r = stepProjectile(p, terrain, tanks, wind);
      if (r.kind === 'hit') p.trail.push(r.x, r.y);
      if (r.kind !== 'fly') break;
    }
    bahnen.push(punkte(p));
  }
  return bahnen;
}

function punkte(p: Projectile): number[] {
  return [...p.trail];
}

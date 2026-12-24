/**
 * Bewertung von Schüssen für den Bot: Geschosse fliegen über dem heutigen Gelände, ohne die Welt
 * zu verändern; beim Aufschlag zählt der Schaden an jedem Panzer im Radius.
 * Dazu Zielwahl und die Waffen, die der Bot in einem Zug durchprobiert.
 */
import { FP_ONE } from '../sim/fixed';
import { trefferPuffer } from '../sim/boss';
import { KISTE_H, KISTE_HALB, inKiste, type Kiste } from '../sim/kisten';
import { MAX_FLIGHT, distanceToTank, fire, impactDamage, stepProjectile } from '../sim/projectile';
import type { Tank } from '../sim/tank';
import { waffenListe } from '../sim/vorrat';
import { weapon, type WeaponDef } from '../sim/weapons';
import type { World } from '../sim/world';

/** Eigener Schaden und Teamschaden zählen so viel schlechter als Schaden am Gegner. */
const SELF_PENALTY = 2;
/** Eine Kiste, die der Schuss holt, ist so viel wert wie so viel Schaden am Gegner. */
export const KISTE_WERT = 25;

/** Was der Bot bei der Bewertung beachtet (je nach Stufe). */
export interface Sicht {
  /** x2-/x3-Felder einrechnen. */
  boost: boolean;
  /** Kisten, die der Schuss holt, zählen als Gewinn. */
  kisten: boolean;
}

export const VOLLE_SICHT: Sicht = { boost: true, kisten: true };

/** Erreicht eine Explosion bei (x, y) mit Radius r die Kiste (oder trifft der Schuss sie)? */
function holtKiste(k: Kiste, x: number, y: number, r: number): boolean {
  if (inKiste(k, x, y)) return true;
  const kx = k.x >> 8;
  const ky = k.y >> 8;
  const dx = Math.max(kx - KISTE_HALB - x, 0, x - (kx + KISTE_HALB));
  const dy = Math.max(ky - KISTE_H - y, 0, y - (ky - 1));
  return dx * dx + dy * dy <= r * r;
}

/**
 * Bewertet einen Schuss: erwarteter Schaden am Gegner mal 1000, minus Abstand des nächsten
 * Einschlags zu einem Gegner (höchstens 999). tanks ersetzt die Panzerliste (der Bot rechnet
 * so von einem Platz aus, an den er erst noch fährt).
 */
export function evaluateShot(
  world: World,
  tank: Tank,
  angle: number,
  power: number,
  w: WeaponDef,
  sicht: Sicht = VOLLE_SICHT,
  tanks: readonly Tank[] = world.tanks,
): number {
  const probe: Tank = { ...tank, angle, power };
  let damage = 0;
  let nearest = 1 << 20;
  const geholt = new Set<number>();
  if (w.sofort) {
    // ohne Geschoss: jeder Gegner nimmt den Schaden, egal wohin gezielt wird
    for (const t of tanks)
      if (t.hp > 0 && !t.schild && world.feinde(tank, t))
        damage += Math.min(w.damage, trefferPuffer(t));
    return damage * 1000;
  }
  for (const p of fire(probe, w)) {
    // Schwebe-Kisten, durch die der Schuss fliegt, holt er
    const durch: number[] = [];
    for (let i = 0; i < MAX_FLIGHT + p.wait; i++) {
      const r = stepProjectile(p, world.terrain, tanks, world.wind, world.objekte, durch);
      if (r.kind === 'fly') continue;
      if (r.kind === 'hit') {
        const dmg = impactDamage(p, r.x) * (sicht.boost ? p.boost : 1);
        for (const t of tanks) {
          if (t.hp <= 0) continue;
          const d = distanceToTank(t, r.x, r.y);
          if (world.feinde(tank, t)) {
            if (d < p.radius) damage += Math.min(dmg, trefferPuffer(t));
            nearest = Math.min(nearest, d);
          } else if (d < p.radius) {
            damage -= SELF_PENALTY * dmg;
          }
        }
        if (sicht.kisten) {
          for (const k of world.objekte.kisten) {
            if (!geholt.has(k.id) && holtKiste(k, r.x, r.y, p.radius)) geholt.add(k.id);
          }
        }
      }
      break;
    }
    if (sicht.kisten) for (const id of durch) geholt.add(id);
  }
  return (damage + KISTE_WERT * geholt.size) * 1000 - Math.min(nearest, 999);
}

/** Erster Aufschlagpunkt des ersten Geschosses (für gezieltes Bauen), oder null. */
export function landePunkt(
  world: World,
  tank: Tank,
  angle: number,
  power: number,
  w: WeaponDef,
): { x: number; y: number } | null {
  const [p] = fire({ ...tank, angle, power }, w);
  if (!p) return null;
  for (let i = 0; i < MAX_FLIGHT + p.wait; i++) {
    const r = stepProjectile(p, world.terrain, world.tanks, world.wind, world.objekte);
    if (r.kind === 'fly') continue;
    return r.kind === 'hit' ? { x: r.x, y: r.y } : null;
  }
  return null;
}

/** So viele Pixel Abstand wiegt ein Lebenspunkt des Gegners bei der Zielwahl. */
const TARGET_HP_WEIGHT = 3;

/**
 * Ziel unter allen Gegnern (2.1): nah und angeschlagen ist besser. Bewertet wird waagerechter
 * Abstand plus TARGET_HP_WEIGHT mal Leben plus Rüstung; der kleinste Wert gewinnt.
 */
export function chooseTarget(world: World, tank: Tank): Tank | undefined {
  let best: Tank | undefined;
  let bestScore = Infinity;
  for (const t of world.tanks) {
    if (t.hp <= 0 || !world.feinde(tank, t)) continue;
    const score = Math.abs(t.x - tank.x) / FP_ONE + TARGET_HP_WEIGHT * trefferPuffer(t);
    if (score < bestScore) {
      bestScore = score;
      best = t;
    }
  }
  return best;
}

/** Richtung zum gewählten Ziel: 1 rechts, -1 links. */
export function towardEnemy(world: World, tank: Tank): number {
  const t = chooseTarget(world, tank);
  return t && t.x < tank.x ? -1 : 1;
}

/** Spiegelt einen Winkel der rechten Hälfte (0 bis 900) auf die Seite dir. */
export function side(angle: number, dir: number): number {
  return dir > 0 ? angle : 1800 - angle;
}

/** So viele Waffen bewertet der Bot höchstens pro Zug, damit die Rechenzeit klein bleibt. */
export const BOT_WAFFEN_MAX = 8;

/**
 * Waffen, die der Bot in diesem Zug bewertet (2.8): nur aus seinem Vorrat, je Familie die beste
 * (höchste) Stufe, davon die BOT_WAFFEN_MAX mit dem größten Schadenspotenzial (Schaden mal Anzahl
 * der Projektile, höchstens 4: viele Projektile kosten Rechenzeit).
 */
export function botWaffen(tank: Tank): WeaponDef[] {
  const beste = new Map<string, WeaponDef>();
  for (const { id } of waffenListe(tank)) {
    const w = weapon(id);
    const alt = beste.get(w.familie);
    if (!alt || w.stufe > alt.stufe) beste.set(w.familie, w);
  }
  const potenzial = (w: WeaponDef): number =>
    Math.max(w.damage, w.damageFar ?? 0) * Math.min(w.count, 4);
  return [...beste.values()]
    .sort((a, b) => potenzial(b) - potenzial(a) || a.id - b.id)
    .slice(0, BOT_WAFFEN_MAX);
}

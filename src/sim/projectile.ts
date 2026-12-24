/**
 * Geschosse: Flug mit Schwerkraft und Wind, Abprallwand links und rechts, Aufschlag auf Gelände
 * oder Panzer, Explosion mit voller Wirkung für jeden Panzer im Radius.
 * Was ein Geschoss kann, kommt aus den Waffendaten (weapons/index.ts): Anzahl und Streuung,
 * Salve, ohne Schwerkraft, windfest, Abpraller, Geländewirkung, Schaden nach Flugweite.
 * Ein Geschoss ist ein Kreis; berührt er Boden, Panzer oder Kiste, schlägt es dort auf (kontakt.ts).
 * Alles Weitere steuern Verhaltensbausteine (sim/bausteine/) über ihre Haken abschuss, flug, boden.
 *
 * Geschosse rechnen feiner als der Rest von sim/: Position und Geschwindigkeit in 1/4096 Pixel
 * (SUB_ONE), damit auch schwacher Wind ganzzahlig wirkt. Nach außen gehen nur ganze Pixel.
 */
import { bausteineVon } from './bausteine';
import { TRICK_ABPRALL, markiere } from './trickshot';
import {
  beruehrtPanzer,
  bodenKontakt,
  kistenKontakt,
  kontaktRadius,
  panzerKontakt,
  umfangVorn,
} from './kontakt';
import { objekteSchritt, type Objekte } from './objekte';
import { FP_ONE, clamp, mulCos, mulSin, toFp } from './fixed';
import type { Hasher } from './hash';
import { schildPrallAb } from './schild';
import type { Tank } from './tank';
import type { Terrain } from './terrain';
import type { BodenErgebnis } from './bausteine';
import { surfaceNormal, wallTop } from './treffer';
import { FAR_DISTANCE, weapon, type TerrainEffect, type WeaponDef } from './weapons';

export const SUB_ONE = 4096;
/** Schwerkraft in 1/4096 Pixel pro Tick² (etwa 0,06 px). Erst halbiert für doppelte Flugweite, am 11.12. um 25 % erhöht (Bögen 20 % kleiner, Tempo gleich). */
export const GRAVITY = 254;

/** Schwerkraft über diesem Gelände: auf dem Mond (sim/umgebung.ts) die Hälfte. */
export function schwerkraft(terrain: Terrain): number {
  return terrain.mond ? GRAVITY / 2 : GRAVITY;
}
/** Geschwindigkeit pro Kraftpunkt in 1/4096 Pixel pro Tick. Kraft 100 = etwa 12,6 px pro Tick. */
export const SPEED_PER_POWER = 516;
/** Windbeschleunigung pro Windstufe in 1/4096 Pixel pro Tick². Mit der Schwerkraft halbiert. */
export const WIND_ACCEL = 1;
/** Höchste Windstärke (Betrag). Später im Game Creator einstellbar. */
export const WIND_MAX = 20;
/** Nach so vielen Ticks verschwindet ein Geschoss spätestens (20 s). */
export const MAX_FLIGHT = 1200;
/** Beim Abprallen bleibt so viel Tempo übrig (Zähler/Nenner). */
const BOUNCE_KEEP_NUM = 3;
const BOUNCE_KEEP_DEN = 5;
/** Die Spur bekommt alle so viele Ticks einen Punkt. */
const TRAIL_EVERY = 2;

export {
  HITBOX_H,
  HITBOX_HALF_W,
  WALL_ABOVE,
  damageAt,
  distanceToTank,
  explode,
  inHitbox,
  surfaceNormal,
  wallTop,
} from './treffer';

/** Abstand vom Fuß zum Drehpunkt des Rohrs (12,6 px) und Rohrlänge, Festkomma. Passt zu render/tank.ts. */
export const TURRET_HEIGHT = 3226;
export const BARREL_LENGTH = toFp(15);
/** Wirkung einer Explosion: Radius, Schaden für jeden Panzer im Radius, Geländewirkung. */
export interface Blast {
  radius: number;
  damage: number;
  terrain: TerrainEffect;
}

export interface Projectile {
  owner: number;
  weapon: number;
  /** Position und Geschwindigkeit in 1/4096 Pixel. */
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Ticks bis zum Abschuss (Salve); solange ruht das Geschoss in der Mündung. */
  wait: number;
  age: number;
  /** Hat das Geschoss den eigenen Panzer schon verlassen? Vorher trifft es ihn nicht. */
  leftOwner: boolean;
  gravity: boolean;
  windproof: boolean;
  bouncesLeft: number;
  /** Abschusspunkt waagerecht in Pixeln, für Schaden nach Flugweite. */
  startX: number;
  radius: number;
  damage: number;
  damageFar: number;
  terrain: TerrainEffect;
  /**
   * Verstärkung aus einem x2- oder x3-Feld (2.10): Faktor für den Schaden, 1 = keine.
   * Teile, die aus dem Geschoss entstehen, erben ihn.
   */
  boost: number;
  /** Zustand der Verhaltensbausteine, nur ganze Zahlen (siehe bausteine/typ.ts). */
  st: Record<string, number>;
  /** Merker für Trickshots (sim/trickshot.ts): nur Beobachtung, nicht in der Prüfsumme. */
  trick?: number;
  /** Flugbahn in ganzen Pixeln: x0, y0, x1, y1, … */
  trail: number[];
}

export interface Explosion {
  x: number;
  y: number;
  r: number;
  tick: number;
  /** Waffe, von der sie kommt: nur für die Anzeige. Ohne Wert (Wrack) sieht sie aus wie immer. */
  weapon?: number;
}

/**
 * Ergebnis eines Flug-Ticks: weiterfliegen, verschwinden oder an (x, y) explodieren.
 * wall: Das Geschoss ist in diesem Tick an der Randwand der Seite side (-1 links, 1 rechts)
 * in Höhe y abgeprallt (für das Aufleuchten der Wand).
 * tank: Der Aufschlag ist ein direkter Treffer an einem Panzer, nicht am Boden.
 */
export type FlightResult =
  | { kind: 'fly'; wall?: { side: number; y: number } }
  | { kind: 'gone' }
  | { kind: 'hit'; x: number; y: number; tank: boolean };

/** Mündung des Rohrs in Festkomma, aus Fuß, Neigung und Zielwinkel. */
export function muzzle(t: Tank): { x: number; y: number } {
  // Drehpunkt liegt TURRET_HEIGHT über dem Fuß, mit dem Rumpf geneigt
  const px = t.x - mulSin(TURRET_HEIGHT, t.tilt);
  const py = t.y - mulCos(TURRET_HEIGHT, t.tilt);
  return { x: px + mulCos(BARREL_LENGTH, t.angle), y: py - mulSin(BARREL_LENGTH, t.angle) };
}

/** Alle Geschosse eines Schusses mit der Waffe w, aus Winkel und Kraft des Panzers. */
export function fire(t: Tank, w: WeaponDef): Projectile[] {
  if (w.sofort) return [];
  const m = muzzle(t);
  const speed = w.speed > 0 ? w.speed : clamp(t.power, 0, 100) * SPEED_PER_POWER;
  const k = SUB_ONE / FP_ONE;
  const out: Projectile[] = [];
  // die ersten im Winkelfächer, der Rest im Kraftfächer
  const imWinkel = w.kraftSpread ? (w.kraftAb ?? 0) : w.count;
  const imTempo = w.count - imWinkel;
  const salve = w.salve ?? imWinkel;
  for (let i = 0; i < w.count; i++) {
    // Fächer symmetrisch um den Zielwinkel, bei Salven jede für sich
    const j = i - imWinkel;
    const angle = j < 0 ? t.angle + ((2 * (i % salve) - (salve - 1)) * w.spread) / 2 : t.angle;
    const v =
      j < 0 ? speed : speed + Math.trunc((speed * (2 * j - (imTempo - 1)) * w.kraftSpread!) / 2000);
    const p: Projectile = {
      owner: t.id,
      weapon: w.id,
      x: m.x * k,
      y: m.y * k,
      vx: mulCos(v, Math.trunc(angle)),
      vy: -mulSin(v, Math.trunc(angle)),
      wait: i * w.interval + (w.pause ? Math.floor(i / salve) * w.pause : 0),
      age: 0,
      leftOwner: false,
      gravity: w.gravity,
      windproof: w.windproof,
      bouncesLeft: w.bounces,
      startX: Math.floor(m.x / FP_ONE),
      radius: w.radius,
      damage: w.damage,
      damageFar: w.damageFar ?? w.damage,
      terrain: w.terrain,
      boost: 1,
      st: {},
      trail: [],
    };
    for (const [b, ref] of bausteineVon(w.bausteine)) b.abschuss?.(p, ref, i, w);
    p.trail.push(subToPx(p.x), subToPx(p.y));
    out.push(p);
  }
  return out;
}

function subToPx(v: number): number {
  return Math.floor(v / SUB_ONE);
}

/** Spiegelt die Geschwindigkeit an der Bodennormale und bremst sie auf num/den. */
export function bounce(
  p: Projectile,
  nx: number,
  ny: number,
  num = BOUNCE_KEEP_NUM,
  den = BOUNCE_KEEP_DEN,
): void {
  const n2 = nx * nx + ny * ny;
  const dot = p.vx * nx + p.vy * ny;
  if (dot < 0) {
    p.vx -= Math.trunc((2 * dot * nx) / n2);
    p.vy -= Math.trunc((2 * dot * ny) / n2);
  } else {
    // streift nur: einfach nach oben abprallen
    p.vy = -Math.abs(p.vy);
  }
  p.vx = Math.trunc((p.vx * num) / den);
  p.vy = Math.trunc((p.vy * num) / den);
}

/**
 * Ein Tick Flug. Bewegt das Geschoss in Schritten von höchstens einem Pixel, damit es weder
 * dünnes Gelände noch Panzer überspringt.
 */
export function stepProjectile(
  p: Projectile,
  terrain: Terrain,
  tanks: readonly Tank[],
  wind: number,
  objekte?: Objekte,
  /** Hier kommen die ids der Schwebe-Kisten hinein, durch die das Geschoss fliegt. */
  durch?: number[],
): FlightResult {
  if (p.wait > 0) {
    p.wait--;
    return { kind: 'fly' };
  }
  const haken = bausteineVon(weapon(p.weapon).bausteine);
  const umg = { terrain, tanks, wind };
  for (const [b, ref] of haken) {
    const r = b.flug?.(p, ref, umg);
    if (r) return r;
  }
  if (p.gravity) p.vy += schwerkraft(terrain);
  if (!p.windproof) p.vx += wind * WIND_ACCEL;
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(p.vx), Math.abs(p.vy)) / SUB_ONE));
  const vx = p.vx;
  const vy = p.vy;
  let wall: { side: number; y: number } | undefined;
  const own = tanks.find((t) => t.id === p.owner);
  const radius = kontaktRadius(p);
  // wer durch den Boden fliegt, berührt ihn erst mit der Mitte
  const vorn = haken.some(([b]) => b.bodenPunkt) ? [] : umfangVorn(radius, vx, vy);
  for (let i = 0; i < steps; i++) {
    // gleichmäßig aufteilen, ohne Rest zu verlieren
    const dx = Math.floor((vx * (i + 1)) / steps) - Math.floor((vx * i) / steps);
    const dy = Math.floor((vy * (i + 1)) / steps) - Math.floor((vy * i) / steps);
    p.x += dx;
    p.y += dy;
    if (objekte && objekteSchritt(p, objekte, dx, dy) === 'prall') {
      markiere(p, TRICK_ABPRALL);
      p.trail.push(subToPx(p.x), subToPx(p.y));
      break;
    }
    const x = subToPx(p.x);
    const y = subToPx(p.y);

    // Abprallwand: links und rechts, aber nur bis WALL_ABOVE über dem Gelände am Rand
    if (x < 0 || x >= terrain.width) {
      const side = x < 0 ? -1 : 1;
      if (y >= wallTop(terrain, side)) {
        if (p.x - dx >= 0 && p.x - dx < terrain.width * SUB_ONE) {
          // eben erst hinausgeflogen: gespiegelt zurück
          const edge = side < 0 ? 0 : terrain.width * SUB_ONE - 1;
          p.x = 2 * edge - p.x;
          p.vx = -p.vx;
          wall = { side, y };
          markiere(p, TRICK_ABPRALL);
          break;
        }
        // draußen über die Wand geflogen und dahinter heruntergefallen
        return { kind: 'gone' };
      }
    }
    // ohne Schwerkraft kommt nichts zurück, was das Feld verlassen hat
    if (!p.gravity && (x < -64 || x >= terrain.width + 64 || y < -64)) return { kind: 'gone' };

    let abgeprallt = false;
    for (const t of tanks) {
      if (t.hp <= 0 || (t.id === p.owner && !p.leftOwner)) continue;
      const k = panzerKontakt(t, x, y, radius, vx, vy);
      if (!k || haken.some(([b, ref]) => b.panzer?.(p, ref, t) === 'durch')) continue;
      if (!t.schild) return { kind: 'hit', x: k.x, y: k.y, tank: true };
      abgeprallt = schildPrallAb(p, t, k.x, k.y, dx, dy) || abgeprallt; // Item Schild (2.11)
    }
    // Boden-Kiste getroffen: das Geschoss schlägt dort auf, die Explosion holt die Kiste.
    // Durch eine Schwebe-Kiste fliegt es hindurch und holt sie für den Schützen.
    if (objekte) {
      for (const k of objekte.kisten) {
        const b = kistenKontakt(k, x, y, radius);
        if (!b) continue;
        if (k.art === 'boden') return { kind: 'hit', x: b.x, y: b.y, tank: false };
        if (durch && !durch.includes(k.id)) durch.push(k.id);
      }
    }
    if (abgeprallt) {
      markiere(p, TRICK_ABPRALL);
      p.trail.push(subToPx(p.x), subToPx(p.y));
      break;
    }
    const fest = bodenKontakt(terrain, x, y, vorn);
    if (fest) {
      let boden: BodenErgebnis;
      for (const [b, ref] of haken) {
        boden = b.boden?.(p, ref, umg, fest.x, fest.y);
        if (boden) break;
      }
      if (boden === 'aufschlag') return { kind: 'hit', x: fest.x, y: fest.y, tank: false };
      if (boden === 'halt') {
        // der Baustein hat das Tempo neu gesetzt: zurück auf den letzten freien Punkt. Steht es,
        // läuft es am Boden weiter: von der Mitte des Kreises dorthin hinunter
        p.x -= dx;
        p.y -= dy;
        const col = subToPx(p.x);
        const steht = p.vx === 0 && p.vy === 0;
        for (let k = 0; steht && k < radius && !terrain.isSolid(col, subToPx(p.y) + 1); k++)
          p.y += SUB_ONE;
        p.trail.push(subToPx(p.x), subToPx(p.y));
        break;
      }
      if (boden === 'durch') continue;
      if (p.bouncesLeft <= 0) return { kind: 'hit', x: fest.x, y: fest.y, tank: false };
      // harmlos abprallen: zurück auf den letzten freien Punkt, Tempo spiegeln
      p.bouncesLeft--;
      p.x -= dx;
      p.y -= dy;
      const n = surfaceNormal(terrain, fest.x, fest.y);
      bounce(p, n.nx, n.ny);
      p.trail.push(subToPx(p.x), subToPx(p.y));
      break;
    }
    if (!p.leftOwner && (!own || !beruehrtPanzer(own, x, y, radius))) p.leftOwner = true;
  }
  p.age++;
  if (p.age % TRAIL_EVERY === 0) p.trail.push(subToPx(p.x), subToPx(p.y));
  if (p.age >= MAX_FLIGHT) return { kind: 'gone' };
  return wall ? { kind: 'fly', wall } : { kind: 'fly' };
}

/** Schaden des Geschosses beim Aufschlag an Spalte x: mit damageFar steigt er mit der Flugweite. */
export function impactDamage(p: Projectile, x: number): number {
  if (p.damageFar === p.damage) return p.damage;
  const d = Math.min(Math.abs(x - p.startX), FAR_DISTANCE);
  return p.damage + Math.floor(((p.damageFar - p.damage) * d) / FAR_DISTANCE);
}

export function addProjectileToHash(p: Projectile, h: Hasher): void {
  h.int(p.owner).int(p.weapon).int(p.x).int(p.y).int(p.vx).int(p.vy).int(p.wait).int(p.age);
  h.bool(p.leftOwner).bool(p.gravity).bool(p.windproof).int(p.bouncesLeft).int(p.startX);
  h.int(p.radius).int(p.damage).int(p.damageFar).string(p.terrain).int(p.boost);
  addStateToHash(p.st, h);
}

/** Bausteinzustand in die Prüfsumme, Schlüssel sortiert (unabhängig von der Einfügereihenfolge). */
export function addStateToHash(st: Record<string, number>, h: Hasher): void {
  const keys = Object.keys(st).sort();
  h.int(keys.length);
  for (const k of keys) h.string(k).int(st[k]!);
}

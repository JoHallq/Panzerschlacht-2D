/**
 * Speichern und Laden eines Matches (Welt plus Zugzustand) als JSON-fähiges Objekt.
 *
 * Nach dem Laden rechnet die Simulation mit denselben Eingaben exakt so weiter wie ohne Pause:
 * gleiche Prüfsumme (siehe tests/determinism.test.ts). Gespeichert wird alles, was in die
 * Prüfsumme eingeht, dazu die Anzeige-Listen (Explosionen, Wand-Aufleuchten, Schussspuren).
 *
 * Die Gelände-Maske ist zeilenweise lauflängenkodiert: [Wert, Anzahl, Wert, Anzahl, …] über die
 * ganze Maske. Hügel bestehen aus langen gleichen Strecken, so bleibt der Spielstand klein.
 */
import type { Effekt } from './bausteine';
import type { Explosion, Projectile } from './projectile';
import { Rng } from './rng';
import { FUEL_MAX, type Tank } from './tank';
import { Terrain } from './terrain';
import { kopiereBoss } from './boss';
import { kopiere, type Objekte } from './objekte';
import type { ModusZustand, SpielModus } from './modus';
import type { Lava } from './lava';
import { setzeUmgebung, type Umgebungsart } from './umgebung';
import type { WaffenPool } from './vorrat';
import { Match, type MatchState, type TurnMode } from './turn';
import { TICKS_PER_SECOND, World } from './world';

/** Steigt, wenn sich das Format ändert; ältere Spielstände werden dann abgelehnt. */
export const SAVE_VERSION = 11;

/** Ältere Versionen lassen sich noch laden: 8 ohne Tech-Tree-Werte, 9 ohne eigenen Waffen-Pool, 10 ohne Boss-Panzer. */
const SAVE_VERSIONEN_ALT = [8, 9, 10];

/** Gespeichertes Geschoss; trailIndex zeigt in die Schussspuren seines Besitzers (-1 = keine). */
export type SavedProjectile = Omit<Projectile, 'trail'> & { trail: number[]; trailIndex: number };

export interface MatchSave {
  version: number;
  match: MatchState & {
    turnSeconds: number;
    windMax: number;
    turnMode: TurnMode;
    roundLimit: number;
    modus: SpielModus;
    waffen: WaffenPool | null;
  };
  world: {
    seed: number;
    tick: number;
    rng: number;
    wind: number;
    shotsFired: number;
    /** Spielart-Zustand: Punkte, Juggernaut (2.12). */
    modus: ModusZustand;
    /** Map-Objekte: Bumper, Felder, Portale (2.9, 2.10, 2.13). */
    objekte: Objekte;
    /** Nur wenn nicht „normal“ bzw. mit Lava; ältere Stände haben beides nicht. */
    umgebung?: Umgebungsart;
    lava?: Lava;
    terrain: {
      width: number;
      height: number;
      version: number;
      settle: [number, number];
      mask: number[];
    };
    tanks: Tank[];
    projectiles: SavedProjectile[];
    effekte: Effekt[];
    explosions: Explosion[];
    wallFlashes: { side: number; y: number; tick: number }[];
    /** Schussspuren je Panzer: [Panzer-id, Spuren]. */
    trails: [number, number[][]][];
  };
}

/** Lauflängenkodierung: [Wert, Anzahl, Wert, Anzahl, …]. */
export function encodeRuns(data: Uint8Array): number[] {
  const out: number[] = [];
  let i = 0;
  while (i < data.length) {
    const v = data[i]!;
    let j = i + 1;
    while (j < data.length && data[j] === v) j++;
    out.push(v, j - i);
    i = j;
  }
  return out;
}

export function decodeRuns(runs: readonly number[], length: number): Uint8Array {
  const out = new Uint8Array(length);
  let i = 0;
  for (let k = 0; k + 1 < runs.length; k += 2) {
    const v = runs[k]!;
    const n = runs[k + 1]!;
    if (i + n > length) throw new RangeError('Spielstand: Gelände-Maske zu lang');
    out.fill(v, i, i + n);
    i += n;
  }
  if (i !== length) throw new RangeError('Spielstand: Gelände-Maske zu kurz');
  return out;
}

/** Panzer kopieren, auch Vorrat und Items (Listen werden nicht geteilt). */
function kopiereTank(t: Tank): Tank {
  // Stände der Version 8 kennen die Tech-Tree-Werte noch nicht: ohne Boni weiterspielen
  const ohneBoni: Partial<Tank> = {
    fuelMax: FUEL_MAX,
    critChance: 0,
    critFaktor: 100,
    chassisSpezial: 0,
  };
  return {
    ...(ohneBoni as Tank),
    ...t,
    waffen: [...t.waffen],
    ...(t.pool ? { pool: [...t.pool] } : {}),
    ...(t.boss ? { boss: kopiereBoss(t.boss) } : {}),
    items: [...t.items],
  };
}

export function saveMatch(m: Match): MatchSave {
  const w = m.world;
  const t = w.terrain;
  const trails = [...w.trails.entries()].map(
    ([id, list]) => [id, list.map((tr) => [...tr])] as [number, number[][]],
  );
  return {
    version: SAVE_VERSION,
    match: {
      ...m.state(),
      turnSeconds: m.turnTicks / TICKS_PER_SECOND,
      windMax: m.windMax,
      turnMode: m.turnMode,
      roundLimit: m.roundLimit,
      modus: m.modus,
      waffen: m.waffen,
    },
    world: {
      seed: w.seed,
      tick: w.tick,
      rng: w.rng.getState(),
      wind: w.wind,
      shotsFired: w.shotsFired,
      modus: { ...w.modus, punkte: [...w.modus.punkte] },
      objekte: kopiere(w.objekte),
      ...(w.umgebung !== 'normal' ? { umgebung: w.umgebung } : {}),
      ...(w.lava.ab > 0 ? { lava: { ...w.lava } } : {}),
      terrain: {
        width: t.width,
        height: t.height,
        version: t.version,
        settle: t.getSettleRange(),
        mask: encodeRuns(t.mask),
      },
      tanks: w.tanks.map(kopiereTank),
      projectiles: w.projectiles.map((p) => ({
        ...p,
        st: { ...p.st },
        trail: [...p.trail],
        trailIndex: w.trails.get(p.owner)?.indexOf(p.trail) ?? -1,
      })),
      effekte: w.effekte.map((e) => ({ ...e, st: { ...e.st } })),
      explosions: w.explosions.map((e) => ({ ...e })),
      wallFlashes: w.wallFlashes.map((f) => ({ ...f })),
      trails,
    },
  };
}

export function loadMatch(s: MatchSave): Match {
  if (s.version !== SAVE_VERSION && !SAVE_VERSIONEN_ALT.includes(s.version)) {
    throw new Error(`Spielstand: Version ${s.version} wird nicht unterstützt`);
  }
  const ws = s.world;
  const ts = ws.terrain;
  const terrain = new Terrain(ts.width, ts.height, decodeRuns(ts.mask, ts.width * ts.height));
  terrain.version = ts.version;
  terrain.setSettleRange(ts.settle[0], ts.settle[1]);

  const rng = new Rng(0);
  rng.setState(ws.rng);
  const world = new World(ws.seed, terrain, ws.tanks.map(kopiereTank), rng);
  world.tick = ws.tick;
  world.wind = ws.wind;
  world.shotsFired = ws.shotsFired;
  world.modus = { ...ws.modus, punkte: [...ws.modus.punkte] };
  world.objekte = kopiere(ws.objekte);
  setzeUmgebung(world, ws.umgebung ?? 'normal');
  if (ws.lava) world.lava = { ...ws.lava };
  world.explosions = ws.explosions.map((e) => ({ ...e }));
  world.wallFlashes = ws.wallFlashes.map((f) => ({ ...f }));
  for (const [id, list] of ws.trails)
    world.trails.set(
      id,
      list.map((tr) => [...tr]),
    );
  // Geschosse hängen ihre Flugbahn an dieselbe Liste wie die Schussspur des Besitzers
  world.effekte = ws.effekte.map((e) => ({ ...e, st: { ...e.st } }));
  world.projectiles = ws.projectiles.map(({ trailIndex, trail, ...rest }) => ({
    ...rest,
    st: { ...rest.st },
    trail: world.trails.get(rest.owner)?.[trailIndex] ?? [...trail],
  }));

  const { turnSeconds, windMax, turnMode, roundLimit, modus, waffen, ...state } = s.match;
  const optionen = {
    turnSeconds,
    windMax,
    turnMode,
    roundLimit,
    modus,
    waffen: waffen ?? undefined,
  };
  return new Match(world, optionen, state);
}

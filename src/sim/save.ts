/**
 * Speichern und Laden eines Matches (Welt plus Zugzustand) als JSON-fÃ¤higes Objekt.
 *
 * Nach dem Laden rechnet die Simulation mit denselben Eingaben exakt so weiter wie ohne Pause:
 * gleiche PrÃ¼fsumme (siehe tests/determinism.test.ts). Gespeichert wird alles, was in die
 * PrÃ¼fsumme eingeht, dazu die Anzeige-Listen (Explosionen, Wand-Aufleuchten, Schussspuren).
 *
 * Die GelÃ¤nde-Maske ist zeilenweise lauflÃ¤ngenkodiert: [Wert, Anzahl, Wert, Anzahl, â€¦] Ã¼ber die
 * ganze Maske. HÃ¼gel bestehen aus langen gleichen Strecken, so bleibt der Spielstand klein.
 */
import type { Explosion, Projectile } from './projectile';
import { Rng } from './rng';
import type { Tank } from './tank';
import { Terrain } from './terrain';
import { Match, type MatchState } from './turn';
import { TICKS_PER_SECOND, World } from './world';

/** Steigt, wenn sich das Format Ã¤ndert; Ã¤ltere SpielstÃ¤nde werden dann abgelehnt. */
export const SAVE_VERSION = 1;

/** Gespeichertes Geschoss; trailIndex zeigt in die Schussspuren seines Besitzers (-1 = keine). */
export type SavedProjectile = Omit<Projectile, 'trail'> & { trail: number[]; trailIndex: number };

export interface MatchSave {
  version: number;
  match: MatchState & { turnSeconds: number; windMax: number };
  world: {
    seed: number;
    tick: number;
    rng: number;
    wind: number;
    shotsFired: number;
    terrain: {
      width: number;
      height: number;
      version: number;
      settle: [number, number];
      mask: number[];
    };
    tanks: Tank[];
    projectiles: SavedProjectile[];
    explosions: Explosion[];
    wallFlashes: { side: number; y: number; tick: number }[];
    /** Schussspuren je Panzer: [Panzer-id, Spuren]. */
    trails: [number, number[][]][];
  };
}

/** LauflÃ¤ngenkodierung: [Wert, Anzahl, Wert, Anzahl, â€¦]. */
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
    if (i + n > length) throw new RangeError('Spielstand: GelÃ¤nde-Maske zu lang');
    out.fill(v, i, i + n);
    i += n;
  }
  if (i !== length) throw new RangeError('Spielstand: GelÃ¤nde-Maske zu kurz');
  return out;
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
    },
    world: {
      seed: w.seed,
      tick: w.tick,
      rng: w.rng.getState(),
      wind: w.wind,
      shotsFired: w.shotsFired,
      terrain: {
        width: t.width,
        height: t.height,
        version: t.version,
        settle: t.getSettleRange(),
        mask: encodeRuns(t.mask),
      },
      tanks: w.tanks.map((tank) => ({ ...tank })),
      projectiles: w.projectiles.map((p) => ({
        ...p,
        trail: [...p.trail],
        trailIndex: w.trails.get(p.owner)?.indexOf(p.trail) ?? -1,
      })),
      explosions: w.explosions.map((e) => ({ ...e })),
      wallFlashes: w.wallFlashes.map((f) => ({ ...f })),
      trails,
    },
  };
}

export function loadMatch(s: MatchSave): Match {
  if (s.version !== SAVE_VERSION) {
    throw new Error(`Spielstand: Version ${s.version} wird nicht unterstÃ¼tzt`);
  }
  const ws = s.world;
  const ts = ws.terrain;
  const terrain = new Terrain(ts.width, ts.height, decodeRuns(ts.mask, ts.width * ts.height));
  terrain.version = ts.version;
  terrain.setSettleRange(ts.settle[0], ts.settle[1]);

  const rng = new Rng(0);
  rng.setState(ws.rng);
  const world = new World(
    ws.seed,
    terrain,
    ws.tanks.map((t) => ({ ...t })),
    rng,
  );
  world.tick = ws.tick;
  world.wind = ws.wind;
  world.shotsFired = ws.shotsFired;
  world.explosions = ws.explosions.map((e) => ({ ...e }));
  world.wallFlashes = ws.wallFlashes.map((f) => ({ ...f }));
  for (const [id, list] of ws.trails)
    world.trails.set(
      id,
      list.map((tr) => [...tr]),
    );
  // Geschosse hÃ¤ngen ihre Flugbahn an dieselbe Liste wie die Schussspur des Besitzers
  world.projectiles = ws.projectiles.map(({ trailIndex, trail, ...rest }) => ({
    ...rest,
    trail: world.trails.get(rest.owner)?.[trailIndex] ?? [...trail],
  }));

  const { turnSeconds, windMax, ...state } = s.match;
  return new Match(world, { turnSeconds, windMax }, state);
}

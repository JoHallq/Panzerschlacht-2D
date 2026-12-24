/**
 * Regeln eines Matches aus seinen Optionen (turn.ts): Zugzeit, Wind, Zugsystem, Rundenlimit,
 * Waffen-Pool, Teams. Dazu die Reihenfolge der Teams im Zugsystem „einzeln“.
 */
import { STANDARD_PUNKTE_RUNDEN, type SpielModus } from './modus';
import { WIND_MAX } from './projectile';
import type { MatchOptions, TurnMode } from './matchTypen';
import type { Tank } from './tank';
import type { Umgebungsart } from './umgebung';
import type { WaffenPool } from './vorrat';
import { TICKS_PER_SECOND, type World } from './world';

export interface MatchRegeln {
  turnTicks: number;
  windMax: number;
  modus: SpielModus;
  waffen: WaffenPool | null;
  turnMode: TurnMode;
  roundLimit: number;
  teams: number[];
  ffa: boolean;
  umgebung: Umgebungsart;
  lavaAb: number;
}

/**
 * Juggernaut und Training ziehen einzeln; Punkte und Juggernaut brauchen ein Rundenlimit;
 * Training hat alle Waffen und kein Limit.
 */
export function matchRegeln(world: World, options: MatchOptions): MatchRegeln {
  const seconds = Math.min(40, Math.max(20, options.turnSeconds ?? 30));
  const modus = options.modus ?? 'normal';
  const training = modus === 'training';
  const limit = Math.max(0, options.roundLimit ?? 0);
  const teams = [...new Set(world.tanks.map((t) => t.team))].sort((a, b) => a - b);
  return {
    turnTicks: seconds * TICKS_PER_SECOND,
    // auf dem Mond weht kein Wind
    windMax: options.umgebung === 'mond' ? 0 : (options.windMax ?? WIND_MAX),
    umgebung: options.umgebung ?? 'normal',
    // im Punkte-Modus und Training verliert niemand Leben, also auch keine Lava
    lavaAb: modus === 'punkte' || training ? 0 : Math.max(0, options.lavaAb ?? 0),
    modus,
    waffen: training ? 'alle' : (options.waffen ?? null),
    turnMode: modus === 'juggernaut' || training ? 'einzeln' : (options.turnMode ?? 'einzeln'),
    roundLimit: training ? 0 : modus !== 'normal' && limit === 0 ? STANDARD_PUNKTE_RUNDEN : limit,
    teams,
    ffa: modus === 'juggernaut' || training || teams.length === world.tanks.length,
  };
}

/**
 * Das nächste Team nach dem des aktuellen Panzers, das noch lebende Panzer hat; darin der nächste
 * nach dem, der zuletzt dran war.
 */
export function naechstesTeam(
  world: World,
  teams: readonly number[],
  current: number,
  lastOfTeam: ReadonlyMap<number, number>,
): Tank | undefined {
  const start = teams.indexOf(world.tank(current)!.team);
  for (let k = 1; k <= teams.length; k++) {
    const tm = teams[(start + k) % teams.length]!;
    const members = world.tanks.filter((t) => t.hp > 0 && t.team === tm);
    if (members.length === 0) continue;
    const last = lastOfTeam.get(tm) ?? -1;
    return members.find((t) => t.id > last) ?? members[0];
  }
  return undefined;
}

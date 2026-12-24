/**
 * Das Match einer Mission: feste Map, eigener Pool für den Menschen, und die Gegner ziehen nur
 * Waffen bis zur Stufe des Gebiets (gegnerStufe). So wachsen ihre Waffen mit denen des Spielers mit.
 */
import type { TankBoni } from '../sim/techtree';
import type { Match } from '../sim/turn';
import { WEAPONS } from '../sim/weapons';
import { matchAusTeams, teamsDerPanzer } from '../ui/einstellungen';
import { GEBIETE, type Mission } from './missionen';

/** Alle Waffen bis zur Stufe des Gebiets. */
export function gegnerPool(m: Mission): number[] {
  const max = GEBIETE[m.gebiet]!.gegnerStufe;
  return WEAPONS.filter((w) => w.stufe <= max).map((w) => w.id);
}

export function matchDerMission(m: Mission, boni: TankBoni, pool: readonly number[]): Match {
  const e = m.einstellungen;
  // Verbündete (Team 0) ziehen weiter aus allen Waffen
  const pools = e.bots.map((b) => (b.team === 0 ? undefined : gegnerPool(m)));
  const leben = e.bots.map((b) => (b.team === 0 ? undefined : m.gegnerLeben));
  // die Map ist fest, der Wurf hat keine Bedeutung
  return matchAusTeams(
    e,
    teamsDerPanzer(e),
    1,
    [boni],
    [pool, ...pools],
    [undefined, m.boss],
    [undefined, ...leben],
  );
}

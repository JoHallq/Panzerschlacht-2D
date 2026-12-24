/**
 * Baut die Offline-Matches der App: das schnelle 1 gegen 1, das eigene Match und die Missionen.
 * Tech-Tree-Boni und der eigene Waffen-Pool kommen immer frisch aus dem gemeinsamen Profil.
 */
import type { Mission } from '../karriere/missionen';
import { matchDerMission } from '../karriere/missionsMatch';
import { aktuellesProfil } from '../profil/aktuell';
import { poolDesProfils } from '../profil/forschung';
import { SEED_MAX } from '../sim/maps';
import { startColumns } from '../sim/setup';
import { KEINE_BONI } from '../sim/techtree';
import { Match } from '../sim/turn';
import { codeAus, matchAus, speichereEinstellungen, type Einstellungen } from './einstellungen';
import { rohreAusrichten } from './spieler';

export function zufallsSeed(): number {
  return Math.floor(Math.random() * 0x7fffffff);
}

/**
 * Schnelles 1 gegen 1: du links, der Bot rechts, ohne Wind. Deine
 * Tech-Tree-Boni und dein Pool gelten auch hier, der Bot hat die Grundwerte. Gleicher seed =
 * gleiche Map.
 */
export function schnellesMatch(seed: number = zufallsSeed()): Match {
  const [links, rechts] = startColumns(2);
  return rohreAusrichten(
    Match.create(
      seed,
      [
        { team: 0, col: links!, boni: aktuellesProfil().techtree, pool: poolDesProfils() },
        { team: 1, col: rechts!, boni: KEINE_BONI },
      ],
      // 12 gezogene Einmal-Waffen und je ein Item zum Start (2.8, 2.11)
      { windMax: 0, waffen: 'eigen', items: true },
    ),
  );
}

/** Eigenes Match; der Code der gespielten Map bleibt im Game Creator zum Weitergeben stehen. */
export function eigenesMatch(e: Einstellungen): Match {
  const wurf = 1 + Math.floor(Math.random() * SEED_MAX);
  e.letzterCode = codeAus(e, wurf);
  speichereEinstellungen(e);
  return rohreAusrichten(matchAus(e, wurf, aktuellesProfil().techtree, poolDesProfils()));
}

/** Mission der Karriere: feste Map (wurf ohne Bedeutung). */
export function missionsMatch(m: Mission): Match {
  return rohreAusrichten(matchDerMission(m, aktuellesProfil().techtree, poolDesProfils()));
}

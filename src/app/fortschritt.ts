/**
 * Fortschritt aus einem Match (4.2): Panzer-XP 1:1 zum ausgeteilten Schaden, Waffen-XP 1:1 zum
 * Schaden je Waffe, 1 Münze je Runde mit Schaden. XP-Multiplikator: −3 % je ausgeschlossene Waffe,
 * höchstens −50 %; im Training 0 (weder XP noch Münzen). Wird am Matchende nur für den eigenen
 * Panzer ins Profil geschrieben. Liegt außerhalb von sim/ und rechnet nur aus der Statistik.
 */
import { ausgeschlossenGehabt, schalteFrei } from '../profil/forschung';
import { levelVon } from '../profil/level';
import type { Profil } from '../profil/profil';
import type { Match } from '../sim/turn';
import type { Statistik } from './statistik';

/** Abzug je ausgeschlossener Waffe in Prozent und der größte Abzug. */
export const ABZUG_JE_WAFFE = 3;
export const ABZUG_MAX = 50;

export interface FortschrittErgebnis {
  xp: number;
  muenzen: number;
  /** Darin enthaltene Bonus-XP der Trickshots (4.7). */
  trickXp: number;
  /** Waffen-XP der benutzten Waffen, die meisten zuerst. */
  waffen: { id: number; xp: number }[];
  levelVorher: number;
  levelNachher: number;
  /** Waffen, die durch dieses Match neu freigeschaltet wurden (erst nach verbuche gefüllt). */
  neu: number[];
}

/** XP-Faktor in Prozent (0 bis 100): im Training 0, sonst 100 minus Abzug für ausgeschlossene Waffen. */
export function xpProzent(modus: Match['modus'], ausgeschlossen: number): number {
  if (modus === 'training') return 0;
  return 100 - Math.min(ABZUG_MAX, ABZUG_JE_WAFFE * ausgeschlossen);
}

/** Rechnet den Fortschritt des Panzers `id` aus, ohne das Profil zu ändern. */
export function berechneFortschritt(
  statistik: Statistik,
  modus: Match['modus'],
  id: number,
  profil: Profil,
): FortschrittErgebnis {
  const prozent = xpProzent(modus, ausgeschlossenGehabt(profil).length);
  const mal = (n: number): number => Math.floor((n * prozent) / 100);
  const waffen = [...(statistik.waffenSchaden.get(id) ?? [])]
    .map(([waffe, schaden]) => ({ id: waffe, xp: mal(schaden) }))
    .filter((w) => w.xp > 0)
    .sort((a, b) => b.xp - a.xp || a.id - b.id);
  const trickXp = mal(statistik.trickXp.get(id) ?? 0);
  const xp = mal(statistik.von(id).ausgeteilt) + trickXp;
  return {
    xp,
    trickXp,
    muenzen: modus === 'training' ? 0 : (statistik.schadensRunden.get(id)?.size ?? 0),
    waffen,
    levelVorher: levelVon(profil.xp),
    levelNachher: levelVon(profil.xp + xp),
    neu: [],
  };
}

/** Schreibt das Ergebnis ins Profil und schaltet Stufen frei (e.neu; der Aufrufer speichert). */
export function verbuche(profil: Profil, e: FortschrittErgebnis): void {
  profil.xp += e.xp;
  profil.muenzen += e.muenzen;
  for (const w of e.waffen) profil.waffenXp[w.id] = (profil.waffenXp[w.id] ?? 0) + w.xp;
  e.neu = schalteFrei(profil);
}

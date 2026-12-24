/**
 * Sterne, Münzen und Freischaltung der Karriere (4.6). Reine Rechnung auf dem Profil und dem
 * Ergebnis eines Matches, ohne Zeichnen. Münzen gibt es nur beim ersten Erreichen eines Sterns.
 */
import type { Profil } from '../profil/profil';
import type { Match } from '../sim/turn';
import {
  GEBIETE,
  MISSIONEN,
  MUENZEN_JE_STERN,
  STERNE_FUER_GEBIET,
  missionenImGebiet,
  type Mission,
} from './missionen';

/** Was ein Match für die Sterne hergibt. */
export interface MissionsLauf {
  gewonnen: boolean;
  /** Leben des eigenen Panzers am Ende, 0 bis 1. */
  lebenAnteil: number;
  runden: number;
  /** Nur im Punkte-Modus: Punkte des eigenen Teams und des besten gegnerischen Teams. */
  punkte?: { eigene: number; beste: number };
}

export interface MissionsErgebnis {
  missionId: string;
  /** Sterne dieses Matches (0 = verloren) und die besten bisherigen. */
  sterne: number;
  vorher: number;
  /** Münzen für neu erreichte Sterne. */
  muenzen: number;
}

/**
 * Sterne eines Matches: 1 = gewonnen, 2 = gewonnen mit mindestens halben Leben, 3 = gewonnen in
 * höchstens `runden3` Runden. Im Punkte-Modus sinken die Leben nie: dort zählt der Vorsprung
 * (2 Sterne ab 1,5-fach, 3 Sterne ab 2-fach so viele Punkte wie das beste gegnerische Team).
 */
export function sterneBerechnen(m: Mission, l: MissionsLauf): number {
  if (!l.gewonnen) return 0;
  if (m.einstellungen.spielart === 'punkte') {
    const p = l.punkte ?? { eigene: 0, beste: 0 };
    if (p.eigene * 2 >= p.beste * 4) return 3;
    return p.eigene * 2 >= p.beste * 3 ? 2 : 1;
  }
  if (l.runden <= m.runden3) return 3;
  return l.lebenAnteil >= 0.5 ? 2 : 1;
}

/** Liest aus dem beendeten Match, was für die Sterne zählt (aufgegeben = verloren). */
export function laufAusMatch(match: Match, lokal: number, aufgegeben: boolean): MissionsLauf {
  const ich = match.world.tank(lokal)!;
  const gewonnen = !aufgegeben && match.phase === 'over' && match.winner === ich.team;
  const punkte = match.world.modus.punkte;
  let eigene = 0;
  const teams = new Map<number, number>();
  for (const t of match.world.tanks) {
    const p = punkte[t.id] ?? 0;
    if (t.team === ich.team) eigene += p;
    else teams.set(t.team, (teams.get(t.team) ?? 0) + p);
  }
  return {
    gewonnen,
    lebenAnteil: ich.maxHp > 0 ? Math.max(0, ich.hp) / ich.maxHp : 0,
    runden: match.round,
    punkte: { eigene, beste: Math.max(0, ...teams.values()) },
  };
}

/** Münzen der Sterne `von + 1` bis `bis` in diesem Gebiet; Boss-Missionen zahlen das Doppelte. */
export function muenzenFuer(m: Mission, von: number, bis: number): number {
  const faktor = GEBIETE[m.gebiet]!.muenzenFaktor10;
  let summe = 0;
  for (let s = von; s < bis; s++) summe += Math.round((MUENZEN_JE_STERN[s]! * faktor) / 10);
  return m.boss ? summe * 2 : summe;
}

/** Verbucht ein Match im Profil (der Aufrufer speichert): beste Sterne und Münzen beim ersten Mal. */
export function verbucheMission(profil: Profil, m: Mission, l: MissionsLauf): MissionsErgebnis {
  const sterne = sterneBerechnen(m, l);
  const vorher = profil.karriere[m.id] ?? 0;
  let muenzen = 0;
  if (sterne > vorher) {
    muenzen = muenzenFuer(m, vorher, sterne);
    profil.karriere[m.id] = sterne;
    profil.muenzen += muenzen;
  }
  return { missionId: m.id, sterne, vorher, muenzen };
}

export function sterneVon(profil: Profil, m: Mission): number {
  return profil.karriere[m.id] ?? 0;
}

/** Summe der Sterne in einem Gebiet. */
export function sterneImGebiet(profil: Profil, g: number): number {
  return missionenImGebiet(g).reduce((s, m) => s + sterneVon(profil, m), 0);
}

/** Ein Gebiet ist offen: das erste immer, jedes weitere mit 8 Sternen im vorigen. */
export function gebietOffen(profil: Profil, g: number): boolean {
  return g <= 0 || sterneImGebiet(profil, g - 1) >= STERNE_FUER_GEBIET;
}

/** Spielbar: im offenen Gebiet die erste Mission und jede weitere nach mindestens 1 Stern in der vorigen. */
export function missionOffen(profil: Profil, m: Mission): boolean {
  if (!gebietOffen(profil, m.gebiet)) return false;
  if (m.nr === 0) return true;
  const vorige = MISSIONEN.find((x) => x.gebiet === m.gebiet && x.nr === m.nr - 1);
  return !vorige || sterneVon(profil, vorige) >= 1;
}

/** Die Mission, die man als Nächstes spielen will: die erste offene ohne Stern, sonst ohne 3 Sterne, sonst die letzte offene. */
export function naechsteMission(profil: Profil): Mission {
  const offen = MISSIONEN.filter((m) => missionOffen(profil, m));
  return (
    offen.find((m) => sterneVon(profil, m) === 0) ??
    offen.find((m) => sterneVon(profil, m) < 3) ??
    offen[offen.length - 1]!
  );
}

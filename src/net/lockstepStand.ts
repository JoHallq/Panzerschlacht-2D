/**
 * Lockstep: Wiedereinstieg (3.5). Der Host hält den Spielstand vom letzten Rundenanfang und alle
 * seither gerechneten Eingaben vor. Kommt ein Gast nach einer Trennung wieder, schickt er beides;
 * der Gast lädt den Stand und rechnet das Log nach, bis er aufgeholt hat.
 */
import { saveMatch, type MatchSave } from '../sim/save';
import type { Match } from '../sim/turn';
import type { Input } from '../sim/world';
import { eingabeMoeglich } from './lockstepPruefen';
import type { NetzNachricht } from './protokoll';

export type StandNachricht = Extract<NetzNachricht, { art: 'stand' }>;

/** So viele Ticks rechnet ein Wiedereinsteiger je takt() nach. */
export const NACHHOL_SCHRITTE = 120;
/** Mehr Ticks im Log sind unmöglich (ein Rundenanfang liegt nie so weit zurück): Abbruch. */
const MAX_LOG = 60 * 60 * 60;

/** Spielstand am Rundenanfang plus Eingaben seither. */
export class StandLog {
  tick = 0;
  save: MatchSave | null = null;
  log: Input[][] = [];

  /** Neuer Haltepunkt: der Stand des Matches jetzt, zum Tick tick. */
  setze(m: Match, tick: number): void {
    this.save = saveMatch(m);
    this.tick = tick;
    this.log = [];
  }

  /** Die in einem Tick gerechneten Eingaben merken. */
  buche(alle: readonly Input[]): void {
    this.log.push(alle.map((i) => ({ ...i })));
  }
}

/** Ist der Stand eine Nachricht, die ein richtiger Host schicken kann? */
export function standMoeglich(n: StandNachricht, tankIds: ReadonlySet<number>): boolean {
  const ganz = (x: unknown): boolean => typeof x === 'number' && Number.isInteger(x) && x >= 0;
  if (!ganz(n.tick) || !Array.isArray(n.log) || n.log.length > MAX_LOG) return false;
  if (!Array.isArray(n.vorab) || !Array.isArray(n.aufgaben)) return false;
  const gut = (i: unknown): boolean => {
    const id = (i as { tankId?: number } | null)?.tankId;
    return id !== undefined && tankIds.has(id) && eingabeMoeglich(i, id);
  };
  return (
    n.log.every((tick) => Array.isArray(tick) && tick.every(gut)) &&
    n.vorab.every(
      (v) => ganz(v.tick) && tankIds.has(v.tankId) && (v.input === null || gut(v.input)),
    ) &&
    n.aufgaben.every((a) => ganz(a.tick) && tankIds.has(a.tankId))
  );
}

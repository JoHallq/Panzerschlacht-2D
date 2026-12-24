/**
 * Typen des Zugablaufs (turn.ts): Optionen eines Matches und der gespeicherte Zugzustand.
 */
import type { SpielModus } from './modus';
import type { ObjekteOptionen } from './objekte';
import type { MapParams } from './terrain';
import type { Umgebungsart } from './umgebung';
import type { WaffenPool } from './vorrat';

export type Phase = 'plan' | 'resolve' | 'over';
export type TurnMode = 'einzeln' | 'gleichzeitig';

export interface MatchOptions {
  /** Zeit zum Fahren und Zielen, 20 bis 40 Sekunden. */
  turnSeconds?: number;
  /** Höchste Windstärke, 0 = kein Wind. */
  windMax?: number;
  /** Rundenlimit: nach so vielen Runden ist Schluss, 0 = ohne Limit (2.3). */
  roundLimit?: number;
  /** Zugsystem, Standard „einzeln“. */
  turnMode?: TurnMode;
  /**
   * Spielart (2.12): normal, Punkte-Modus, Juggernaut oder Training. Punkte und Juggernaut spielen
   * mit Rundenlimit; Training ohne Limit, nur mit Panzer 0 am Zug und mit allen Waffen.
   */
  modus?: SpielModus;
  /** Normal, Mond (halbe Schwerkraft, kein Wind) oder Nacht (nur Anzeige). */
  umgebung?: Umgebungsart;
  /** Ab dieser Runde steigt die Lava (sim/lava.ts), 0 oder ohne Angabe = nie. */
  lavaAb?: number;
  /** Map-Parameter (2.15); ohne den alten Zufalls-Generator und ohne Startplatz-Korrektur. */
  map?: MapParams;
  /** Map-Objekte (2.9, 2.10, 2.13): Bumper, x2-/x3-Felder, Portale. Ohne Angabe keine. */
  objekte?: Partial<ObjekteOptionen>;
  /**
   * Waffen-Pool (2.8): Eigener Pool, Ganzer Pool (je 12 gezogene Einmal-Waffen) oder Alle Waffen
   * (unbegrenzt). Ohne Angabe wird nichts gezogen und jeder Panzer darf jede Waffe (Tests).
   */
  waffen?: WaffenPool;
  /** Jeder Panzer startet mit je einem Stück von jedem Item (2.11, bis es Kisten gibt). */
  items?: boolean;
}

/** Ein eingeloggter Schuss im Zugsystem „gleichzeitig“. */
export interface LockedShot {
  tankId: number;
  angle: number;
  power: number;
  weapon: number;
}

/** Zugzustand eines Matches zum Speichern; die Welt wird getrennt gespeichert. */
export interface MatchState {
  phase: Phase;
  current: number;
  active: number[];
  round: number;
  turn: number;
  timer: number;
  quietTicks: number;
  winner: number;
  hadTurn: number[];
  /** Je Team der Panzer, der zuletzt dran war: [team, id]. */
  lastOfTeam: [number, number][];
  locked: LockedShot[];
  /** Juggernaut: Jäger-Züge seit dem letzten Zug des Juggernauts und der zuletzt dran gewesene Jäger. */
  jaegerZuege: number;
  lastJaeger: number;
}

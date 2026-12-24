/**
 * Typen der Welt (world.ts): Eingaben, Startaufstellung, Verursacher und Beobachter.
 */
import type { BossEreignis, BossInfo, BossSetup } from './bossTypen';
import type { KistenInhalt } from './kisten';
import type { Tank } from './tank';
import type { TrickArt } from './trickshot';

/** Eingabe eines Spielers für einen Tick. Andere Eingaben gibt es nicht. */
export interface Input {
  tankId: number;
  /** -1 links, 0 stehen, 1 rechts. */
  move: number;
  /** Zielwinkel in Zehntelgrad, 0 bis 3599. */
  angle: number;
  /** Kraft 0 bis 100. */
  power: number;
  /** Gewählte Waffe (Index in WEAPONS). */
  weaponId?: number;
  /** Schuss bestätigen: feuert mit Winkel und Kraft dieses Ticks. */
  confirm?: boolean;
  /** Item benutzen (Index in ITEM_ARTEN, 2.11); der Sprung braucht dazu den Zielpunkt in Pixeln. */
  item?: number;
  itemX?: number;
  itemY?: number;
  /** Aufgeben: der Panzer ist sofort zerstört, auch wenn er nicht dran ist (3.5). */
  aufgeben?: boolean;
}

export interface TankSetup {
  team: number;
  /** Startspalte in Pixeln. */
  col: number;
  /** Höchste Leben, Standard 200 (Game Creator: ×1 bis ×4). */
  hp?: number;
  /** Tech-Tree-Punkte (4.4); fehlt = keine Boni. */
  boni?: TankBoni;
  /** Eigener Waffen-Pool (erlaubte Waffen-ids, Forschung); fehlt = alle Waffen. */
  pool?: number[];
  /** Boss-Panzer der Karriere (sim/boss.ts); fehlt = normaler Panzer. */
  boss?: BossSetup;
}

/** Tech-Tree-Punkte je Ast, 0 bis 25 (Wirkung siehe sim/techtree.ts). */
export interface TankBoni {
  chassis: number;
  ketten: number;
  waffe: number;
}

/**
 * Wer eine Explosion verursacht hat: ein Geschoss von shooter oder die Explosion des zerstörten
 * Panzers wreck oder die steigende Lava (sim/lava.ts). Nur für Beobachter (Statistik), geht nicht
 * in die Prüfsumme.
 */
export type Cause = { shooter: number; weapon?: number } | { wreck: number } | { lava: true };

/** Beobachtet, was in der Welt passiert. Nur für die Anzeige, nicht Teil des Zustands. */
export interface WorldObserver {
  shot?(tankId: number): void;
  /** Der Panzer target hat durch die Explosion loss Leben plus Rüstung verloren. */
  damage?(cause: Cause, target: Tank, loss: number, krit?: boolean): void;
  /** Der Panzer hat eine Kiste geholt. */
  kiste?(tankId: number, inhalt: readonly KistenInhalt[]): void;
  /** Trickshot (4.7): Treffer mit Schaden loss auf den Gegner target; arten siehe sim/trickshot.ts. */
  trickshot?(shooter: number, arten: readonly TrickArt[], target: Tank, loss: number): void;
  /** Bei einem Boss ist etwas passiert; ziel: der betroffene Panzer (bei 'frost' und 'heilung'). */
  boss?(bossId: number, ereignis: BossEreignis, ziel?: Tank, info?: BossInfo): void;
}

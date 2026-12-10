/** Lockstep: Konstanten und Typen (lockstep.ts re-exportiert sie). */
import type { Match } from '../sim/turn';
import type { Input } from '../sim/world';

/**
 * So viele Ticks liegen zwischen Tastendruck und Wirkung (10 = 1/6 s). Reicht für zwei Wege über
 * den Host plus das Sammeln der Eingaben (SENDE_ALLE).
 */
export const VERZOEGERUNG = 10;
/** Eigene Eingaben werden gesammelt und alle so viele Ticks in einer Nachricht verschickt. */
export const SENDE_ALLE = 4;
/** Wie lange ein Mensch weg sein darf, bevor er aufgibt: 30 Sekunden in takt()-Aufrufen. */
export const GETRENNT_TAKTE = 30 * 60;
/** So viele Ticks darf takt() beim Aufholen höchstens rechnen. */
export const MAX_SCHRITTE = 4;
/** So viele Ticks Rückstand merkt sich takt() höchstens (danach wird aufgegeben, ihn aufzuholen). */
export const MAX_RUECKSTAND = 30;
/** Eine fremde Eingabe darf höchstens so weit vor dem eigenen Tick liegen (sonst unmöglich). */
export const MAX_VORSPRUNG = 2 * VERZOEGERUNG + 2;
/** So viele Ticks hält Lockstep ausgeführte Eingaben vor (für Doppelte und Wiederverbinden). */
export const VERLAUF = 30;
/** Ab so vielen takt()-Aufrufen Trennung bekommt ein Wiederkehrer den Spielstand (2 s). */
export const STAND_AB_TAKTE = 120;

export type LockstepZustand = 'laeuft' | 'wartet' | 'beendet' | 'abgebrochen';

export interface LockstepMensch {
  tankId: number;
  peer: string;
}

export type BotEingaben = (m: Match) => Input[];

export interface LockstepOptionen {
  /** Bot-Panzer, die nur der Host rechnet (leer: `bots` läuft wie früher bei jedem). */
  botIds?: readonly number[];
  /** Gast: der Host darf bis zu 30 s weg sein, ohne dass sofort abgebrochen wird. */
  hostGnade?: boolean;
}

/** Eingabe ohne die Teile, die nur einmal wirken sollen. */
export function dauerAnteil(i: Input | null): Input | null {
  if (!i) return i;
  const rest = { ...i };
  delete rest.confirm;
  delete rest.item;
  delete rest.itemX;
  delete rest.itemY;
  return rest;
}

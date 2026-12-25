/**
 * Nachrichten im Multiplayer (Etappe 3). Alle Teile (Verbindung, Lockstep, Lobby) reden nur über
 * diese Typen und über das Transport-Interface (transport.ts) miteinander.
 *
 * Aufbau: Stern um den Host. Gäste sind nur mit dem Host verbunden; was ein Gast an „alle“
 * schickt, reicht der Transport des Hosts an die anderen Gäste weiter. Für jeden sieht es so aus,
 * als wären alle mit allen verbunden (von = ursprünglicher Absender).
 */
import type { BotLevel } from '../bot/bot';
import type { Aussehen } from '../profil/profil';
import type { MatchSave } from '../sim/save';
import { SAVE_VERSION } from '../sim/save';
import type { Input, TankBoni } from '../sim/world';
import type { Einstellungen } from '../ui/einstellungen';
import type { EingabeReihe } from './lockstepDraht';

/** Protokoll-Version; zusammen mit SAVE_VERSION muss sie beim Verbinden übereinstimmen (3.4). */
export const PROTOKOLL = 16;
export const NETZ_VERSION = `${PROTOKOLL}.${SAVE_VERSION}`;

/** Ein Platz in Lobby und Match: Panzer-id, wer ihn spielt. */
export interface Platz {
  tankId: number;
  team: number;
  art: 'mensch' | 'bot';
  /** Peer-id des Menschen (nur bei art 'mensch'). */
  peer?: string;
  name: string;
  /** Bot-Stufe (nur bei art 'bot'). */
  stufe?: BotLevel;
  /** Aussehen aus der Garage (nur Anzeige, nicht in der Simulation); fehlt = Standard. */
  aussehen?: Aussehen;
  /** Tech-Tree-Punkte des Menschen (4.4); der Host prüft sie. Bots haben keine. */
  techtree?: TankBoni;
  /** Eigener Waffen-Pool des Menschen (4.3, erlaubte Waffen-ids); der Host prüft ihn. Fehlt = alle Waffen. */
  pool?: number[];
}

/** Lobby, wie der Host sie verwaltet und an alle schickt (3.2). */
export interface LobbyZustand {
  code: string;
  einstellungen: Einstellungen;
  plaetze: Platz[];
  /** Peer-ids der Menschen, die „bereit“ gedrückt haben. */
  bereit: string[];
}

/** Alles, was jeder braucht, um dasselbe Match zu bauen (wurf wie bei matchAus). */
export interface StartDaten {
  einstellungen: Einstellungen;
  wurf: number;
  plaetze: Platz[];
}

export type AbbruchGrund =
  'version' | 'voll' | 'laeuft' | 'pruefsumme' | 'eingabe' | 'getrennt' | 'host-weg';

export type NetzNachricht =
  /** Erste Nachricht nach dem Verbinden, in beide Richtungen. */
  | { art: 'hallo'; version: string; name: string }
  /** Host lehnt den Gast ab (falsche Version, voll, Match läuft schon). */
  | { art: 'abgelehnt'; grund: AbbruchGrund }
  /** Host → alle: neuer Lobby-Zustand. */
  | { art: 'lobby'; lobby: LobbyZustand }
  /** Gast → Host: Wunsch in der Lobby. */
  | {
      art: 'lobbyWunsch';
      wunsch: {
        bereit?: boolean;
        team?: number;
        name?: string;
        aussehen?: Aussehen;
        techtree?: TankBoni;
        pool?: number[];
      };
    }
  /** Host → alle: das Match beginnt. */
  | { art: 'start'; start: StartDaten }
  /** Eingaben eigener Panzer für mehrere Ticks, kompakt (lockstepDraht.ts). */
  | { art: 'eingaben'; r: EingabeReihe[] }
  /** Prüfsumme am Ende einer Runde (3.3). */
  | { art: 'pruefsumme'; runde: number; tick: number; hash: number; ende?: boolean }
  /** Host → alle: dieser Panzer gibt ab diesem Tick auf (getrennt oder freiwillig, 3.5). */
  | { art: 'aufgabe'; tankId: number; tick: number }
  /** Chat-Nachricht (chat.ts); wer schreibt, ergibt sich aus dem Absender. */
  | { art: 'chat'; text: string }
  /** Vom Host: Das Match ist für den Empfänger vorbei. Von einem Gast: Er steigt aus, die anderen spielen weiter. */
  | { art: 'abbruch'; grund: AbbruchGrund }
  /**
   * Host → Wiederkehrer: Spielstand zum Wiedereinstieg (3.5). stand gilt für den Tick tick (Rundenanfang),
   * log sind alle seither gerechneten Eingaben je Tick (Index 0 = Tick tick), vorab die schon bekannten
   * Eingaben für spätere Ticks, aufgaben die bisherigen Aufgaben (Panzer, ab Tick).
   */
  | {
      art: 'stand';
      tick: number;
      stand: MatchSave;
      log: Input[][];
      vorab: { tick: number; tankId: number; input: Input | null }[];
      aufgaben: { tankId: number; tick: number }[];
    };

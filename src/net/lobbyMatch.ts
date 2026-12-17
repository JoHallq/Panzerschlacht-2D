/**
 * Aus den Startdaten der Lobby das Match bauen (gleich auf allen Browsern) und festlegen, wer
 * welchen Panzer steuert.
 */
import type { BotLevel } from '../bot/bot';
import type { Aussehen } from '../profil/profil';
import { botAussehen, bereinigeAussehen } from '../render/aussehen';
import type { Match } from '../sim/turn';
import { matchAusTeams } from '../ui/einstellungen';
import { rohreAusrichten } from '../ui/spieler';
import { teamsAusPlaetzen } from './lobbyGemeinsam';
import type { StartDaten } from './protokoll';

/** Wer steuert einen Panzer auf diesem Browser. */
export interface SteuererPlan {
  tankId: number;
  art: 'lokal' | 'fern' | 'bot';
  stufe?: BotLevel;
}

export interface OnlineMatch {
  match: Match;
  /** Panzer-id, die dieser Browser steuert. */
  lokal: number;
  steuerer: SteuererPlan[];
  /** Namen der Menschen (Lobby) je Panzer. */
  namen: Map<number, string>;
  /** Aussehen je Panzer (Garage): Menschen aus ihrem Platz (begrenzt), Bots nach id. Nur Anzeige. */
  aussehen: Map<number, Aussehen>;
}

/**
 * Baut aus den Startdaten das Match (gleich auf allen Browsern, auch die Rohr-Ausrichtung) und
 * sagt, wer welchen Panzer steuert: der eigene Mensch lokal, die anderen Menschen fern, Bots mit Stufe.
 */
export function baueMatch(start: StartDaten, peer: string): OnlineMatch {
  const lokal = start.plaetze.find((p) => p.peer === peer)?.tankId;
  if (lokal === undefined) throw new Error('Kein Platz für diesen Peer im Match');
  const match = rohreAusrichten(
    matchAusTeams(
      start.einstellungen,
      teamsAusPlaetzen(start.einstellungen, start.plaetze),
      start.wurf,
      start.plaetze.map((p) => (p.art === 'mensch' ? p.techtree : undefined)),
      start.plaetze.map((p) => (p.art === 'mensch' ? p.pool : undefined)),
    ),
  );
  const namen = new Map<number, string>();
  const aussehen = new Map<number, Aussehen>();
  const steuerer = start.plaetze.map((p): SteuererPlan => {
    aussehen.set(p.tankId, p.art === 'bot' ? botAussehen(p.tankId) : bereinigeAussehen(p.aussehen));
    if (p.art === 'bot') return { tankId: p.tankId, art: 'bot', stufe: p.stufe ?? 'mittel' };
    namen.set(p.tankId, p.name);
    return { tankId: p.tankId, art: p.tankId === lokal ? 'lokal' : 'fern' };
  });
  return { match, lokal, steuerer, namen, aussehen };
}

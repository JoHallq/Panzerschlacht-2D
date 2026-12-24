/**
 * Bildschirm „Lobby“ (3.2), Layout als reine Funktion. Links die Einstellungen wie im Game Creator
 * (der Host darf ändern, der Gast sieht sie nur), rechts die Teilnehmer, oben der Match-Code,
 * unten BEREIT (Gast) oder STARTEN (Host) und ZURÜCK. Alles in Welteinheiten (1600 × 900).
 */
import { CREATOR_TEXTE } from '../i18n/creator';
import { LOBBY_TEXTE as T } from '../i18n/online';
import { startProblem, MAX_PLAETZE } from '../net/lobby';
import type { LobbyZustand } from '../net/protokoll';
import { istFfa } from '../ui/einstellungen';
import { RECHTS, einstellungsZeilen, type WertZeile } from './creatorLayout';
import type { Knopf } from './menu';
import type { Feld } from './panelLayout';
import { PANZER_FARBEN } from './tank';

const OBEN = 180;
const SCHRITT = 50;
const ZEILE_H = 44;
const PFEIL = 40;

export interface LobbyZeile {
  tankId: number;
  y: number;
  name: string;
  /** Farbe des Kästchens: du, dein Team, Gegner. */
  farbe: string;
  mensch: boolean;
  /** Der Host (Panzer 0). */
  host: boolean;
  /** Das bist du. */
  ich: boolean;
  /** Teamname, null im Alle-gegen-alle. */
  team: string | null;
  teamFeld: Feld;
  /** Bot-Stufe (nur Bots) oder Bereit-Text (Menschen). */
  status: string;
  statusFeld: Feld;
  /** Mensch ist bereit (Häkchen). */
  bereit: boolean;
}

export interface LobbyLayout {
  knoepfe: Knopf[];
  zeilen: WertZeile[];
  teilnehmer: LobbyZeile[];
  hinweis: string | null;
  /** Hauptknopf (BEREIT oder STARTEN) ist benutzbar. */
  hauptAktiv: boolean;
  /** Hauptknopf ist gedrückt (Gast ist bereit). */
  hauptAn: boolean;
}

function pfeile(id: string, x: number, y: number, wertB: number): Knopf[] {
  const f = (i: string, px: number, text: string): Knopf => ({
    id: i,
    feld: { x: px, y, b: PFEIL, h: ZEILE_H },
    text,
  });
  return [f(`${id}:-`, x, '‹'), f(`${id}:+`, x + PFEIL + wertB + 8, '›')];
}

export function lobbyLayout(z: LobbyZustand, ich: string, istHost: boolean): LobbyLayout {
  const e = z.einstellungen;
  const { zeilen, knoepfe } = einstellungsZeilen(e, !istHost);
  const ffa = istFfa(e);
  const meinPlatz = z.plaetze.find((p) => p.peer === ich);
  const meinTeam = meinPlatz?.team ?? 0;
  const tx = RECHTS + 200;
  const sx = tx + 2 * PFEIL + 100 + 8 + 16;

  const teilnehmer = z.plaetze.map((p, i): LobbyZeile => {
    const y = OBEN + i * SCHRITT;
    const mensch = p.art === 'mensch';
    const bin = p.peer === ich;
    // Teams ändern: der Host bei allen, ein Gast nur bei sich
    if (!ffa && (istHost || bin)) knoepfe.push(...pfeile(`team:${i}`, tx, y, 100));
    if (!mensch && istHost) knoepfe.push(...pfeile(`stufe:${i}`, sx, y, 110));
    if (!mensch && istHost && z.plaetze.length > 2) {
      knoepfe.push({
        id: `weg:${i}`,
        feld: { x: sx + 2 * PFEIL + 110 + 24, y, b: 56, h: ZEILE_H },
        text: T.entfernen,
      });
    }
    const bereit = mensch && (p.peer === ich && istHost ? true : z.bereit.includes(p.peer ?? ''));
    const farbe = bin
      ? PANZER_FARBEN.self
      : !ffa && p.team === meinTeam
        ? PANZER_FARBEN.team
        : PANZER_FARBEN.enemy;
    return {
      tankId: i,
      y,
      name: p.name,
      farbe,
      mensch,
      host: i === 0,
      ich: bin,
      team: ffa ? null : T.teamNamen[p.team]!,
      teamFeld: { x: tx + PFEIL + 4, y, b: 100, h: ZEILE_H },
      status: mensch
        ? i === 0
          ? T.host
          : bereit
            ? T.bereit
            : '—'
        : CREATOR_TEXTE.stufen[p.stufe ?? 'mittel'],
      statusFeld: { x: sx + PFEIL + 4, y, b: 110, h: ZEILE_H },
      bereit,
    };
  });
  if (istHost && z.plaetze.length < MAX_PLAETZE) {
    knoepfe.push({
      id: 'bot+',
      feld: { x: RECHTS, y: OBEN + z.plaetze.length * SCHRITT, b: 200, h: ZEILE_H },
      text: T.botPlus,
    });
  }

  const problem = istHost ? startProblem(z, ich) : null;
  const aktiv = istHost ? problem === null : meinPlatz !== undefined;
  const hauptAn = !istHost && z.bereit.includes(ich);
  knoepfe.push(
    { id: 'zurueck', feld: { x: 480, y: 780, b: 240, h: 70 }, text: T.zurueck, taste: T.tasteEsc },
    {
      id: istHost ? 'starten' : 'bereit',
      feld: { x: 760, y: 780, b: 360, h: 70 },
      text: istHost ? T.starten : T.bereit,
      taste: T.tasteEnter,
    },
  );
  const hinweis = istHost
    ? problem === 'nichtBereit'
      ? T.warteAufBereit
      : problem
        ? T.hinweise[problem]
        : null
    : hauptAn
      ? T.gastHinweis
      : T.nurHost;
  return { knoepfe, zeilen, teilnehmer, hinweis, hauptAktiv: aktiv, hauptAn };
}

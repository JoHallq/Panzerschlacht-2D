/**
 * Gemeinsames von LobbyHost und LobbyGast (lobbyHost.ts, lobbyGast.ts): Plätze, Start-Prüfung,
 * die Sicht für die Oberfläche (LobbyQuelle) und die Meldungen an die Oberfläche.
 */
import type { BotLevel } from '../bot/bot';
import { TEXTE } from '../i18n/de';
import { LOBBY_TEXTE } from '../i18n/online';
import { mapAusCode } from '../sim/maps';
import { MAX_TANKS } from '../sim/setup';
import { bereinigen, istFfa, type Einstellungen } from '../ui/einstellungen';
import type { LobbyZustand, Platz, StartDaten } from './protokoll';

export const MAX_PLAETZE = MAX_TANKS;

/** Warum sich ein Match (noch) nicht starten lässt. */
export type LobbyProblem = 'keinGegner' | 'codeUngueltig' | 'nichtBereit';

/** Online gibt es weder Training noch „Alle Waffen“; sonst gelten die Grenzen wie im Game Creator. */
export function onlineEinstellungen(e: Einstellungen): Einstellungen {
  const s = bereinigen(structuredClone(e));
  if (s.spielart === 'training') s.spielart = 'normal';
  if (s.waffen === 'alle') s.waffen = 'eigen';
  return s;
}

/** Team je Panzer (Index = Panzer-id); im Alle-gegen-alle, Juggernaut hat jeder sein eigenes. */
export function teamsAusPlaetzen(e: Einstellungen, plaetze: readonly Platz[]): number[] {
  return istFfa(e) ? plaetze.map((p) => p.tankId) : plaetze.map((p) => p.team);
}

/** Lässt sich so spielen? (Bereit-Zustand der Gäste prüft startProblem.) */
export function lobbyProblem(z: LobbyZustand): 'keinGegner' | 'codeUngueltig' | null {
  const e = z.einstellungen;
  if (e.mapArt === 'code' && mapAusCode(e.mapCode) === null) return 'codeUngueltig';
  return new Set(teamsAusPlaetzen(e, z.plaetze)).size < 2 ? 'keinGegner' : null;
}

/** Warum der Start noch nicht geht, oder null. Alle Gäste müssen bereit sein. */
export function startProblem(z: LobbyZustand, host: string): LobbyProblem | null {
  const p = lobbyProblem(z);
  if (p) return p;
  const warten = z.plaetze.some(
    (m) => m.art === 'mensch' && m.peer !== host && !z.bereit.includes(m.peer ?? ''),
  );
  return warten ? 'nichtBereit' : null;
}

export function botPlatz(tankId: number, team: number, stufe: BotLevel = 'mittel'): Platz {
  return { tankId, team, art: 'bot', name: TEXTE.bot(tankId), stufe };
}

/** Die Bots der Einstellungen im Zustand an die Plätze anpassen (Plätze sind die Wahrheit). */
export function abgleichen(z: LobbyZustand): void {
  z.plaetze.forEach((p, i) => {
    p.tankId = i;
    if (p.art === 'bot') p.name = TEXTE.bot(i);
  });
  z.einstellungen.bots = z.plaetze
    .slice(1)
    .map((p) => ({ team: p.team, stufe: p.stufe ?? 'mittel' }));
}

/** Kleinste freie Nummer für „SPIELER n“. */
export function freierName(plaetze: readonly Platz[]): string {
  for (let n = 1; ; n++) {
    const name = LOBBY_TEXTE.spielerNr(n);
    if (!plaetze.some((p) => p.art === 'mensch' && p.name === name)) return name;
  }
}

/** Gemeinsame Sicht für die Oberfläche: Host und Gast sehen den Zustand gleich. */
export interface LobbyQuelle {
  readonly zustand: LobbyZustand | null;
  readonly ich: string;
  readonly istHost: boolean;
  beiAenderung(f: () => void): () => void;
  beiStart(f: (s: StartDaten) => void): () => void;
  schliessen(): void;
}

export class Meldungen {
  private readonly aenderung = new Set<() => void>();
  private readonly start = new Set<(s: StartDaten) => void>();
  beiAenderung(f: () => void): () => void {
    this.aenderung.add(f);
    return () => this.aenderung.delete(f);
  }
  beiStart(f: (s: StartDaten) => void): () => void {
    this.start.add(f);
    return () => this.start.delete(f);
  }
  melde(): void {
    for (const f of [...this.aenderung]) f();
  }
  meldeStart(s: StartDaten): void {
    for (const f of [...this.start]) f(s);
  }
}

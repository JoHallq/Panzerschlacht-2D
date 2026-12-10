/**
 * Lobby im Multiplayer (3.2), rein und ohne Oberfläche, nur über das Transport-Interface.
 * Der Host verwaltet den Zustand (Code, Einstellungen, Plätze, Bereit-Liste) und schickt bei jeder
 * Änderung `lobby` an alle. Gäste halten den Zustand vom Host und schicken Wünsche (`lobbyWunsch`).
 * Beim Start würfelt der Host die Map (`wurf`) und schickt `start`; baueMatch macht daraus auf
 * jedem Browser dasselbe Match.
 */
import type { BotLevel } from '../bot/bot';
import { TEXTE } from '../i18n/de';
import { LOBBY_TEXTE } from '../i18n/online';
import { SEED_MAX, mapAusCode } from '../sim/maps';
import { MAX_TANKS } from '../sim/setup';
import type { Match } from '../sim/turn';
import {
  MAX_TEAMS,
  bereinigen,
  istFfa,
  matchAusTeams,
  type Einstellungen,
} from '../ui/einstellungen';
import { rohreAusrichten } from '../ui/spieler';
import {
  NETZ_VERSION,
  type AbbruchGrund,
  type LobbyZustand,
  type NetzNachricht,
  type Platz,
  type StartDaten,
} from './protokoll';
import type { Transport } from './transport';

export const MAX_PLAETZE = MAX_TANKS;
export const NAME_MAX = 12;

/** Warum sich ein Match (noch) nicht starten lässt. */
export type LobbyProblem = 'keinGegner' | 'codeUngueltig' | 'nichtBereit';

/** Name auf erlaubte Zeichen kürzen (Großbuchstaben, Ziffern, Leerzeichen, Umlaute, Bindestrich). */
export function bereinigeName(text: string): string {
  return text
    .toUpperCase()
    .replace(/[^A-Z0-9ÄÖÜ -]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, NAME_MAX);
}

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

function botPlatz(tankId: number, team: number, stufe: BotLevel = 'mittel'): Platz {
  return { tankId, team, art: 'bot', name: TEXTE.bot(tankId), stufe };
}

/** Die Bots der Einstellungen im Zustand an die Plätze anpassen (Plätze sind die Wahrheit). */
function abgleichen(z: LobbyZustand): void {
  z.plaetze.forEach((p, i) => {
    p.tankId = i;
    if (p.art === 'bot') p.name = TEXTE.bot(i);
  });
  z.einstellungen.bots = z.plaetze
    .slice(1)
    .map((p) => ({ team: p.team, stufe: p.stufe ?? 'mittel' }));
}

/** Kleinste freie Nummer für „SPIELER n“. */
function freierName(plaetze: readonly Platz[]): string {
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

class Meldungen {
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

export class LobbyHost implements LobbyQuelle {
  readonly zustand: LobbyZustand;
  readonly istHost = true;
  /** Das Match läuft schon: neue Gäste werden abgelehnt. */
  gestartet = false;
  private readonly meldungen = new Meldungen();
  private readonly abmelden: (() => void)[] = [];

  constructor(
    private readonly transport: Transport,
    code: string,
    einstellungen: Einstellungen,
    name = LOBBY_TEXTE.spielerNr(1),
  ) {
    const e = onlineEinstellungen(einstellungen);
    const plaetze: Platz[] = [
      { tankId: 0, team: 0, art: 'mensch', peer: transport.ich, name: bereinigeName(name) },
      ...e.bots.map((b, i) => botPlatz(i + 1, b.team, b.stufe)),
    ];
    this.zustand = { code, einstellungen: e, plaetze, bereit: [] };
    abgleichen(this.zustand);
    this.abmelden.push(
      transport.beiNachricht((von, n) => this.nachricht(von, n)),
      transport.beiVerbindung((peer, da) => {
        if (!da) this.gastWeg(peer);
      }),
    );
  }

  get ich(): string {
    return this.transport.ich;
  }
  beiAenderung(f: () => void): () => void {
    return this.meldungen.beiAenderung(f);
  }
  beiStart(f: (s: StartDaten) => void): () => void {
    return this.meldungen.beiStart(f);
  }

  private geaendert(): void {
    abgleichen(this.zustand);
    if (!this.gestartet) this.transport.sende('alle', { art: 'lobby', lobby: this.zustand });
    this.meldungen.melde();
  }

  // ----- Änderungen durch den Host -----

  /** Neue Einstellungen aus dem Game-Creator-Editor; die Bots kommen weiter aus den Plätzen. */
  einstellungenSetzen(e: Einstellungen): void {
    const neu = onlineEinstellungen(e);
    neu.bots = this.zustand.einstellungen.bots;
    this.zustand.einstellungen = neu;
    // geänderte Regeln: die Gäste bestätigen noch einmal
    this.zustand.bereit = [];
    this.geaendert();
  }
  hostName(name: string): void {
    const n = bereinigeName(name);
    if (n) this.zustand.plaetze[0]!.name = n;
    this.geaendert();
  }
  teamSetzen(tankId: number, team: number): void {
    const p = this.zustand.plaetze[tankId];
    if (!p) return;
    p.team = Math.min(MAX_TEAMS - 1, Math.max(0, Math.round(team)));
    this.geaendert();
  }
  stufeSetzen(tankId: number, stufe: BotLevel): void {
    const p = this.zustand.plaetze[tankId];
    if (p?.art !== 'bot') return;
    p.stufe = stufe;
    this.geaendert();
  }
  botDazu(): void {
    if (this.zustand.plaetze.length >= MAX_PLAETZE) return;
    this.zustand.plaetze.push(botPlatz(this.zustand.plaetze.length, 1));
    this.geaendert();
  }
  /** Nimmt einen Bot-Platz weg (mindestens zwei Plätze bleiben). */
  botWeg(tankId: number): void {
    const z = this.zustand;
    if (z.plaetze[tankId]?.art !== 'bot' || z.plaetze.length <= 2) return;
    z.plaetze.splice(tankId, 1);
    this.geaendert();
  }

  // ----- Start -----

  startProblem(): LobbyProblem | null {
    return startProblem(this.zustand, this.transport.ich);
  }
  /** Startet, wenn alle Gäste bereit sind; würfelt die Map (wurf) und schickt `start` an alle. */
  start(wurf = 1 + Math.floor(Math.random() * SEED_MAX)): StartDaten | null {
    if (this.gestartet || this.startProblem()) return null;
    const daten: StartDaten = {
      einstellungen: structuredClone(this.zustand.einstellungen),
      wurf,
      plaetze: structuredClone(this.zustand.plaetze),
    };
    this.gestartet = true;
    this.transport.sende('alle', { art: 'start', start: daten });
    this.meldungen.meldeStart(daten);
    return daten;
  }

  schliessen(): void {
    for (const a of this.abmelden) a();
    this.abmelden.length = 0;
    this.transport.schliessen();
  }

  // ----- Nachrichten der Gäste -----

  private ablehnen(peer: string, grund: AbbruchGrund): void {
    this.transport.sende(peer, { art: 'abgelehnt', grund });
  }

  private nachricht(von: string, n: NetzNachricht): void {
    const z = this.zustand;
    if (n.art === 'hallo') {
      const platz = z.plaetze.find((p) => p.peer === von);
      if (platz) {
        const name = bereinigeName(n.name);
        if (name) platz.name = name;
        return this.geaendert();
      }
      if (n.version !== NETZ_VERSION) return this.ablehnen(von, 'version');
      if (this.gestartet) return this.ablehnen(von, 'laeuft');
      const frei = z.plaetze.find((p) => p.art === 'bot');
      const name = bereinigeName(n.name) || freierName(z.plaetze);
      if (frei) {
        Object.assign(frei, { art: 'mensch', peer: von, name });
        delete frei.stufe;
      } else if (z.plaetze.length < MAX_PLAETZE) {
        z.plaetze.push({ tankId: z.plaetze.length, team: 1, art: 'mensch', peer: von, name });
      } else return this.ablehnen(von, 'voll');
      this.geaendert();
    } else if (n.art === 'lobbyWunsch') {
      const platz = z.plaetze.find((p) => p.peer === von);
      if (!platz || this.gestartet) return;
      const w = n.wunsch;
      if (w.bereit !== undefined) {
        z.bereit = z.bereit.filter((b) => b !== von);
        if (w.bereit) z.bereit.push(von);
      }
      if (w.team !== undefined)
        platz.team = Math.min(MAX_TEAMS - 1, Math.max(0, Math.round(w.team)));
      if (w.name !== undefined) platz.name = bereinigeName(w.name) || platz.name;
      this.geaendert();
    }
  }

  /** Ein Gast ist weg: sein Platz wird wieder ein Bot. */
  private gastWeg(peer: string): void {
    if (this.gestartet) return;
    const platz = this.zustand.plaetze.find((p) => p.peer === peer);
    if (!platz) return;
    Object.assign(platz, { art: 'bot', stufe: 'mittel' as BotLevel });
    delete platz.peer;
    this.zustand.bereit = this.zustand.bereit.filter((b) => b !== peer);
    this.geaendert();
  }
}

export class LobbyGast implements LobbyQuelle {
  zustand: LobbyZustand | null = null;
  readonly istHost = false;
  /** Das Match hat begonnen (Daten vom Host). */
  startDaten: StartDaten | null = null;
  abgelehnt: AbbruchGrund | null = null;
  hostWeg = false;
  private readonly meldungen = new Meldungen();
  private readonly abmelden: (() => void)[] = [];

  constructor(
    private readonly transport: Transport,
    name: string,
  ) {
    this.abmelden.push(
      transport.beiNachricht((von, n) => {
        if (von !== transport.host) return;
        if (n.art === 'lobby') this.zustand = n.lobby;
        else if (n.art === 'abgelehnt') this.abgelehnt = n.grund;
        else if (n.art === 'start') {
          this.startDaten = n.start;
          this.meldungen.meldeStart(n.start);
        } else return;
        this.meldungen.melde();
      }),
      transport.beiVerbindung((peer, da) => {
        if (peer === transport.host && !da && !this.startDaten) {
          this.hostWeg = true;
          this.meldungen.melde();
        }
      }),
    );
    transport.sende(transport.host, { art: 'hallo', version: NETZ_VERSION, name });
  }

  get ich(): string {
    return this.transport.ich;
  }
  beiAenderung(f: () => void): () => void {
    return this.meldungen.beiAenderung(f);
  }
  beiStart(f: (s: StartDaten) => void): () => void {
    return this.meldungen.beiStart(f);
  }

  /** Mein Platz in der Lobby (erst da, wenn der Host mich aufgenommen hat). */
  meinPlatz(): Platz | undefined {
    return this.zustand?.plaetze.find((p) => p.peer === this.transport.ich);
  }
  istBereit(): boolean {
    return this.zustand?.bereit.includes(this.transport.ich) ?? false;
  }
  wunsch(w: { bereit?: boolean; team?: number; name?: string }): void {
    this.transport.sende(this.transport.host, { art: 'lobbyWunsch', wunsch: w });
  }
  schliessen(): void {
    for (const a of this.abmelden) a();
    this.abmelden.length = 0;
    this.transport.schliessen();
  }
}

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
    ),
  );
  const namen = new Map<number, string>();
  const steuerer = start.plaetze.map((p): SteuererPlan => {
    if (p.art === 'bot') return { tankId: p.tankId, art: 'bot', stufe: p.stufe ?? 'mittel' };
    namen.set(p.tankId, p.name);
    return { tankId: p.tankId, art: p.tankId === lokal ? 'lokal' : 'fern' };
  });
  return { match, lokal, steuerer, namen };
}

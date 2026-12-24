/**
 * Ablauf eines Online-Matches (Etappe 3, Welle 2): Der Match läuft über Lockstep. Dieses Modul
 * baut Match, Spieler und Anzeige aus den Startdaten der Lobby, gibt die lokalen Eingaben an den
 * Lockstep, liefert die Hinweise („Warte auf …“, Nachholen, Abbruch) und das Aufgeben. Beim
 * Wiedereinstieg (neuer Spielstand vom Host) baut es die Anzeige neu.
 */
import { beobachte, type SchadenZahlen } from '../app/schadenZahlen';
import { BOT_BUDGET_MS } from '../bot/bot';
import { Statistik } from '../app/statistik';
import type { BotLevel } from '../bot/bot';
import { MATCH_TEXTE } from '../i18n/online';
import { transportChat } from '../net/chat';
import { baueMatch, type OnlineMatch } from '../net/lobby';
import { Lockstep } from '../net/lockstep';
import type { StartDaten } from '../net/protokoll';
import type { Transport } from '../net/transport';
import type { Match } from '../sim/turn';
import { ChatZustand } from './chatZustand';
import { Spieler } from './spieler';

/** Alles, was die Anzeige zum Match braucht und beim Wiedereinstieg neu entsteht. */
export interface MatchDaten {
  match: Match;
  statistik: Statistik;
  zahlen: SchadenZahlen;
  spieler: Spieler;
}

export interface Hinweis {
  zeile: string;
  zusatz?: string;
}

/** Ab so vielen Takten Warten (0,5 s) erscheint der Warte-Hinweis. */
const WARTE_HINWEIS_AB = 30;

/** Das gerade laufende Online-Match (für wiedereinstiegErlaubt). */
let aktiv: OnlineSpiel | null = null;

/**
 * Darf dieser Peer mitten im Match wieder einsteigen? Der Host fragt das bei der Annahme einer
 * Verbindung (Handschlag) ab: erlaubt für Menschen dieses Matches, die noch nicht aufgegeben
 * haben, solange das Match läuft. Der Peer kommt mit derselben Peer-id wieder (peer-gast.ts);
 * name ist nur zur Kontrolle gedacht und wird nicht verlangt.
 */
export function wiedereinstiegErlaubt(peerId: string, name = ''): boolean {
  void name;
  return aktiv?.darfWiederkommen(peerId) ?? false;
}

/** Läuft gerade ein Online-Match (als Host oder Gast)? */
export function onlineMatchLaeuft(): boolean {
  return aktiv !== null && !aktiv.istZuEnde();
}

export class OnlineSpiel {
  readonly lockstep: Lockstep;
  readonly chat: ChatZustand;
  /** Panzer, den dieser Browser steuert. */
  readonly lokal: number;
  daten: MatchDaten;
  private readonly info: OnlineMatch;
  private readonly peerNamen = new Map<string, string>();
  private readonly menschen: { tankId: number; peer: string }[];

  /**
   * Baut das Match aus den Startdaten. beiNeu wird gerufen, wenn der Wiedereinstieg das Match
   * ersetzt (die App übernimmt dann die neuen Daten).
   */
  constructor(
    start: StartDaten,
    private readonly transport: Transport,
    beiNeu: (d: MatchDaten) => void,
  ) {
    this.info = baueMatch(start, transport.ich);
    this.lokal = this.info.lokal;
    this.menschen = start.plaetze
      .filter((p) => p.art === 'mensch' && p.peer)
      .map((p) => ({ tankId: p.tankId, peer: p.peer! }));
    for (const p of start.plaetze)
      if (p.art === 'mensch' && p.peer) this.peerNamen.set(p.peer, p.name);
    this.daten = this.baue(this.info.match);
    const botIds = start.plaetze.filter((p) => p.art === 'bot').map((p) => p.tankId);
    this.lockstep = new Lockstep(
      this.info.match,
      transport,
      this.menschen,
      (m) => this.daten.spieler.botEingaben(m, false, performance.now() + BOT_BUDGET_MS),
      { botIds, hostGnade: transport.ich !== transport.host },
    );
    // fremde Ziele (Menschen und Bots anderer Browser) erscheinen mit der Verzögerung, mit der sie wirken
    this.lockstep.beiEingaben = (alle) => {
      for (const i of alle) if (i.tankId !== this.lokal) this.daten.spieler.zielZeigen(i);
    };
    this.lockstep.beiMatchErsetzt = (m) => {
      this.daten = this.baue(m);
      beiNeu(this.daten);
    };
    this.chat = new ChatZustand(
      transportChat(transport, (peer) => this.menschen.find((m) => m.peer === peer)?.tankId),
      this.lokal,
    );
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    aktiv = this;
  }

  private baue(match: Match): MatchDaten {
    const statistik = new Statistik(match);
    const zahlen = beobachte(match, statistik);
    const stufen = new Map(
      this.info.steuerer.map((s) => [s.tankId, s.stufe ?? ('mittel' as BotLevel)]),
    );
    const spieler = new Spieler(match, (id) => stufen.get(id) ?? 'mittel', this.lokal);
    for (const s of this.info.steuerer)
      if (s.art === 'fern') spieler.zuweisen(s.tankId, { art: 'fern' });
    for (const [id, name] of this.info.namen) spieler.namen.set(id, name);
    for (const [id, a] of this.info.aussehen) spieler.aussehen.set(id, a);
    return { match, statistik, zahlen, spieler };
  }

  /** Ein Tick (60/s): lokale Eingabe abgeben (nur wenn gespielt wird), Lockstep takten. */
  takt(spielt: boolean): void {
    const ls = this.lockstep;
    const d = this.daten;
    if (!spielt) d.spieler.eingabeZuruecksetzen();
    ls.eingabe(this.lokal, spielt ? d.spieler.lokaleEingabe(ls.match) : null);
    ls.takt();
  }

  /** Dieser Browser gibt auf (wirkt nach der Verzögerung bei allen). */
  aufgeben(): void {
    this.lockstep.aufgeben(this.lokal);
  }

  istZuEnde(): boolean {
    return this.lockstep.zustand === 'beendet' || this.lockstep.zustand === 'abgebrochen';
  }

  /** Host: darf dieser Peer wieder einsteigen? */
  darfWiederkommen(peerId: string): boolean {
    if (this.istZuEnde() || this.transport.ich !== this.transport.host) return false;
    const m = this.menschen.find((x) => x.peer === peerId);
    return !!m && !this.lockstep.hatAufgegeben(m.tankId);
  }

  /** Hinweis über dem Spielfeld (Warten, Nachholen) oder null. */
  hinweis(): Hinweis | null {
    const ls = this.lockstep;
    if (ls.holtNach) return { zeile: MATCH_TEXTE.holtNach };
    if (ls.zustand !== 'wartet' || ls.warteTakte < WARTE_HINWEIS_AB) return null;
    const ids = ls.wartetAuf();
    const peers = new Set<string>();
    for (const id of ids) {
      const p = ls.besitzerVon(id);
      if (p && p !== this.transport.ich) peers.add(p);
    }
    if (peers.size === 0) return null;
    const namen = [...peers].map((p) => this.peerNamen.get(p) ?? '?').join(', ');
    const reste = ids.map((id) => ls.getrenntRest(id)).filter((r): r is number => r !== null);
    const zusatz =
      reste.length > 0 ? MATCH_TEXTE.gibtAufIn(Math.ceil(Math.min(...reste) / 60)) : undefined;
    const hostWeg = peers.has(this.transport.host) && reste.length > 0;
    return { zeile: hostWeg ? MATCH_TEXTE.hostWartet : MATCH_TEXTE.warteAuf(namen), zusatz };
  }

  /** Grund des Abbruchs als Text (null, solange nicht abgebrochen). */
  abbruchText(): string | null {
    const g = this.lockstep.grund;
    if (this.lockstep.zustand !== 'abgebrochen' || !g) return null;
    return MATCH_TEXTE.abbruch[g] ?? g;
  }

  /** Match beenden: Lockstep und Chat abmelden (den Transport schließt die App mit der Lobby). */
  schliessen(): void {
    this.lockstep.schliessen();
    this.chat.beenden();
    if (aktiv === this) aktiv = null;
  }
}

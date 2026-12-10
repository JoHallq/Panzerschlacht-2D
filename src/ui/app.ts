import { Statistik } from '../app/statistik';
import { beobachte } from '../app/schadenZahlen';
import { BOT_LEVELS, type BotLevel } from '../bot/bot';
import { SEED_MAX } from '../sim/maps';
import { startColumns } from '../sim/setup';
import { Match } from '../sim/turn';
import {
  codeAus,
  ladeEinstellungen,
  matchAus,
  speichereEinstellungen,
  type Einstellungen,
} from './einstellungen';
import { ONLINE_TEXTE } from '../i18n/online';
import { transportChat } from '../net/chat';
import { keineVerbindung, type NetzFabrik } from '../net/fabrik';
import { LobbyGast, LobbyHost, baueMatch, type LobbyQuelle } from '../net/lobby';
import type { StartDaten } from '../net/protokoll';
import type { Transport } from '../net/transport';
import { ChatZustand } from './chatZustand';
import { Creator } from './creator';
import { LobbyScreen } from './lobbyScreen';
import { OnlineMenue } from './onlineMenue';
import { Spieler, rohreAusrichten } from './spieler';

/** Alle Bildschirme. Ein neuer kommt hier dazu und in knoepfe(), Tasten und Zeichnen. */
export type Bildschirm = 'home' | 'creator' | 'online' | 'lobby' | 'match' | 'pause' | 'ergebnis';

/** Schnelles 1 gegen 1 vom Home-Bildschirm oder ein eigenes Match aus dem Game Creator. */
export type MatchArt = 'schnell' | 'eigen' | 'online';

/** Fester Takt mit 60 Ticks pro Sekunde, unabhängig von der Bildrate. */
const TICK_MS = 1000 / 60;

const STUFE_SCHLUESSEL = 'panzerschlacht.botStufe';
function gemerkteStufe(): BotLevel {
  try {
    const s = localStorage.getItem(STUFE_SCHLUESSEL);
    if (s && (BOT_LEVELS as readonly string[]).includes(s)) return s as BotLevel;
  } catch {
    // ohne Speicher (z. B. privater Modus) eben mit Standard
  }
  return 'mittel';
}

function neuesMatch(seed: number): Match {
  // Schnelles 1 gegen 1: du links, der Bot rechts, ohne Wind (Wunsch des Nutzers)
  const [links, rechts] = startColumns(2);
  return rohreAusrichten(
    Match.create(
      seed,
      [
        { team: 0, col: links! },
        { team: 1, col: rechts! },
      ],
      // 12 gezogene Einmal-Waffen und je ein Item zum Start (2.8, 2.11)
      { windMax: 0, waffen: 'eigen', items: true },
    ),
  );
}
function zufallsSeed(): number {
  return Math.floor(Math.random() * 0x7fffffff);
}

/** Zustand der ganzen Anwendung: Bildschirm, Match, Spieler, Takt und Wechsel zwischen den Bildschirmen. */
export class App {
  bildschirm: Bildschirm = 'home';
  stufe: BotLevel = gemerkteStufe();
  /** Auf dem Home-Bildschirm liegt schon die Map des nächsten Matches im Hintergrund. */
  match: Match = neuesMatch(zufallsSeed());
  statistik = new Statistik(this.match);
  /** Schadenszahlen neben den getroffenen Panzern. */
  zahlen = beobachte(this.match, this.statistik);
  spieler = new Spieler(this.match, () => this.stufe);
  art: MatchArt = 'schnell';
  /** Einstellungen des Game Creators, im Browser gemerkt. */
  einstellungen: Einstellungen = ladeEinstellungen();
  /** Der Game Creator, solange er offen ist. */
  creator: Creator | null = null;
  /** Online-Menü, Lobby und Verbindung (Etappe 3); die Fabrik ist austauschbar. */
  fabrik: NetzFabrik = keineVerbindung;
  onlineMenue: OnlineMenue | null = null;
  lobby: LobbyScreen | null = null;
  /** Schnell-Chat im Online-Match; offline null (Chat aus). */
  chat: ChatZustand | null = null;
  private netz: { quelle: LobbyQuelle; transport: Transport } | null = null;
  aufgegeben = false;
  /** Knopf unter der Maus (für das Hervorheben). */
  hover: string | null = null;

  private letzteZeit = performance.now();
  private rest = 0;

  stufeSetzen(s: BotLevel): void {
    this.stufe = s;
    try {
      localStorage.setItem(STUFE_SCHLUESSEL, s);
    } catch {
      // nicht schlimm
    }
  }
  stufeVerschieben(richtung: number): void {
    const i = BOT_LEVELS.indexOf(this.stufe) + richtung;
    this.stufeSetzen(BOT_LEVELS[Math.max(0, Math.min(BOT_LEVELS.length - 1, i))]!);
  }

  private matchVorbereiten(m: Match): void {
    this.chatBeenden();
    this.match = m;
    this.statistik = new Statistik(m);
    this.zahlen = beobachte(m, this.statistik);
    this.aufgegeben = false;
    const e = this.einstellungen;
    this.spieler = new Spieler(m, (id) =>
      this.art === 'eigen' ? (e.bots[id - 1]?.stufe ?? 'mittel') : this.stufe,
    );
  }

  /** Neues Match der aktuellen Art mit neuer (oder fester) Map. */
  private naechstesMatch(): Match {
    if (this.art === 'schnell') return neuesMatch(zufallsSeed());
    const e = this.einstellungen;
    const wurf = 1 + Math.floor(Math.random() * SEED_MAX);
    // der Code der gespielten Map bleibt im Game Creator zum Weitergeben stehen
    e.letzterCode = codeAus(e, wurf);
    speichereEinstellungen(e);
    return rohreAusrichten(matchAus(e, wurf));
  }

  /** Vom Home-Bildschirm in den Game Creator. */
  zumCreator(): void {
    this.creator = new Creator(structuredClone(this.einstellungen));
    this.bildschirm = 'creator';
  }
  /** Aus dem Game Creator: Einstellungen merken und das eigene Match starten. */
  eigenesMatchStarten(e: Einstellungen): void {
    this.einstellungen = e;
    speichereEinstellungen(e);
    this.art = 'eigen';
    this.matchVorbereiten(this.naechstesMatch());
    this.bildschirm = 'match';
  }

  // ----- Online (3.2): Menü, Lobby, Start -----

  /** Vom Home-Bildschirm ins Online-Menü. */
  zumOnline(): void {
    this.onlineMenue = new OnlineMenue();
    this.bildschirm = 'online';
  }
  private fehlerText(e: unknown): string {
    const f = ONLINE_TEXTE.fehler;
    const k = e instanceof Error ? e.message : '';
    return k === 'nichtVerfuegbar'
      ? f.nichtVerfuegbar
      : k === 'nichtGefunden'
        ? f.nichtGefunden
        : k;
  }
  /** MATCH ERÖFFNEN: Fabrik öffnet ein Match, dann kommt die Lobby (ich bin Host). */
  async onlineHosten(): Promise<void> {
    const menue = this.onlineMenue;
    if (!menue) return;
    menue.verbinde(true);
    try {
      const { code, transport } = await this.fabrik.hosten('');
      this.lobbyOeffnen(new LobbyHost(transport, code, this.einstellungen), transport);
    } catch (e) {
      menue.verbinde(false, this.fehlerText(e));
    }
  }
  /** BEITRETEN mit dem eingegebenen Code. */
  async onlineBeitreten(): Promise<void> {
    const menue = this.onlineMenue;
    if (!menue) return;
    menue.verbinde(true);
    try {
      const transport = await this.fabrik.beitreten(menue.code, '');
      this.lobbyOeffnen(new LobbyGast(transport, ''), transport);
    } catch (e) {
      menue.verbinde(false, this.fehlerText(e));
    }
  }
  private lobbyOeffnen(quelle: LobbyQuelle, transport: Transport): void {
    this.netz = { quelle, transport };
    this.lobby = new LobbyScreen(quelle);
    quelle.beiStart((daten) => this.onlineMatchStarten(daten, quelle.ich, transport));
    quelle.beiAenderung(() => this.lobbyPruefen(quelle));
    this.bildschirm = 'lobby';
    this.hover = null;
  }
  /** Gast: abgelehnt oder Host weg bringt ihn zurück ins Online-Menü, mit Hinweis. */
  private lobbyPruefen(quelle: LobbyQuelle): void {
    if (!(quelle instanceof LobbyGast) || this.bildschirm !== 'lobby') return;
    const grund = quelle.abgelehnt
      ? (ONLINE_TEXTE.fehler.abgelehnt[quelle.abgelehnt] ?? quelle.abgelehnt)
      : quelle.hostWeg
        ? ONLINE_TEXTE.fehler.hostWeg
        : null;
    if (!grund) return;
    this.lobbyVerlassen();
    this.zumOnline();
    this.onlineMenue?.verbinde(false, grund);
  }
  /** ZURÜCK aus der Lobby: Verbindung schließen, zurück zum Home-Bildschirm. */
  lobbyVerlassen(): void {
    this.netz?.quelle.schliessen();
    this.netz = null;
    this.lobby = null;
    this.bildschirm = 'home';
    this.hover = null;
  }
  /**
   * Lobby → Match: baut das Match aus den Startdaten (auf allen Browsern gleich) und startet es.
   * Welle 2 hängt hier den Lockstep an: fremde Menschen (Steuerer 'fern') liefern ihre Eingaben
   * über das Netz.
   */
  onlineMatchStarten(daten: StartDaten, peer: string, transport?: Transport): void {
    const om = baueMatch(daten, peer);
    this.chatBeenden();
    this.art = 'online';
    this.match = om.match;
    this.statistik = new Statistik(om.match);
    this.zahlen = beobachte(om.match, this.statistik);
    this.aufgegeben = false;
    const stufen = new Map(om.steuerer.map((s) => [s.tankId, s.stufe ?? ('mittel' as BotLevel)]));
    this.spieler = new Spieler(om.match, (id) => stufen.get(id) ?? 'mittel', om.lokal);
    for (const s of om.steuerer)
      if (s.art === 'fern') this.spieler.zuweisen(s.tankId, { art: 'fern' });
    for (const [id, name] of om.namen) this.spieler.namen.set(id, name);
    const t = transport ?? this.netz?.transport;
    if (t) this.chat = new ChatZustand(transportChat(t, om.lokal), om.lokal);
    this.lobby = null;
    this.bildschirm = 'match';
    this.hover = null;
  }
  private chatBeenden(): void {
    this.chat?.beenden();
    this.chat = null;
  }
  private onlineBeenden(): void {
    this.chatBeenden();
    this.netz?.quelle.schliessen();
    this.netz = null;
    this.lobby = null;
  }

  /** Vom Home-Bildschirm: die Map im Hintergrund wird gespielt. */
  starten(): void {
    this.art = 'schnell';
    this.matchVorbereiten(this.match);
    this.bildschirm = 'match';
  }
  nochmal(): void {
    // online geht es nur über die Lobby weiter
    if (this.art === 'online') return this.zumMenue();
    this.matchVorbereiten(this.naechstesMatch());
    this.bildschirm = 'match';
  }
  zumMenue(): void {
    this.onlineBeenden();
    this.art = 'schnell';
    this.matchVorbereiten(neuesMatch(zufallsSeed()));
    this.bildschirm = 'home';
  }
  pausieren(): void {
    // online hält die Pause nichts an (Welle 2 baut dort das Aufgeben)
    if (this.bildschirm !== 'match' || this.art === 'online') return;
    this.spieler.eingabeZuruecksetzen();
    this.bildschirm = 'pause';
  }
  weiter(): void {
    this.bildschirm = 'match';
  }
  aufgeben(): void {
    this.aufgegeben = true;
    this.bildschirm = 'ergebnis';
  }

  /** Ist der Mensch am Zug und darf zielen? */
  ichDran(): boolean {
    return this.bildschirm === 'match' && this.match.isActive(this.spieler.lokal);
  }

  /** Läuft die Simulation gerade? Im Ergebnis nur noch, um Explosionen ausklingen zu lassen. */
  private laeuft(): boolean {
    return (
      this.bildschirm === 'match' || (this.bildschirm === 'ergebnis' && this.match.phase === 'over')
    );
  }

  /** Simulation so weit vorrücken, wie seit dem letzten Aufruf Zeit vergangen ist. */
  takt(jetzt: number): void {
    this.fabrik.takt?.();
    this.rest += Math.min(250, jetzt - this.letzteZeit);
    this.letzteZeit = jetzt;
    if (!this.laeuft()) {
      this.rest = 0;
      return;
    }
    while (this.rest >= TICK_MS) {
      this.match.step(this.bildschirm === 'match' ? this.spieler.eingaben(this.match) : []);
      this.rest -= TICK_MS;
      if (this.bildschirm === 'match' && this.match.phase === 'over') this.bildschirm = 'ergebnis';
    }
  }
}

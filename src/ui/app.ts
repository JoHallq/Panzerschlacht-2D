import { Statistik } from '../app/statistik';
import type { Ereignis } from '../app/ereignisse';
import { beobachte } from '../app/schadenZahlen';
import { berechneFortschritt, verbuche, type FortschrittErgebnis } from '../app/fortschritt';
import { aktuellesProfil, sichereProfil } from '../profil/aktuell';
import { BOT_LEVELS, type BotLevel } from '../bot/bot';
import type { Match } from '../sim/turn';
import { ladeEinstellungen, type Einstellungen } from './einstellungen';
import { eigenesMatch, missionsMatch, schnellesMatch } from './matchBau';
import { keineVerbindung, type NetzFabrik } from '../net/fabrik';
import type { StartDaten } from '../net/protokoll';
import type { Transport } from '../net/transport';
import type { ChatZustand } from './chatZustand';
import type { Creator } from './creator';
import type { Editor } from './editor';
import type { Garage } from './garage';
import type { MenuePunkt } from '../render/home';
import { botAussehen } from '../render/aussehen';
import type { TechTreeScreen } from './techTree';
import type { ForschungScreen } from './forschung';
import type { LobbyScreen } from './lobbyScreen';
import { OnlineAblauf } from './onlineAblauf';
import type { OnlineMenue } from './onlineMenue';
import type { MatchDaten, OnlineSpiel } from './onlineMatch';
import { Spieler } from './spieler';
import type { Mission } from '../karriere/missionen';
import type { ProfilScreen } from './profilScreen';
import type { MissionsErgebnis } from '../karriere/sterne';
import { Tutorial, tutorialStand } from '../karriere/tutorial';
import type { KarriereScreen } from './karriere';
import { gemerkteStufe, stufeMerken } from './botStufe';
import { missionStarten, missionVerbuchen, zumKarriere } from './karriereAblauf';

/** Alle Bildschirme. Ein neuer kommt hier dazu und in knoepfe(), Tasten und Zeichnen. */
export type Bildschirm =
  | 'home'
  | 'singleplayer'
  | 'einstellungen'
  | 'profil'
  | 'creator'
  | 'editor'
  | 'garage'
  | 'techtree'
  | 'forschung'
  | 'karriere'
  | 'online'
  | 'lobby'
  | 'match'
  | 'pause'
  | 'ergebnis'
  | 'abbruch';

/** Schnelles 1 gegen 1 vom Home-Bildschirm, ein eigenes Match aus dem Game Creator, eine Mission oder online. */
export type MatchArt = 'schnell' | 'eigen' | 'karriere' | 'online';

/** Fester Takt mit 60 Ticks pro Sekunde, unabhängig von der Bildrate. */
const TICK_MS = 1000 / 60;

/** Zustand der ganzen Anwendung: Bildschirm, Match, Spieler, Takt und Wechsel zwischen den Bildschirmen. */
export class App {
  bildschirm: Bildschirm = 'home';
  stufe: BotLevel = gemerkteStufe();
  /** Auf dem Home-Bildschirm liegt schon die Map des nächsten Matches im Hintergrund. */
  match: Match = schnellesMatch();
  statistik = new Statistik(this.match);
  /** Schadenszahlen neben den getroffenen Panzern. */
  zahlen = beobachte(this.match, this.statistik);
  spieler = new Spieler(this.match, () => this.stufe);
  art: MatchArt = 'schnell';
  /** Einstellungen des Game Creators, im Browser gemerkt. */
  einstellungen: Einstellungen = ladeEinstellungen();
  /** Der Game Creator, solange er offen ist. */
  creator: Creator | null = null;
  /** Der Map-Editor; bleibt nach dem Verlassen, damit die Zeichnung nicht verloren geht. */
  editor: Editor | null = null;
  /** Die Garage (Aussehen des Panzers), solange sie offen ist. */
  garage: Garage | null = null;
  /** Der Tech-Tree-Bildschirm, solange er offen ist. */
  techTree: TechTreeScreen | null = null;
  /** Der Forschungs-Bildschirm, solange er offen ist. */
  forschung: ForschungScreen | null = null;
  /** Die Weltkarte der Karriere, solange sie offen ist (4.6). */
  karriere: KarriereScreen | null = null;
  /** Die laufende Mission (Match-Art 'karriere') und was sie gebracht hat; null bis zum Ergebnis. */
  mission: Mission | null = null;
  missionErgebnis: MissionsErgebnis | null = null;
  /** Hinweise der Tutorial-Mission; sonst null. */
  tutorial: Tutorial | null = null;
  /** Online-Menü, Lobby und Verbindung (Etappe 3); die Fabrik ist austauschbar. */
  fabrik: NetzFabrik = keineVerbindung;
  onlineMenue: OnlineMenue | null = null;
  lobby: LobbyScreen | null = null;
  /** Chat im Online-Match; offline null (Chat aus). */
  chat: ChatZustand | null = null;
  /** Das laufende Online-Match (Lockstep, Hinweise); offline null. */
  online: OnlineSpiel | null = null;
  /** Weg ins Online-Match: Menü, Lobby, Start. */
  readonly ablauf = new OnlineAblauf(this);
  aufgegeben = false;
  /** Profil-Bildschirm, solange er offen ist. */
  profilScreen: ProfilScreen | null = null;
  /** Was das Match dem eigenen Panzer eingebracht hat (4.2); null bis zum Ergebnis. */
  fortschritt: FortschrittErgebnis | null = null;
  /** Gewählter Punkt im Startmenü (Maus oder Pfeiltasten). */
  startWahl: MenuePunkt = 'multiplayer';
  /** Knopf unter der Maus (für das Hervorheben). */
  hover: string | null = null;

  /** Was seit dem letzten Bild im Match passiert ist (für Sound und Effekte). */
  neuesImMatch: Ereignis[] = [];

  private letzteZeit = performance.now();
  private rest = 0;

  stufeSetzen(s: BotLevel): void {
    this.stufe = s;
    stufeMerken(s);
  }
  stufeVerschieben(richtung: number): void {
    const i = BOT_LEVELS.indexOf(this.stufe) + richtung;
    this.stufeSetzen(BOT_LEVELS[Math.max(0, Math.min(BOT_LEVELS.length - 1, i))]!);
  }

  matchVorbereiten(m: Match): void {
    this.spielBeenden();
    this.match = m;
    this.statistik = new Statistik(m);
    this.zahlen = beobachte(m, this.statistik);
    this.aufgegeben = false;
    this.fortschritt = null;
    this.missionErgebnis = null;
    this.tutorial = this.art === 'karriere' && this.mission?.tutorial ? new Tutorial() : null;
    const e = this.art === 'karriere' ? this.mission?.einstellungen : this.einstellungen;
    this.spieler = new Spieler(m, (id) =>
      this.art === 'eigen' || this.art === 'karriere'
        ? (e?.bots[id - 1]?.stufe ?? 'mittel')
        : this.stufe,
    );
    this.aussehenSetzen();
  }

  /** Offline: der lokale Panzer trägt das Aussehen aus dem Profil, Bots je nach id eigene Formen. */
  aussehenSetzen(): void {
    for (const t of this.match.world.tanks) {
      const lokal = t.id === this.spieler.lokal;
      this.spieler.aussehen.set(t.id, lokal ? aktuellesProfil().aussehen : botAussehen(t.id));
    }
  }

  /** Neues Match der aktuellen Art mit neuer (oder fester) Map. */
  naechstesMatch(): Match {
    if (this.art === 'schnell') return schnellesMatch();
    if (this.art === 'karriere' && this.mission) {
      return missionsMatch(this.mission);
    }
    return eigenesMatch(this.einstellungen);
  }

  zumKarriere(): void {
    zumKarriere(this);
  }
  missionStarten(m: Mission): void {
    missionStarten(this, m);
  }

  // ----- Online (3.2): der Weg dorthin steckt in OnlineAblauf -----

  zumOnline(): void {
    this.ablauf.zumOnline();
  }
  onlineHosten(): Promise<void> {
    return this.ablauf.hosten();
  }
  onlineBeitreten(): Promise<void> {
    return this.ablauf.beitreten();
  }
  lobbyVerlassen(): void {
    this.ablauf.lobbyVerlassen();
  }
  /** Lobby → Match; ohne transport nimmt die App den der Lobby. */
  onlineMatchStarten(daten: StartDaten, transport?: Transport): void {
    this.ablauf.matchStarten(daten, transport);
  }
  /** Match, Spieler, Statistik und Zahlen setzen (auch nach dem Wiedereinstieg). */
  datenUebernehmen(d: MatchDaten): void {
    this.match = d.match;
    this.statistik = d.statistik;
    this.zahlen = d.zahlen;
    this.spieler = d.spieler;
    this.fortschritt = null;
  }

  /** Am Matchende einmal: XP, Waffen-XP und Münzen des eigenen Panzers ins Profil (4.2). */
  private fortschrittVerbuchen(): void {
    const profil = aktuellesProfil();
    const e = berechneFortschritt(this.statistik, this.match.modus, this.spieler.lokal, profil);
    verbuche(profil, e);
    missionVerbuchen(this);
    sichereProfil();
    this.fortschritt = e;
  }
  private chatBeenden(): void {
    this.chat?.beenden();
    this.chat = null;
  }
  /** Das Online-Match beenden (Lockstep, Chat); die Verbindung bleibt bis zum Menü. */
  spielBeenden(): void {
    this.online?.schliessen();
    this.online = null;
    this.chatBeenden();
  }

  /**
   * Schnelles Match von der Seite Singleplayer: die Map im Hintergrund wird gespielt. Neu gebaut mit demselben Seed, damit
   * inzwischen verteilte Tech-Tree-Punkte und ein geänderter Pool schon gelten.
   */
  starten(): void {
    this.art = 'schnell';
    this.matchVorbereiten(schnellesMatch(this.match.world.seed));
    this.bildschirm = 'match';
  }
  nochmal(): void {
    // online geht es nur über die Lobby weiter
    if (this.art === 'online') return this.zumMenue();
    this.matchVorbereiten(this.naechstesMatch());
    this.bildschirm = 'match';
  }
  zumMenue(): void {
    this.spielBeenden();
    this.ablauf.beenden();
    this.art = 'schnell';
    this.mission = null;
    this.matchVorbereiten(schnellesMatch());
    this.bildschirm = 'home';
  }
  pausieren(): void {
    // online hält die Pause nichts an: das Menü bietet nur Weiter und Aufgeben
    if (this.bildschirm !== 'match') return;
    this.spieler.eingabeZuruecksetzen();
    this.bildschirm = 'pause';
  }
  weiter(): void {
    this.bildschirm = 'match';
  }
  aufgeben(): void {
    if (this.online) {
      // online gibt der Lockstep auf; das Match läuft für die anderen weiter, du siehst zu
      if (!this.aufgegeben) this.online.aufgeben();
      this.aufgegeben = true;
      this.bildschirm = 'match';
      return;
    }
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
    if (this.bildschirm === 'ergebnis' && !this.fortschritt) this.fortschrittVerbuchen();
    this.fabrik.takt?.();
    this.rest += Math.min(250, jetzt - this.letzteZeit);
    this.letzteZeit = jetzt;
    if (this.online) return this.onlineTakte(this.online);
    if (!this.laeuft()) {
      this.rest = 0;
      return;
    }
    while (this.rest >= TICK_MS) {
      this.match.step(this.bildschirm === 'match' ? this.spieler.eingaben(this.match) : []);
      this.rest -= TICK_MS;
      if (this.bildschirm === 'match' && this.match.phase === 'over') this.bildschirm = 'ergebnis';
    }
    if (this.tutorial && this.bildschirm === 'match') {
      this.tutorial.aktualisiere(tutorialStand(this.match, this.spieler, this.statistik));
    }
  }

  /** Online: je 1/60 s ein Lockstep-Takt; Abbruch und Ende wechseln den Bildschirm. */
  private onlineTakte(o: OnlineSpiel): void {
    const imMatch = (): boolean => this.bildschirm === 'match' || this.bildschirm === 'pause';
    while (this.rest >= TICK_MS) {
      this.rest -= TICK_MS;
      const z = o.lockstep.zustand;
      if (z === 'abgebrochen') {
        if (imMatch()) this.bildschirm = 'abbruch';
        this.rest = 0;
        return;
      }
      // zu Ende: nur noch die Explosionen ausklingen lassen
      if (z === 'beendet') this.match.step([]);
      else o.takt(this.bildschirm === 'match');
      if (o.lockstep.zustand === 'beendet' && imMatch()) this.bildschirm = 'ergebnis';
    }
  }
}

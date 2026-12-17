import { KEINE_BONI } from '../sim/techtree';
import { Statistik } from '../app/statistik';
import { beobachte } from '../app/schadenZahlen';
import { berechneFortschritt, verbuche, type FortschrittErgebnis } from '../app/fortschritt';
import { aktuellesProfil, sichereProfil } from '../profil/aktuell';
import { ProfilScreen } from './profilScreen';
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
import { keineVerbindung, type NetzFabrik } from '../net/fabrik';
import type { StartDaten } from '../net/protokoll';
import type { Transport } from '../net/transport';
import type { ChatZustand } from './chatZustand';
import { Creator } from './creator';
import { Garage } from './garage';
import { botAussehen } from '../render/aussehen';
import { TechTreeScreen } from './techTree';
import type { LobbyScreen } from './lobbyScreen';
import { OnlineAblauf } from './onlineAblauf';
import type { OnlineMenue } from './onlineMenue';
import type { MatchDaten, OnlineSpiel } from './onlineMatch';
import { Spieler, rohreAusrichten } from './spieler';
import type { Mission } from '../karriere/missionen';
import { laufAusMatch, verbucheMission, type MissionsErgebnis } from '../karriere/sterne';
import { Tutorial, tutorialStand } from '../karriere/tutorial';
import { KarriereScreen } from './karriere';

/** Alle Bildschirme. Ein neuer kommt hier dazu und in knoepfe(), Tasten und Zeichnen. */
export type Bildschirm =
  | 'home'
  | 'profil'
  | 'creator'
  | 'garage'
  | 'techtree'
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
  // Schnelles 1 gegen 1: du links, der Bot rechts, ohne Wind (Wunsch des Nutzers); deine
  // Tech-Tree-Boni gelten auch hier, der Bot hat die Grundwerte
  const [links, rechts] = startColumns(2);
  return rohreAusrichten(
    Match.create(
      seed,
      [
        { team: 0, col: links!, boni: aktuellesProfil().techtree },
        { team: 1, col: rechts!, boni: KEINE_BONI },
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
  /** Die Garage (Aussehen des Panzers), solange sie offen ist. */
  garage: Garage | null = null;
  /** Der Tech-Tree-Bildschirm, solange er offen ist. */
  techTree: TechTreeScreen | null = null;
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
  /** Schnell-Chat im Online-Match; offline null (Chat aus). */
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
  private aussehenSetzen(): void {
    for (const t of this.match.world.tanks) {
      const lokal = t.id === this.spieler.lokal;
      this.spieler.aussehen.set(t.id, lokal ? aktuellesProfil().aussehen : botAussehen(t.id));
    }
  }

  /** Vom Home-Bildschirm in die Garage. */
  zumGarage(): void {
    this.garage = new Garage();
    this.bildschirm = 'garage';
  }
  /** Aus der Garage zurück: das neue Aussehen gilt gleich auch für die Vorschau im Hintergrund. */
  garageVerlassen(): void {
    this.garage = null;
    this.aussehenSetzen();
    this.bildschirm = 'home';
  }

  /** Neues Match der aktuellen Art mit neuer (oder fester) Map. */
  private naechstesMatch(): Match {
    if (this.art === 'schnell') return neuesMatch(zufallsSeed());
    if (this.art === 'karriere' && this.mission) {
      return rohreAusrichten(matchAus(this.mission.einstellungen, 1, aktuellesProfil().techtree));
    }
    const e = this.einstellungen;
    const wurf = 1 + Math.floor(Math.random() * SEED_MAX);
    // der Code der gespielten Map bleibt im Game Creator zum Weitergeben stehen
    e.letzterCode = codeAus(e, wurf);
    speichereEinstellungen(e);
    return rohreAusrichten(matchAus(e, wurf, aktuellesProfil().techtree));
  }

  /** Vom Home-Bildschirm (oder nach einer Mission) auf die Weltkarte der Karriere. */
  zumKarriere(): void {
    this.art = 'schnell';
    // der Hintergrund ist wieder eine frische Map, nicht das Ende der letzten Mission
    this.matchVorbereiten(neuesMatch(zufallsSeed()));
    this.karriere = new KarriereScreen(aktuellesProfil, this.mission ?? undefined);
    this.bildschirm = 'karriere';
  }
  /** Von der Weltkarte: die Mission als Match starten. */
  missionStarten(m: Mission): void {
    this.mission = m;
    this.art = 'karriere';
    this.matchVorbereiten(this.naechstesMatch());
    this.bildschirm = 'match';
  }

  /** Vom Home-Bildschirm in den Tech-Tree. */
  zumTechTree(): void {
    this.techTree = new TechTreeScreen(aktuellesProfil());
    this.bildschirm = 'techtree';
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

  /** Vom Home-Bildschirm in den Profil-Bildschirm. */
  zumProfil(): void {
    this.profilScreen = new ProfilScreen();
    this.bildschirm = 'profil';
  }

  /** Am Matchende einmal: XP, Waffen-XP und Münzen des eigenen Panzers ins Profil (4.2). */
  private fortschrittVerbuchen(): void {
    const profil = aktuellesProfil();
    const e = berechneFortschritt(this.statistik, this.match.modus, this.spieler.lokal, profil);
    verbuche(profil, e);
    if (this.art === 'karriere' && this.mission) {
      const lauf = laufAusMatch(this.match, this.spieler.lokal, this.aufgegeben);
      this.missionErgebnis = verbucheMission(profil, this.mission, lauf);
    }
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
    this.spielBeenden();
    this.ablauf.beenden();
    this.art = 'schnell';
    this.mission = null;
    this.matchVorbereiten(neuesMatch(zufallsSeed()));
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

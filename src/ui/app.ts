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
import { Creator } from './creator';
import { MENSCH, Spieler, startZiel } from './spieler';

/** Alle Bildschirme. Ein neuer kommt hier dazu und in knoepfe(), Tasten und Zeichnen. */
export type Bildschirm = 'home' | 'creator' | 'match' | 'pause' | 'ergebnis';

/** Schnelles 1 gegen 1 vom Home-Bildschirm oder ein eigenes Match aus dem Game Creator. */
export type MatchArt = 'schnell' | 'eigen';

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

/** Rohre zeigen von Anfang an so, wie der Zielkreis voreingestellt ist. */
function rohreAusrichten(m: Match): Match {
  for (const t of m.world.tanks) t.angle = Math.round(startZiel(t).winkel * 10);
  return m;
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

  /** Vom Home-Bildschirm: die Map im Hintergrund wird gespielt. */
  starten(): void {
    this.art = 'schnell';
    this.matchVorbereiten(this.match);
    this.bildschirm = 'match';
  }
  nochmal(): void {
    this.matchVorbereiten(this.naechstesMatch());
    this.bildschirm = 'match';
  }
  zumMenue(): void {
    this.art = 'schnell';
    this.matchVorbereiten(neuesMatch(zufallsSeed()));
    this.bildschirm = 'home';
  }
  pausieren(): void {
    if (this.bildschirm !== 'match') return;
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
    return this.bildschirm === 'match' && this.match.isActive(MENSCH);
  }

  /** Läuft die Simulation gerade? Im Ergebnis nur noch, um Explosionen ausklingen zu lassen. */
  private laeuft(): boolean {
    return (
      this.bildschirm === 'match' || (this.bildschirm === 'ergebnis' && this.match.phase === 'over')
    );
  }

  /** Simulation so weit vorrücken, wie seit dem letzten Aufruf Zeit vergangen ist. */
  takt(jetzt: number): void {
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

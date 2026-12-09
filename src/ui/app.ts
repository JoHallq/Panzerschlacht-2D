import { Statistik } from '../app/statistik';
import { BOT_LEVELS, type BotLevel } from '../bot/bot';
import { WORLD_W } from '../sim/terrain';
import { Match } from '../sim/turn';
import { Spieler, startZiel } from './spieler';

/** Alle Bildschirme. Ein neuer (z. B. 'creator') kommt hier dazu und in knoepfe(), Tasten und Zeichnen. */
export type Bildschirm = 'home' | 'match' | 'pause' | 'ergebnis';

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

const STARTSPALTEN = [Math.round(WORLD_W * 0.08), Math.round(WORLD_W * 0.92)];
function neuesMatch(seed: number): Match {
  // Übungsmatch gegen den Bot: ohne Wind (Wunsch des Nutzers); Wind gibt es später per Game Creator
  const m = Match.create(
    seed,
    [
      { team: 0, col: STARTSPALTEN[0]! },
      { team: 1, col: STARTSPALTEN[1]! },
    ],
    { windMax: 0 },
  );
  // Rohre zeigen von Anfang an so, wie der Zielkreis voreingestellt ist
  for (const t of m.world.tanks) t.angle = Math.round(startZiel(t.id).winkel * 10);
  return m;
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
  spieler = new Spieler(this.match, this.stufe);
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
    this.aufgegeben = false;
    this.spieler = new Spieler(m, this.stufe);
  }

  /** Vom Home-Bildschirm: die Map im Hintergrund wird gespielt. */
  starten(): void {
    this.matchVorbereiten(this.match);
    this.bildschirm = 'match';
  }
  nochmal(): void {
    this.matchVorbereiten(neuesMatch(zufallsSeed()));
    this.bildschirm = 'match';
  }
  zumMenue(): void {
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
    return (
      this.bildschirm === 'match' &&
      this.match.phase === 'plan' &&
      this.spieler.istMensch(this.match.current)
    );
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
      this.statistik.beobachte(this.match);
      this.rest -= TICK_MS;
      if (this.bildschirm === 'match' && this.match.phase === 'over') this.bildschirm = 'ergebnis';
    }
  }
}

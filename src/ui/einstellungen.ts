/**
 * Einstellungen eines eigenen Matches (Game Creator, 2.3) und wie daraus ein Match entsteht.
 * Der Mensch ist immer Panzer 0 in Team 0. Die Bots folgen als Panzer 1, 2, … in der Reihenfolge
 * der Liste. Im Alle-gegen-alle bekommt jeder Panzer ein eigenes Team (Bot i: Team i).
 * Die Einstellungen werden im Browser gemerkt.
 */
import { BOT_LEVELS, type BotLevel } from '../bot/bot';
import { WIND_MAX } from '../sim/projectile';
import { MAX_TANKS, aufstellung, type Anordnung } from '../sim/setup';
import { Match, type TurnMode } from '../sim/turn';

export type Modus = 'ffa' | 'teams';

export interface BotEintrag {
  /** Team im Modus „teams“ (0 = dein Team, 1 bis 3); im Alle-gegen-alle ohne Bedeutung. */
  team: number;
  stufe: BotLevel;
}

export interface Einstellungen {
  modus: Modus;
  zugsystem: TurnMode;
  /** Zeit zum Fahren und Zielen in Sekunden, 20 bis 40. */
  zugzeit: number;
  rundenLimit: boolean;
  /** Rundenzahl bei Rundenlimit, 3 bis 30. */
  runden: number;
  /** Leben-Faktor 1 bis 4 (200, 400, 600, 800). */
  leben: number;
  /** 1 bis 7 Bots. */
  bots: BotEintrag[];
  /** Startplätze der Teams: gemischt oder in Blöcken (nur im Modus „teams“). */
  anordnung: Anordnung;
  /** Map: zufällig oder fester Seed. */
  mapZufall: boolean;
  seed: number;
  wind: boolean;
  /** Höchste Windstärke 1 bis WIND_MAX. */
  windMax: number;
}

export const MAX_TEAMS = 4;
export const ZUGZEIT = { min: 20, max: 40, schritt: 5 } as const;
export const RUNDEN = { min: 3, max: 30 } as const;
export const LEBEN_BASIS = 200;

export function standardEinstellungen(): Einstellungen {
  return {
    modus: 'teams',
    zugsystem: 'gleichzeitig',
    zugzeit: 30,
    rundenLimit: false,
    runden: 10,
    leben: 1,
    bots: [
      { team: 0, stufe: 'mittel' },
      { team: 1, stufe: 'mittel' },
      { team: 1, stufe: 'mittel' },
    ],
    anordnung: 'gemischt',
    mapZufall: true,
    seed: 1,
    wind: true,
    windMax: WIND_MAX,
  };
}

function ganz(v: unknown, min: number, max: number, std: number): number {
  const n = typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : std;
  return Math.min(max, Math.max(min, n));
}

/** Bringt (auch fremde oder alte) Werte in gültige Grenzen; fehlende Felder bekommen den Standard. */
export function bereinigen(roh: Partial<Einstellungen>): Einstellungen {
  const s = standardEinstellungen();
  const bots = Array.isArray(roh.bots) ? roh.bots : s.bots;
  return {
    modus: roh.modus === 'ffa' ? 'ffa' : roh.modus === 'teams' ? 'teams' : s.modus,
    zugsystem:
      roh.zugsystem === 'einzeln' || roh.zugsystem === 'gleichzeitig' ? roh.zugsystem : s.zugsystem,
    zugzeit: ganz(roh.zugzeit, ZUGZEIT.min, ZUGZEIT.max, s.zugzeit),
    rundenLimit: typeof roh.rundenLimit === 'boolean' ? roh.rundenLimit : s.rundenLimit,
    runden: ganz(roh.runden, RUNDEN.min, RUNDEN.max, s.runden),
    leben: ganz(roh.leben, 1, 4, s.leben),
    bots: (bots.length > 0 ? bots : s.bots).slice(0, MAX_TANKS - 1).map((b) => ({
      team: ganz(b?.team, 0, MAX_TEAMS - 1, 1),
      stufe: BOT_LEVELS.includes(b?.stufe) ? b.stufe : 'mittel',
    })),
    anordnung: roh.anordnung === 'bloecke' ? 'bloecke' : 'gemischt',
    mapZufall: typeof roh.mapZufall === 'boolean' ? roh.mapZufall : s.mapZufall,
    seed: ganz(roh.seed, 1, 999999, s.seed),
    wind: typeof roh.wind === 'boolean' ? roh.wind : s.wind,
    windMax: ganz(roh.windMax, 1, WIND_MAX, s.windMax),
  };
}

/** Team je Panzer (Index = Panzer-id; 0 ist der Mensch). */
export function teamsDerPanzer(e: Einstellungen): number[] {
  if (e.modus === 'ffa') return [0, ...e.bots.map((_, i) => i + 1)];
  return [0, ...e.bots.map((b) => b.team)];
}

/**
 * Lässt sich so spielen? Gibt einen Grund zurück, wenn nicht: Im Modus „teams“ braucht es
 * mindestens ein gegnerisches Team.
 */
export function problem(e: Einstellungen): 'keinGegner' | null {
  return new Set(teamsDerPanzer(e)).size < 2 ? 'keinGegner' : null;
}

/** Neues Match aus den Einstellungen; seed ist die Map (bei mapZufall vom Aufrufer gewürfelt). */
export function matchAus(e: Einstellungen, seed: number): Match {
  const teams = teamsDerPanzer(e);
  const setups = aufstellung(teams, e.modus === 'ffa' ? 'gemischt' : e.anordnung, seed).map(
    (s) => ({ ...s, hp: LEBEN_BASIS * e.leben }),
  );
  return Match.create(seed, setups, {
    turnSeconds: e.zugzeit,
    windMax: e.wind ? e.windMax : 0,
    turnMode: e.zugsystem,
    roundLimit: e.rundenLimit ? e.runden : 0,
  });
}

const SCHLUESSEL = 'panzerschlacht.creator';

export function ladeEinstellungen(): Einstellungen {
  try {
    const roh = localStorage.getItem(SCHLUESSEL);
    if (roh) return bereinigen(JSON.parse(roh) as Partial<Einstellungen>);
  } catch {
    // ohne Speicher oder mit kaputtem Eintrag eben mit Standard
  }
  return standardEinstellungen();
}

export function speichereEinstellungen(e: Einstellungen): void {
  try {
    localStorage.setItem(SCHLUESSEL, JSON.stringify(e));
  } catch {
    // nicht schlimm
  }
}

/**
 * Einstellungen eines eigenen Matches (Game Creator, 2.3) und wie daraus ein Match entsteht.
 * Der Mensch ist immer Panzer 0 in Team 0. Die Bots folgen als Panzer 1, 2, … in der Reihenfolge
 * der Liste. Im Alle-gegen-alle bekommt jeder Panzer ein eigenes Team (Bot i: Team i).
 * Die Einstellungen werden im Browser gemerkt.
 */
import type { BossSetup } from '../sim/bossTypen';
import { KEINE_BONI } from '../sim/techtree';
import { BOT_LEVELS, type BotLevel } from '../bot/bot';
import { WIND_MAX } from '../sim/projectile';
import { LAVA_AB } from '../sim/lava';
import { UMGEBUNGEN, type Umgebungsart } from '../sim/umgebung';
import { MAPS, SEED_MAX, mapAusCode, mapCode, zufallsMap, type MapWahl } from '../sim/maps';
import { SPIEL_MODI, type SpielModus } from '../sim/modus';
import { WAFFEN_POOLS, pruefePool, type WaffenPool } from '../sim/vorrat';
import { MAX_TANKS, aufstellung, type Anordnung } from '../sim/setup';
import { Match, type TurnMode } from '../sim/turn';
import type { TankBoni } from '../sim/worldTypen';

export type Modus = 'ffa' | 'teams';

/**
 * Woher die Map kommt: ganz zufällig (Zufalls-Generator), zufällige vorgefertigte, eine feste
 * vorgefertigte (mapIndex, mit Seed), der Zufalls-Generator mit festem Seed oder ein Map-Code.
 */
export type MapArt = 'zufall' | 'zufallMap' | 'karte' | 'seed' | 'code';
export const MAP_ARTEN: readonly MapArt[] = ['zufall', 'zufallMap', 'karte', 'seed', 'code'];

export interface BotEintrag {
  /** Team im Modus „teams“ (0 = dein Team, 1 bis 3); im Alle-gegen-alle ohne Bedeutung. */
  team: number;
  stufe: BotLevel;
}

export interface Einstellungen {
  /** Spielart: normal, Punkte-Modus, Juggernaut (2.12) oder Training gegen Dummys. */
  spielart: SpielModus;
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
  mapArt: MapArt;
  /** Fest gewählte vorgefertigte Map (Index in MAPS), bei mapArt „karte“. */
  mapIndex: number;
  /** Seed bei den Map-Arten „karte“ und „seed“. */
  seed: number;
  /** Eingegebener Map-Code bei mapArt „code“. */
  mapCode: string;
  /** Code der Map des zuletzt gestarteten Matches, zum Weitergeben. */
  letzterCode: string;
  wind: boolean;
  /** Höchste Windstärke 1 bis WIND_MAX. */
  windMax: number;
  /** Normal, Mond oder Nacht (sim/umgebung.ts). */
  umgebung: Umgebungsart;
  /** Ab dieser Runde steigt die Lava (3 bis 30), 0 = aus. */
  lavaAb: number;
  /** Map-Objekte (2.9, 2.10, 2.13), je an/aus; sie werden jede Runde neu gewürfelt. */
  bumper: boolean;
  felder: boolean;
  portale: boolean;
  /** Waffen: Eigener Pool, Ganzer Pool oder Alle Waffen (2.8). */
  waffen: WaffenPool;
  /** Jeder startet mit je einem Stück von jedem Item (2.11). */
  items: boolean;
  /** Versorgungskisten (Rest von 2.11) an/aus. */
  kisten: boolean;
  /** Tech-Tree-Boni der Menschen wirken im Match (4.4); im Training nie. */
  techtree: boolean;
}

export const MAX_TEAMS = 4;
export const ZUGZEIT = { min: 20, max: 40, schritt: 5 } as const;
export const RUNDEN = { min: 3, max: 30 } as const;
export const LEBEN_BASIS = 200;
/** Längster Map-Code, der eingegeben werden kann (eigene Maps: bis 218 Zeichen). */
export const MAP_CODE_MAX = 240;

export function standardEinstellungen(): Einstellungen {
  return {
    spielart: 'normal',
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
    mapArt: 'zufall',
    mapIndex: 0,
    seed: 1,
    mapCode: '',
    letzterCode: '',
    wind: true,
    windMax: WIND_MAX,
    umgebung: 'normal',
    lavaAb: 0,
    bumper: false,
    felder: false,
    portale: false,
    waffen: 'eigen',
    items: true,
    kisten: true,
    techtree: true,
  };
}

function ganz(v: unknown, min: number, max: number, std: number): number {
  const n = typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : std;
  return Math.min(max, Math.max(min, n));
}

/** Bringt (auch fremde oder alte) Werte in gültige Grenzen; fehlende Felder bekommen den Standard. */
export function bereinigen(
  roh: Partial<Omit<Einstellungen, 'portale'>> & { mapZufall?: boolean; portale?: unknown },
): Einstellungen {
  const s = standardEinstellungen();
  // ältere Einstellungen kannten nur „zufällig“ oder „fester Seed“
  const alteArt: MapArt | undefined =
    typeof roh.mapZufall === 'boolean' ? (roh.mapZufall ? 'zufall' : 'seed') : undefined;
  const bots = Array.isArray(roh.bots) ? roh.bots : s.bots;
  const text = (v: unknown, max: number): string =>
    typeof v === 'string'
      ? v
          .toUpperCase()
          .replace(/[^A-Z0-9-]/g, '')
          .slice(0, max)
      : '';
  return {
    spielart: SPIEL_MODI.includes(roh.spielart as SpielModus)
      ? (roh.spielart as SpielModus)
      : s.spielart,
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
    mapArt: MAP_ARTEN.includes(roh.mapArt as MapArt)
      ? (roh.mapArt as MapArt)
      : (alteArt ?? s.mapArt),
    mapIndex: ganz(roh.mapIndex, 0, MAPS.length - 1, s.mapIndex),
    seed: ganz(roh.seed, 1, SEED_MAX, s.seed),
    mapCode: text(roh.mapCode, MAP_CODE_MAX),
    letzterCode: text(roh.letzterCode, MAP_CODE_MAX),
    wind: typeof roh.wind === 'boolean' ? roh.wind : s.wind,
    windMax: ganz(roh.windMax, 1, WIND_MAX, s.windMax),
    umgebung: UMGEBUNGEN.includes(roh.umgebung as Umgebungsart)
      ? (roh.umgebung as Umgebungsart)
      : s.umgebung,
    lavaAb: roh.lavaAb ? ganz(roh.lavaAb, LAVA_AB.min, LAVA_AB.max, s.lavaAb) : 0,
    bumper: typeof roh.bumper === 'boolean' ? roh.bumper : s.bumper,
    felder: typeof roh.felder === 'boolean' ? roh.felder : s.felder,
    // früher aus/fest/zufällig: fest und zufällig heißen jetzt „an“
    portale:
      typeof roh.portale === 'boolean'
        ? roh.portale
        : roh.portale === 'fest' || roh.portale === 'zufall'
          ? true
          : s.portale,
    waffen: WAFFEN_POOLS.includes(roh.waffen as WaffenPool) ? (roh.waffen as WaffenPool) : s.waffen,
    items: typeof roh.items === 'boolean' ? roh.items : s.items,
    kisten: typeof roh.kisten === 'boolean' ? roh.kisten : s.kisten,
    techtree: typeof roh.techtree === 'boolean' ? roh.techtree : s.techtree,
  };
}

/** Spielt jeder für sich? Im Alle-gegen-alle, im Juggernaut-Modus (einer gegen alle) und im Training. */
export function istFfa(e: Einstellungen): boolean {
  return e.modus === 'ffa' || e.spielart === 'juggernaut' || e.spielart === 'training';
}

/** Hat das Match ein Rundenlimit? Punkte-Modus und Juggernaut spielen immer mit, Training nie. */
export function hatRundenlimit(e: Einstellungen): boolean {
  if (e.spielart === 'training') return false;
  return e.rundenLimit || e.spielart !== 'normal';
}

/** Kann die Lava steigen? Nicht im Punkte-Modus und Training (dort verliert niemand Leben). */
export function hatLava(e: Einstellungen): boolean {
  return e.spielart !== 'punkte' && e.spielart !== 'training';
}

/** Team je Panzer (Index = Panzer-id; 0 ist der Mensch). */
export function teamsDerPanzer(e: Einstellungen): number[] {
  if (istFfa(e)) return [0, ...e.bots.map((_, i) => i + 1)];
  return [0, ...e.bots.map((b) => b.team)];
}

/**
 * Lässt sich so spielen? Gibt einen Grund zurück, wenn nicht: Im Modus „teams“ braucht es
 * mindestens ein gegnerisches Team, ein eingegebener Map-Code muss gültig sein.
 */
export function problem(e: Einstellungen): 'keinGegner' | 'codeUngueltig' | null {
  if (e.mapArt === 'code' && mapAusCode(e.mapCode) === null) return 'codeUngueltig';
  return new Set(teamsDerPanzer(e)).size < 2 ? 'keinGegner' : null;
}

/**
 * Die Map zu den Einstellungen. wurf ist der Zufallswert (1 bis SEED_MAX) für die zufälligen
 * Arten; mit ihm wird auch die vorgefertigte Map gewürfelt.
 */
export function mapWahl(e: Einstellungen, wurf: number): MapWahl {
  switch (e.mapArt) {
    case 'zufallMap':
      return { params: MAPS[wurf % MAPS.length]!.params, seed: wurf };
    case 'karte':
      return { params: MAPS[e.mapIndex]!.params, seed: e.seed };
    case 'seed':
      return zufallsMap(e.seed);
    case 'code':
      return mapAusCode(e.mapCode) ?? zufallsMap(wurf);
    default:
      return zufallsMap(wurf);
  }
}

/** Eigener Pool eines Panzers fürs Setup: nur bei Pool „eigen“ und nur, wenn er gültig ist (sonst alle Waffen). */
function poolVon(e: Einstellungen, roh: readonly number[] | undefined): { pool?: number[] } {
  const pool = e.waffen === 'eigen' ? pruefePool(roh) : undefined;
  return pool ? { pool } : {};
}

/**
 * Neues Match aus den Einstellungen; wurf ist der vom Aufrufer gewürfelte Zufallswert für die Map.
 * techtree: die Punkte des Menschen (Panzer 0) aus dem Profil; wirken nur, wenn der Schalter an ist.
 * pool: sein eigener Waffen-Pool aus dem Profil; wirkt nur bei Pool „eigen“ (Bots ziehen immer aus allen).
 * boss: macht den ersten Bot (Panzer 1) zum Boss (Karriere).
 */
export function matchAus(
  e: Einstellungen,
  wurf: number,
  techtree?: TankBoni,
  pool?: readonly number[],
  boss?: BossSetup,
): Match {
  return matchAusTeams(e, teamsDerPanzer(e), wurf, [techtree], [pool], [undefined, boss]);
}

/**
 * Wie matchAus, aber mit eigenen Teams je Panzer (online: mehrere Menschen, jeder mit Team).
 * boni: Tech-Tree-Punkte je Panzer-id (Bots: keine); gelten nur bei e.techtree und nie im Training.
 * lebenProzent: Startleben je Panzer in Prozent (Karriere), fehlt = 100.
 */
export function matchAusTeams(
  e: Einstellungen,
  teams: readonly number[],
  wurf: number,
  boni: readonly (TankBoni | undefined)[] = [],
  pools: readonly (readonly number[] | undefined)[] = [],
  bosse: readonly (BossSetup | undefined)[] = [],
  lebenProzent: readonly (number | undefined)[] = [],
): Match {
  const wahl = mapWahl(e, wurf);
  const mitBoni = e.techtree && e.spielart !== 'training';
  const setups = aufstellung(teams, istFfa(e) ? 'gemischt' : e.anordnung, wahl.seed).map(
    (s, i) => ({
      ...s,
      hp: Math.floor((LEBEN_BASIS * e.leben * (lebenProzent[i] ?? 100)) / 100),
      // jeder Panzer bekommt Boni, wer keine Punkte hat (Bots, Schalter aus) die Grundwerte mit 2 % Krit
      boni: (mitBoni && boni[i]) || KEINE_BONI,
      ...poolVon(e, pools[i]),
      ...(bosse[i] ? { boss: bosse[i] } : {}),
    }),
  );
  return Match.create(wahl.seed, setups, {
    turnSeconds: e.zugzeit,
    windMax: e.wind ? e.windMax : 0,
    umgebung: e.umgebung,
    lavaAb: hatLava(e) ? e.lavaAb : 0,
    turnMode: e.zugsystem,
    roundLimit: hatRundenlimit(e) ? e.runden : 0,
    modus: e.spielart,
    map: wahl.params,
    objekte: { bumper: e.bumper, felder: e.felder, portale: e.portale, kisten: e.kisten },
    waffen: e.waffen,
    items: e.items,
  });
}

/** Der Map-Code der Map, die matchAus(e, wurf) benutzt. */
export function codeAus(e: Einstellungen, wurf: number): string {
  return mapCode(mapWahl(e, wurf));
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

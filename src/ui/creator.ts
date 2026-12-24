/**
 * Der Bildschirm „Eigenes Match“: hält die Einstellungen, setzt Klicks und Tasten in Änderungen um
 * (immer in den Grenzen von einstellungen.ts) und speichert sie. Layout und Zeichnen: render/creator.ts.
 */
import { BOT_LEVELS } from '../bot/bot';
import { type Knopf } from '../render/menu';
import { creatorLayout, zeichneCreator } from '../render/creator';
import { kopierCode } from '../render/creatorLayout';
import { mapAusCode } from '../sim/maps';
import { MAPS, SEED_MAX } from '../sim/maps';
import { SPIEL_MODI } from '../sim/modus';
import { WIND_MAX } from '../sim/projectile';
import { LAVA_AB } from '../sim/lava';
import { UMGEBUNGEN } from '../sim/umgebung';
import { WAFFEN_POOLS } from '../sim/vorrat';
import { MAX_TANKS } from '../sim/setup';
import {
  MAP_CODE_MAX,
  MAX_TEAMS,
  RUNDEN,
  ZUGZEIT,
  problem,
  speichereEinstellungen,
  type MapArt,
  type Einstellungen,
} from './einstellungen';

/** „text“: Eine Taste wurde als Eingabe in den Map-Code verbraucht. */
export type CreatorAktion = 'start' | 'zurueck' | 'editor' | 'text' | null;

type MapAuswahl = { art: MapArt; index: number };

/** Alle Möglichkeiten der Zeile MAP in der Reihenfolge der Pfeile. */
const MAP_AUSWAHL: readonly MapAuswahl[] = [
  { art: 'zufall', index: 0 },
  { art: 'zufallMap', index: 0 },
  ...MAPS.map((_, index) => ({ art: 'karte' as const, index })),
  { art: 'seed', index: 0 },
  { art: 'code', index: 0 },
];

function begrenze(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

/** Reihum in einer Liste weiterschalten (dir = ±1). */
function reihum<T>(liste: readonly T[], aktuell: T, dir: number): T {
  const i = liste.indexOf(aktuell);
  return liste[(i + dir + liste.length) % liste.length]!;
}

/** Wert um dir ändern; Rundenlimit und Wind haben vor dem kleinsten Wert ein „Aus“. */
function mitAus(
  an: boolean,
  wert: number,
  min: number,
  max: number,
  dir: number,
): [boolean, number] {
  if (!an) return dir > 0 ? [true, min] : [false, wert];
  if (wert + dir < min) return [false, wert];
  return [true, begrenze(wert + dir, min, max)];
}

export class Creator {
  constructor(public e: Einstellungen) {}

  knoepfe(): Knopf[] {
    return creatorLayout(this.e).knoepfe;
  }

  klick(id: string): CreatorAktion {
    // nur Knöpfe, die es gerade gibt, haben eine Wirkung
    if (!this.knoepfe().some((k) => k.id === id)) return null;
    if (id === 'zurueck' || id === 'editor') return id;
    if (id === 'kopieren') {
      void navigator.clipboard?.writeText(kopierCode(this.e)).catch(() => {});
      return null;
    }
    if (id === 'spielen') return problem(this.e) === null ? 'start' : null;
    this.aendere(id);
    speichereEinstellungen(this.e);
    return null;
  }

  taste(key: string): CreatorAktion {
    // Im Map-Code wird getippt: Zeichen und Rücktaste
    if (this.e.mapArt === 'code') {
      if (key === 'Backspace') {
        this.e.mapCode = this.e.mapCode.slice(0, -1);
        speichereEinstellungen(this.e);
        return 'text';
      }
      if (/^[a-zA-Z0-9-]$/.test(key)) return this.einfuegen(key);
    }
    if (key === 'Enter') return this.klick('spielen');
    if (key === 'Escape') return this.klick('zurueck');
    return null;
  }

  /** Text (Tippen oder Einfügen) in den Map-Code übernehmen; nur wenn die Map-Art „Map-Code“ gewählt ist. */
  einfuegen(text: string): CreatorAktion {
    if (this.e.mapArt !== 'code') return null;
    const sauber = text.toUpperCase().replace(/[^A-Z0-9-]/g, '');
    // ein ganzer gültiger Code ersetzt den alten, alles andere wird angehängt
    const neu = mapAusCode(sauber) ? sauber : this.e.mapCode + sauber;
    this.e.mapCode = neu.slice(0, MAP_CODE_MAX);
    speichereEinstellungen(this.e);
    return 'text';
  }

  zeichne(c: CanvasRenderingContext2D, hover: string | null): void {
    zeichneCreator(c, creatorLayout(this.e), hover);
  }

  /** Eine Änderung aus einem Knopf (z. B. „wind:+“) auf die Einstellungen anwenden. */
  aendere(id: string): void {
    const e = this.e;
    if (id === 'bot+') {
      if (e.bots.length < MAX_TANKS - 1) e.bots.push({ team: 1, stufe: 'mittel' });
      return;
    }
    if (id === 'map:wuerfeln') {
      e.seed = 1 + Math.floor(Math.random() * SEED_MAX);
      return;
    }
    const teile = id.split(':');
    if (teile[0] === 'bot') {
      this.aendereBot(Number(teile[1]), teile[2]!, teile[3] === '+' ? 1 : -1);
      return;
    }
    const dir = teile[1] === '+' ? 1 : -1;
    switch (teile[0]) {
      case 'spielart':
        e.spielart = reihum(SPIEL_MODI, e.spielart, dir);
        break;
      case 'modus':
        e.modus = e.modus === 'ffa' ? 'teams' : 'ffa';
        break;
      case 'zugsystem':
        e.zugsystem = e.zugsystem === 'einzeln' ? 'gleichzeitig' : 'einzeln';
        break;
      case 'zugzeit':
        e.zugzeit = begrenze(e.zugzeit + dir * ZUGZEIT.schritt, ZUGZEIT.min, ZUGZEIT.max);
        break;
      case 'rundenlimit':
        // Punkte-Modus und Juggernaut haben immer ein Rundenlimit, also kein „Aus“
        if (e.spielart !== 'normal') e.runden = begrenze(e.runden + dir, RUNDEN.min, RUNDEN.max);
        else
          [e.rundenLimit, e.runden] = mitAus(e.rundenLimit, e.runden, RUNDEN.min, RUNDEN.max, dir);
        break;
      case 'leben':
        e.leben = begrenze(e.leben + dir, 1, 4);
        break;
      case 'startplaetze':
        e.anordnung = e.anordnung === 'gemischt' ? 'bloecke' : 'gemischt';
        break;
      case 'map': {
        const i = MAP_AUSWAHL.findIndex(
          (m) => m.art === e.mapArt && (m.art !== 'karte' || m.index === e.mapIndex),
        );
        const neu = reihum(MAP_AUSWAHL, MAP_AUSWAHL[i]!, dir);
        e.mapArt = neu.art;
        if (neu.art === 'karte') e.mapIndex = neu.index;
        break;
      }
      case 'seed':
        e.seed = begrenze(e.seed + dir, 1, SEED_MAX);
        break;
      case 'bumper':
        e.bumper = !e.bumper;
        break;
      case 'felder':
        e.felder = !e.felder;
        break;
      case 'portale':
        e.portale = !e.portale;
        break;
      case 'wind':
        [e.wind, e.windMax] = mitAus(e.wind, e.windMax, 1, WIND_MAX, dir);
        break;
      case 'umgebung':
        e.umgebung = reihum(UMGEBUNGEN, e.umgebung, dir);
        break;
      case 'lava': {
        const ab = e.lavaAb || LAVA_AB.min;
        const [an, neu] = mitAus(e.lavaAb > 0, ab, LAVA_AB.min, LAVA_AB.max, dir);
        e.lavaAb = an ? neu : 0;
        break;
      }
      case 'waffen':
        e.waffen = reihum(WAFFEN_POOLS, e.waffen, dir);
        break;
      case 'kisten':
        e.kisten = !e.kisten;
        break;
      case 'techtree':
        e.techtree = !e.techtree;
        break;
      case 'items':
        e.items = !e.items;
        break;
    }
  }

  private aendereBot(i: number, was: string, dir: number): void {
    const bots = this.e.bots;
    const b = bots[i];
    if (!b) return;
    if (was === 'weg') {
      if (bots.length > 1) bots.splice(i, 1);
    } else if (was === 'team') {
      b.team = (b.team + dir + MAX_TEAMS) % MAX_TEAMS;
    } else if (was === 'stufe') {
      b.stufe = reihum(BOT_LEVELS, b.stufe, dir);
    }
  }
}

/**
 * Der Bildschirm „Eigenes Match“: hält die Einstellungen, setzt Klicks und Tasten in Änderungen um
 * (immer in den Grenzen von einstellungen.ts) und speichert sie. Layout und Zeichnen: render/creator.ts.
 */
import { BOT_LEVELS } from '../bot/bot';
import { type Knopf } from '../render/menu';
import { creatorLayout, zeichneCreator } from '../render/creator';
import { WIND_MAX } from '../sim/projectile';
import { MAX_TANKS } from '../sim/setup';
import {
  MAX_TEAMS,
  RUNDEN,
  ZUGZEIT,
  problem,
  speichereEinstellungen,
  type Einstellungen,
} from './einstellungen';

export type CreatorAktion = 'start' | 'zurueck' | null;

const SEED_MAX = 999999;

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
    if (id === 'zurueck') return 'zurueck';
    if (id === 'spielen') return problem(this.e) === null ? 'start' : null;
    this.aendere(id);
    speichereEinstellungen(this.e);
    return null;
  }

  taste(key: string): CreatorAktion {
    if (key === 'Enter') return this.klick('spielen');
    if (key === 'Escape') return this.klick('zurueck');
    return null;
  }

  zeichne(c: CanvasRenderingContext2D, hover: string | null): void {
    zeichneCreator(c, creatorLayout(this.e), hover);
  }

  private aendere(id: string): void {
    const e = this.e;
    if (id === 'bot+') {
      if (e.bots.length < MAX_TANKS - 1) e.bots.push({ team: 1, stufe: 'mittel' });
      return;
    }
    if (id === 'map:wuerfeln') {
      e.mapZufall = false;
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
        [e.rundenLimit, e.runden] = mitAus(e.rundenLimit, e.runden, RUNDEN.min, RUNDEN.max, dir);
        break;
      case 'leben':
        e.leben = begrenze(e.leben + dir, 1, 4);
        break;
      case 'startplaetze':
        e.anordnung = e.anordnung === 'gemischt' ? 'bloecke' : 'gemischt';
        break;
      case 'map':
        if (e.mapZufall) {
          if (dir > 0) e.mapZufall = false;
        } else if (dir < 0 && e.seed <= 1) {
          e.mapZufall = true;
        } else {
          e.seed = begrenze(e.seed + dir, 1, SEED_MAX);
        }
        break;
      case 'wind':
        [e.wind, e.windMax] = mitAus(e.wind, e.windMax, 1, WIND_MAX, dir);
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

/** Welche Klänge zu den Ereignissen eines Bildes gehören (reine Funktion, ohne Web Audio). */
import type { Ereignis } from '../app/ereignisse';
import { weapon } from '../sim/weapons';
import { WORLD_W } from '../sim/terrain';
import { schussKlang, type KlangName } from './klaenge';

export interface Wunsch {
  klang: KlangName;
  laut: number;
  hoehe: number;
  streck: number;
  /** −1 links bis 1 rechts. */
  pan: number;
  /** Höhere Werte kommen zuerst dran, wenn die Stimmen knapp werden. */
  rang: number;
}

/** Wer zuhört: der eigene Panzer und wo die Panzer stehen. */
export interface Hoerer {
  id: number;
  team: number;
  xVon(tankId: number): number;
}

/** Ab diesem Rang klingt ein Ereignis auch, wenn schon viel los ist. */
export const RANG_WICHTIG = 8;

export function panVon(x: number): number {
  return Math.max(-1, Math.min(1, (x / WORLD_W) * 2 - 1)) * 0.7;
}

const klemme = (w: number, von: number, bis: number): number => Math.max(von, Math.min(bis, w));

function wunsch(klang: KlangName, rang: number, x: number, rest: Partial<Wunsch> = {}): Wunsch {
  return { klang, rang, pan: panVon(x), laut: 1, hoehe: 1, streck: 1, ...rest };
}

function fuer(e: Ereignis, h: Hoerer): Wunsch | null {
  const mitte = WORLD_W / 2;
  switch (e.art) {
    case 'schuss': {
      const s = schussKlang(weapon(e.weapon));
      return wunsch(s.klang, 5, e.x, { hoehe: s.hoehe, laut: s.laut });
    }
    case 'teil':
      return wunsch('teil', 1, e.x);
    case 'explosion':
      // je größer der Radius, desto tiefer, lauter und länger
      return wunsch('explosion', 6, e.x, {
        hoehe: klemme((31 / Math.max(1, e.r)) ** 0.6, 0.5, 1.5),
        laut: klemme(0.3 + e.r / 85, 0.35, 1),
        streck: klemme(e.r / 41, 0.55, 1.8),
      });
    case 'wand':
      return wunsch('wand', 2, e.side < 0 ? 0 : WORLD_W);
    case 'schaden':
      return wunsch(e.krit ? 'krit' : 'treffer', e.krit ? 7 : 4, h.xVon(e.tankId), {
        laut: klemme(0.6 + e.wert / 80, 0.6, 1),
      });
    case 'kiste':
      return wunsch('kiste', 7, h.xVon(e.tankId));
    case 'zerstoert':
      return wunsch('zerstoert', 9, h.xVon(e.tankId));
    case 'zug':
      return e.aktiv.includes(h.id) ? wunsch('zug', 8, mitte) : null;
    case 'ende': {
      const klang = e.winner < 0 ? 'unentschieden' : e.winner === h.team ? 'sieg' : 'niederlage';
      return wunsch(klang, 10, mitte);
    }
  }
}

export function klaengeFuer(ereignisse: readonly Ereignis[], h: Hoerer): Wunsch[] {
  return ereignisse.flatMap((e) => {
    const w = fuer(e, h);
    if (!w) return [];
    // unter jedem Schuss liegt derselbe dunkle Schlag
    return e.art === 'schuss' ? [w, { ...w, klang: 'abschuss' as const }] : [w];
  });
}

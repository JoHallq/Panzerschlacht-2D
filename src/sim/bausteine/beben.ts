/**
 * Beben mit Ebnen (Rüttelplatte, Großes Rütteln). Wirkt sofort beim Abfeuern, ohne Geschoss: Es
 * geht vom Schützen aus, und jeder lebende Gegner des Schützen (anderes Team) nimmt den
 * Waffenschaden, der Schütze und sein Team nicht. Danach ebnet das Beben `dauer` Ticks lang das Gelände der ganzen Karte ein: alle
 * `takt` Ticks wird jede Oberfläche um höchstens `schritt` Pixel zum Mittel ihrer Nachbarn
 * (`weite` Pixel nach jeder Seite) hin verschoben.
 * Zustand: beben.dauer, .takt, .weite, .schritt, .schaden.
 */
import { clamp } from '../fixed';
import { tankCol, tankFoot } from '../tank';
import { AIR, DIRT, ROCK_H, type Terrain } from '../terrain';
import type { Baustein } from './typ';
import { wert } from './p4hilfe';

/**
 * Ein Durchgang Einebnen über die ganze Breite, nur über die Maske: Spitzen werden abgetragen,
 * Mulden mit Erde gefüllt. Es ändern sich nur Pixel an der Oberfläche, es entsteht keine
 * Erde in der Luft, also muss nichts nachrutschen. Gibt die Zahl geänderter Pixel zurück.
 */
export function ebneEin(t: Terrain, weite: number, schritt: number): number {
  const w = t.width;
  const grenze = t.height - ROCK_H;
  const oben = new Int32Array(w);
  const summe = new Int32Array(w + 1);
  for (let x = 0; x < w; x++) {
    oben[x] = Math.min(t.surfaceY(x), grenze);
    summe[x + 1] = summe[x]! + oben[x]!;
  }
  let geaendert = 0;
  for (let x = 0; x < w; x++) {
    const s = oben[x]!;
    if (s >= grenze) continue;
    const lo = Math.max(0, x - weite);
    const hi = Math.min(w - 1, x + weite);
    const mittel = Math.floor((summe[hi + 1]! - summe[lo]!) / (hi - lo + 1));
    const d = clamp(mittel - s, -schritt, schritt);
    if (d > 0) {
      // Spitze abtragen: die obersten d Erdpixel werden Luft
      for (let y = s; y < s + d && y < grenze; y++) {
        t.mask[y * w + x] = AIR;
        geaendert++;
      }
    } else if (d < 0) {
      // Mulde füllen: d Pixel Erde über die Oberfläche
      for (let y = s - 1; y >= s + d && y >= 0; y--) {
        t.mask[y * w + x] = DIRT;
        geaendert++;
      }
    }
  }
  if (geaendert > 0) t.version++;
  return geaendert;
}

export const beben: Baustein = {
  art: 'beben',
  sofort(t, ref, w, welt) {
    welt.addEffekt({
      art: 'beben',
      owner: t.id,
      weapon: w.id,
      x: tankCol(t),
      y: tankFoot(t),
      st: {
        'beben.dauer': wert(ref, 'dauer', 36),
        'beben.takt': wert(ref, 'takt', 3),
        'beben.weite': wert(ref, 'weite', 10),
        'beben.schritt': wert(ref, 'schritt', 2),
        'beben.schaden': w.damage,
      },
    });
  },
  effekt(e, welt) {
    const st = e.st;
    if (e.age === 0) {
      const team = welt.tank(e.owner)?.team;
      for (const t of welt.tanks) {
        if (t.hp > 0 && t.team !== team) {
          welt.hurt(t, st['beben.schaden']! * e.boost, { shooter: e.owner, weapon: e.weapon });
        }
      }
    }
    if (e.age % st['beben.takt']! === 0) {
      ebneEin(welt.terrain, st['beben.weite']!, st['beben.schritt']!);
    }
    return e.age + 1 < st['beben.dauer']!;
  },
};

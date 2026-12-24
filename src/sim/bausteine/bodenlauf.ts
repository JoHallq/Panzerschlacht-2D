/**
 * Gemeinsame Bewegung am Boden entlang für Rollen und Rutschen. Das Geschoss bleibt Pixel für
 * Pixel am Gelände: bergauf über jede noch so steile Wand (höchstens KLETTERN Pixel pro Schritt),
 * bergab bis FALLEN Pixel, danach fliegt es wieder frei. Ändert nur das Geschoss (Haken flug), deshalb rechnet der Bot es mit.
 *
 * Zustand im Geschoss (st), mit dem Namen des Bausteins als Vorsatz `pre`:
 * `<pre>.an` (1 = läuft am Boden), `<pre>.dir` (-1 links, 1 rechts), `<pre>.acc` (Rest des
 * Tempos in 1/256 Pixel), `<pre>.weg` (bisheriger Weg in Pixeln).
 */
import { beruehrtPanzer, kontaktRadius, type Punkt } from '../kontakt';
import { MAX_FLIGHT, SUB_ONE, type FlightResult, type Projectile } from '../projectile';
import type { Terrain } from '../terrain';
import type { Umgebung } from './typ';

/** Bergauf höchstens so viele Pixel pro Schritt; steilere Wände klettert es in mehreren Schritten hoch. */
export const KLETTERN = 3;
/** So schnell geht es an einer Wand mindestens hoch (1/256 Pixel pro Tick, mal KLETTERN). */
const KLETTER_TEMPO = 512;
/** So tief geht es bergab, bevor das Geschoss frei fällt. */
export const FALLEN = 3;
/** Spur: wie in projectile.ts alle 2 Ticks ein Punkt. */
const TRAIL_EVERY = 2;

/** Läuft das Geschoss gerade am Boden? */
export function laeuft(p: Projectile, pre: string): boolean {
  return p.st[`${pre}.an`] === 1;
}

/**
 * Setzt das Geschoss auf den Boden: ab jetzt rechnet laufTick. Richtung `dir` (-1 oder 1),
 * bleibt sie schon gesetzt (Wiederlandung nach freiem Fall), ändert sie sich nicht.
 */
export function startLauf(p: Projectile, pre: string, dir: number): void {
  p.st[`${pre}.an`] = 1;
  if (!p.st[`${pre}.dir`]) p.st[`${pre}.dir`] = dir;
  p.vx = 0;
  p.vy = 0;
}

/** Steht das Geschoss vor einer Wand, die höher ist als ein Schritt? */
export function anWand(p: Projectile, pre: string, t: Terrain): boolean {
  const x = Math.floor(p.x / SUB_ONE) + (p.st[`${pre}.dir`] ?? 1);
  const y = Math.floor(p.y / SUB_ONE);
  return x >= 0 && x < t.width && y > KLETTERN && wandHoehe(t, x, y) > KLETTERN;
}

/** So viele Pixel über y ist Spalte x noch fest, höchstens KLETTERN + 1 (0 = frei). */
function wandHoehe(t: Terrain, x: number, y: number): number {
  let k = 0;
  while (k <= KLETTERN && t.isSolid(x, y - k)) k++;
  return k;
}

export function laufWeg(p: Projectile, pre: string): number {
  return p.st[`${pre}.weg`] ?? 0;
}

/** Berührt das Geschoss bei (x, y) einen Panzer? */
function panzerAn(
  p: Projectile,
  umg: Umgebung,
  x: number,
  y: number,
  r: number,
): Punkt | undefined {
  let treffer: Punkt | undefined;
  for (const tk of umg.tanks) {
    if (tk.hp <= 0 || (tk.id === p.owner && !p.leftOwner)) continue;
    treffer = beruehrtPanzer(tk, x, y, r) ?? treffer;
  }
  return treffer;
}

/**
 * Ein Tick am Boden entlang mit dem Tempo `tempo` (1/256 Pixel pro Tick). Endet der Lauf
 * (Tempo 0, Weg `wegMax` erreicht, Kartenrand), explodiert das Geschoss am Boden.
 * An einer steilen Wand klettert es hoch, ohne dass der Weg zählt oder das Tempo ausgeht.
 * Trifft es einen Panzer, ist das ein Panzertreffer. Fällt der Boden weg, fliegt es mit dem Tempo
 * frei weiter (`<pre>.an` wird 0, der nächste Bodenkontakt startet den Lauf neu).
 */
export function laufTick(
  p: Projectile,
  umg: Umgebung,
  pre: string,
  tempo: number,
  wegMax: number,
): FlightResult {
  const st = p.st;
  const dir = st[`${pre}.dir`] ?? 1;
  const t = umg.terrain;
  const wand = anWand(p, pre, t);
  const acc = (st[`${pre}.acc`] ?? 0) + Math.max(wand ? KLETTER_TEMPO : 0, tempo);
  let n = Math.floor(acc / 256);
  st[`${pre}.acc`] = acc - n * 256;
  let weg = st[`${pre}.weg`] ?? 0;
  let x = Math.floor(p.x / SUB_ONE);
  let y = Math.floor(p.y / SUB_ONE);
  let ende = tempo <= 0 && !wand;
  let luft = false;
  let treffer: Punkt | undefined;
  const radius = kontaktRadius(p);
  for (; n > 0 && !ende && !luft && !treffer; n--) {
    if (weg >= wegMax) {
      ende = true;
      break;
    }
    const nx = x + dir;
    if (nx < 0 || nx >= t.width) {
      ende = true;
      break;
    }
    let ny = y;
    if (t.isSolid(nx, ny)) {
      const k = wandHoehe(t, nx, y);
      if (k > KLETTERN) {
        // steile Wand: senkrecht hoch, vorwärts geht es erst oben
        y -= KLETTERN;
        treffer = panzerAn(p, umg, x, y, radius);
        continue;
      }
      ny = y - k;
    } else {
      let k = 0;
      while (k < FALLEN && !t.isSolid(nx, ny + 1)) {
        ny++;
        k++;
      }
      if (!t.isSolid(nx, ny + 1)) luft = true;
    }
    x = nx;
    y = ny;
    weg++;
    treffer = panzerAn(p, umg, x, y, radius);
  }
  st[`${pre}.weg`] = weg;
  p.x = x * SUB_ONE + SUB_ONE / 2;
  p.y = y * SUB_ONE + SUB_ONE / 2;
  p.age++;
  if (p.age % TRAIL_EVERY === 0) p.trail.push(x, y);
  if (treffer) return { kind: 'hit', x: treffer.x, y: treffer.y, tank: true };
  if (ende || weg >= wegMax) return { kind: 'hit', x, y: y + 1, tank: false };
  if (luft) {
    st[`${pre}.an`] = 0;
    p.vx = dir * tempo * 16;
    p.vy = 0;
  }
  if (p.age >= MAX_FLIGHT) return { kind: 'gone' };
  return { kind: 'fly' };
}

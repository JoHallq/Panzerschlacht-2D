/**
 * Gemeinsame Bewegung am Boden entlang für Rollen und Rutschen. Das Geschoss bleibt Pixel für
 * Pixel am Gelände: bergauf bis KLETTERN Pixel pro Schritt, bergab bis FALLEN Pixel, danach
 * fliegt es wieder frei. Ändert nur das Geschoss (Haken flug), deshalb rechnet der Bot es mit.
 *
 * Zustand im Geschoss (st), mit dem Namen des Bausteins als Vorsatz `pre`:
 * `<pre>.an` (1 = läuft am Boden), `<pre>.dir` (-1 links, 1 rechts), `<pre>.acc` (Rest des
 * Tempos in 1/256 Pixel), `<pre>.weg` (bisheriger Weg in Pixeln).
 */
import { MAX_FLIGHT, SUB_ONE, inHitbox, type FlightResult, type Projectile } from '../projectile';
import type { Umgebung } from './typ';

/** So steil geht es bergauf: höchstens so viele Pixel pro waagerechtem Schritt. */
export const KLETTERN = 3;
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

export function laufWeg(p: Projectile, pre: string): number {
  return p.st[`${pre}.weg`] ?? 0;
}

/**
 * Ein Tick am Boden entlang mit dem Tempo `tempo` (1/256 Pixel pro Tick). Endet der Lauf
 * (Tempo 0, Weg `wegMax` erreicht, Wand zu steil, Kartenrand), explodiert das Geschoss am Boden.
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
  const acc = (st[`${pre}.acc`] ?? 0) + Math.max(0, tempo);
  let n = Math.floor(acc / 256);
  st[`${pre}.acc`] = acc - n * 256;
  let weg = st[`${pre}.weg`] ?? 0;
  let x = Math.floor(p.x / SUB_ONE);
  let y = Math.floor(p.y / SUB_ONE);
  let ende = tempo <= 0;
  let luft = false;
  let treffer = false;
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
      let k = 1;
      while (k <= KLETTERN && t.isSolid(nx, y - k)) k++;
      if (k > KLETTERN) {
        ende = true;
        break;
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
    for (const tk of umg.tanks) {
      if (tk.hp <= 0 || (tk.id === p.owner && !p.leftOwner)) continue;
      if (inHitbox(tk, x, y)) treffer = true;
    }
  }
  st[`${pre}.weg`] = weg;
  p.x = x * SUB_ONE + SUB_ONE / 2;
  p.y = y * SUB_ONE + SUB_ONE / 2;
  p.age++;
  if (p.age % TRAIL_EVERY === 0) p.trail.push(x, y);
  if (treffer) return { kind: 'hit', x, y, tank: true };
  if (ende || weg >= wegMax) return { kind: 'hit', x, y: y + 1, tank: false };
  if (luft) {
    st[`${pre}.an`] = 0;
    p.vx = dir * tempo * 16;
    p.vy = 0;
  }
  if (p.age >= MAX_FLIGHT) return { kind: 'gone' };
  return { kind: 'fly' };
}

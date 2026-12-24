/**
 * Leuchtsignal (Luftpost, Ananasregen, Kakteenhagel, Untergrundbewegung …): Die Waffe schießt
 * eine Markierung. Sie hüpft am Boden noch HUEPFER-mal klein weiter und explodiert nicht; an ihrer Landestelle entsteht ein Effekt, der nach
 * `verzoegerung` Ticks (Vorgabe 45) den Angriff auslöst:
 * - angriff 'oben' (Vorgabe): `n` Bomben fallen senkrecht und windfest vom oberen Bildrand.
 * - angriff 'unten': `n` Wühlmäuse steigen `tiefe` Pixel unter der Oberfläche auf und
 *   explodieren dort, wo sie aus dem Boden kommen (braucht den Baustein wuehlen mit aktiv: 0).
 * Die Bomben sind Geschosse der Waffe (ihre anderen Bausteine wirken, z. B. aufteilen bei den
 * Kakteen). Sie liegen waagerecht `abstand` Pixel auseinander. ordnung 'reihe' (Vorgabe): von
 * links nach rechts, gleichmäßig um die Markierung; 'mitte': Mitte, links, rechts, dann
 * abwechselnd weiter nach außen. `takt` Ticks liegen zwischen den Bomben (0 = alle zugleich).
 * `schaden` und `radius` gelten für jede Bombe (Vorgabe: die der Waffe). Mit `gross: 1` kommt
 * zuletzt eine große Bombe in der Mitte (`grossSchaden`, `grossRadius`); mit `kleinHeil: 1`
 * lassen die anderen das Gelände heil.
 * Zustand der Effekte: leuchtsignal.angriff (1 oben, 2 unten), .n, .gesamt, .i, .abstand,
 * .takt, .verz, .ordnung, .schaden, .radius, .gross, .grossSchaden, .grossRadius, .tiefe.
 * Fliegt die Markierung durch ein x2- oder x3-Feld, gilt der Faktor für jede ihrer Bomben.
 * Zustand der Markierung: leuchtsignal.huepfer (bisherige Hüpfer).
 * Zustand der Bomben: leuchtsignal.bombe (1 von oben, 2 von unten).
 * Die aufsteigenden Wühlmäuse fliegen und explodieren über den Baustein wuehlen.
 */
import { SUB_ONE, bounce, surfaceNormal, type Projectile } from '../projectile';
import { ROCK_H } from '../terrain';
import { bausteineVon } from './index';
import { weapon } from '../weapons';
import { clamp } from '../fixed';
import type { Baustein, Effekt } from './typ';
import type { World } from '../world';
import { geschossAusEffekt, wert } from './p3hilfe';

/** Fallgeschwindigkeit der Bomben beim Start (Pixel pro Tick), dazu kommt die Schwerkraft. */
const START_FALL = 4;
/** Steiggeschwindigkeit der aufsteigenden Wühlmäuse. */
const STEIGEN = 3;
/** So hoch über dem Bild starten die Bomben. */
const OBEN = -8;

/** So oft hüpft die Markierung am Boden weiter, jedes Mal mit einem Drittel des Tempos. */
export const HUEPFER = 2;

/** Waagerechter Versatz der Bombe i von n (Pixel). */
function versatz(st: Record<string, number>, i: number): number {
  const n = st['leuchtsignal.n']!;
  const a = st['leuchtsignal.abstand']!;
  if (i >= n) return 0; // die große Bombe
  if (st['leuchtsignal.ordnung'] === 1) {
    const k = (i + 1) >> 1;
    return i % 2 === 1 ? -k * a : k * a;
  }
  return Math.trunc(((2 * i - (n - 1)) * a) / 2);
}

function werfen(e: Effekt, welt: World, i: number): void {
  const st = e.st;
  const t = welt.terrain;
  const gross = i >= st['leuchtsignal.n']!;
  const schaden = gross ? st['leuchtsignal.grossSchaden']! : st['leuchtsignal.schaden']!;
  const radius = gross ? st['leuchtsignal.grossRadius']! : st['leuchtsignal.radius']!;
  const x = clamp(e.x + versatz(st, i), 0, t.width - 1);
  const w = weapon(e.weapon);
  let p: Projectile;
  if (st['leuchtsignal.angriff'] === 2) {
    const flaeche = t.surfaceY(x);
    if (flaeche >= t.height) return;
    const y = Math.min(flaeche + st['leuchtsignal.tiefe']!, t.height - ROCK_H - 2);
    p = geschossAusEffekt(e, x, y, 0, -STEIGEN * SUB_ONE, schaden, radius);
    p.gravity = false;
  } else {
    p = geschossAusEffekt(e, x, OBEN, 0, START_FALL * SUB_ONE, schaden, radius);
  }
  if (gross) p.st['leuchtsignal.riese'] = 1;
  else if (st['leuchtsignal.kleinHeil'] === 1) p.terrain = 'none';
  // die anderen Bausteine der Waffe starten wie beim Abschuss (z. B. aufteilen), dann unsere Werte
  for (const [b, ref] of bausteineVon(w.bausteine)) {
    if (b.art !== 'leuchtsignal') b.abschuss?.(p, ref, i, w);
  }
  p.st['leuchtsignal.bombe'] = st['leuchtsignal.angriff']!;
  if (st['leuchtsignal.angriff'] === 2) {
    p.st['wuehlen.aktiv'] = 1;
    p.st['wuehlen.unter'] = 1;
  }
  welt.spawn(p);
}

export const leuchtsignal: Baustein = {
  art: 'leuchtsignal',
  abschuss(p) {
    // Die Markierung selbst teilt sich nicht auf (aufteilen steht vor leuchtsignal)
    p.st['aufteilen.rest'] = 0;
  },
  boden(p, _ref, umg, x, y) {
    const bisher = p.st['leuchtsignal.huepfer'] ?? 0;
    if (p.st['leuchtsignal.bombe'] || bisher >= HUEPFER) return undefined;
    p.st['leuchtsignal.huepfer'] = bisher + 1;
    const { nx, ny } = surfaceNormal(umg.terrain, x, y);
    bounce(p, nx, ny, 1, 3);
    return 'halt';
  },
  aufschlag(p, ref, welt, x, y) {
    // Bomben sind normale Geschosse: eigene Explosion
    if (p.st['leuchtsignal.bombe']) return undefined;
    const n = wert(ref, 'n', 3);
    const gross = wert(ref, 'gross', 0);
    welt.addEffekt({
      art: 'leuchtsignal',
      owner: p.owner,
      weapon: p.weapon,
      x,
      y,
      boost: p.boost,
      st: {
        'leuchtsignal.angriff': ref.angriff === 'unten' ? 2 : 1,
        'leuchtsignal.n': n,
        'leuchtsignal.gesamt': n + gross,
        'leuchtsignal.i': 0,
        'leuchtsignal.abstand': wert(ref, 'abstand', 16),
        'leuchtsignal.takt': wert(ref, 'takt', 4),
        'leuchtsignal.verz': wert(ref, 'verzoegerung', 45),
        'leuchtsignal.ordnung': ref.ordnung === 'mitte' ? 1 : 0,
        'leuchtsignal.schaden': wert(ref, 'schaden', p.damage),
        'leuchtsignal.radius': wert(ref, 'radius', p.radius),
        'leuchtsignal.gross': gross,
        'leuchtsignal.kleinHeil': wert(ref, 'kleinHeil', 0),
        'leuchtsignal.grossSchaden': wert(ref, 'grossSchaden', p.damage),
        'leuchtsignal.grossRadius': wert(ref, 'grossRadius', p.radius),
        'leuchtsignal.tiefe': wert(ref, 'tiefe', 60),
      },
    });
    return false;
  },
  effekt(e, welt) {
    const st = e.st;
    const t = e.age - st['leuchtsignal.verz']!;
    if (t < 0) return true;
    const takt = st['leuchtsignal.takt']!;
    if (takt > 0 && t % takt !== 0) return true;
    const gesamt = st['leuchtsignal.gesamt']!;
    // ohne Takt kommen alle zugleich, sonst eine Bombe pro Takt
    const bis = takt > 0 ? st['leuchtsignal.i']! + 1 : gesamt;
    for (let i = st['leuchtsignal.i']!; i < bis; i++) werfen(e, welt, i);
    st['leuchtsignal.i'] = bis;
    return bis < gesamt;
  },
};

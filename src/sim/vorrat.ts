/**
 * Einmal-Waffen (2.8): Ziehen, Verbrauch und Nachschub.
 *
 * Jeder Panzer zieht zu Beginn START_WAFFEN Waffen (Juggernaut: doppelt so viele), alle
 * NACHSCHUB_RUNDEN Runden kommen NACHSCHUB_WAFFEN dazu. Jede gezogene Waffe feuert genau einmal.
 *
 * Ziehen mit Zurücklegen aus dem Spiel-Zufall: erst eine Familie (alle gleich wahrscheinlich),
 * dann ihre Stufe (Stufe 1 viermal, Stufe 2 dreimal, Stufe 3 zweimal, Stufe 4 einmal so
 * wahrscheinlich wie die höchste). Dieselbe Waffe kann also mehrfach kommen; sie steht dann als
 * eine Kachel mit Zahl in der Leiste. „Ganzer Pool“ zieht aus allen Waffen; „Eigener
 * Pool“ nur aus den Waffen, die der Panzer als Pool mitbringt (Tank.pool, aus Forschung und
 * Waffen-Tab; ohne Pool gilt auch hier alles). Kisten ziehen bewusst aus allen Waffen (Überraschung).
 *
 * Kisten fügen später über gibWaffe und gibItem Waffen und Items hinzu.
 */
import type { Rng } from './rng';
import type { Tank } from './tank';
import { WEAPONS } from './weapons';

/** Eigener Pool, Ganzer Pool oder Alle Waffen (jede Waffe unbegrenzt, nur gegen Bots). */
export type WaffenPool = 'eigen' | 'ganz' | 'alle';
export const WAFFEN_POOLS: readonly WaffenPool[] = ['eigen', 'ganz', 'alle'];

export const START_WAFFEN = 12;
export const NACHSCHUB_WAFFEN = 12;
/** Nach so vielen Runden kommt der Nachschub, danach wieder alle so viele. */
export const NACHSCHUB_RUNDEN = 6;

/** Die Waffen-ids je Familie in Spielreihenfolge (Stufe aufsteigend). */
let familien: number[][] | null = null;
function alleFamilien(): number[][] {
  if (!familien) {
    const nach = new Map<string, number[]>();
    for (const w of WEAPONS) nach.set(w.familie, [...(nach.get(w.familie) ?? []), w.id]);
    familien = [...nach.values()];
  }
  return familien;
}

/** Kleinster erlaubter eigener Pool (Forschung, Waffen-Tab): so viele Waffen müssen immer bleiben. */
export const MIN_POOL = 8;

/** Prüft einen Pool aus fremder Hand: nur gültige, verschiedene ids, aufsteigend, mindestens MIN_POOL; sonst undefined. */
export function pruefePool(roh: unknown): number[] | undefined {
  if (!Array.isArray(roh)) return undefined;
  const ids = new Set<number>();
  for (const i of roh)
    if (Number.isInteger(i) && i >= 0 && i < WEAPONS.length) ids.add(i as number);
  if (ids.size !== roh.length || ids.size < MIN_POOL) return undefined;
  return [...ids].sort((a, b) => a - b);
}

/** Die Familien eingeschränkt auf die Waffen des Pools (Familien ohne erlaubte Waffe entfallen). */
function familienImPool(pool: readonly number[]): number[][] {
  const erlaubt = new Set(pool);
  return alleFamilien()
    .map((f) => f.filter((id) => erlaubt.has(id)))
    .filter((f) => f.length > 0);
}

/**
 * Zieht eine Waffe: Familie gleichverteilt, Stufe nach Gewicht (niedrige Stufen häufiger).
 * Mit pool (erlaubte Waffen-ids) nur aus diesem Pool, sonst aus allen Waffen.
 */
export function ziehe(rng: Rng, pool?: readonly number[]): number {
  const fam = pool ? familienImPool(pool) : alleFamilien();
  if (fam.length === 0) return ziehe(rng);
  const stufen = fam[rng.below(fam.length)]!;
  const gewicht = (id: number): number => Math.max(1, 5 - WEAPONS[id]!.stufe);
  let wurf = rng.below(stufen.reduce((s, id) => s + gewicht(id), 0));
  for (const id of stufen) {
    wurf -= gewicht(id);
    if (wurf < 0) return id;
  }
  return stufen[0]!;
}

/** Fügt dem Panzer anzahl Schuss der Waffe id hinzu (Ziehen, Kisten). */
export function gibWaffe(t: Tank, id: number, anzahl = 1): void {
  if (!WEAPONS[id] || anzahl <= 0) return;
  for (let i = 0; i < Math.trunc(anzahl); i++) t.waffen.push(id);
  t.waffen.sort((a, b) => a - b);
}

/** Fügt dem Panzer anzahl Stück des Items item hinzu (Index wie in ITEM_ARTEN; Kisten). */
export function gibItem(t: Tank, item: number, anzahl = 1): void {
  if (item < 0 || item >= t.items.length || anzahl <= 0) return;
  t.items[item] = t.items[item]! + Math.trunc(anzahl);
}

/** Darf der Panzer die Waffe id noch abfeuern? */
export function hatWaffe(t: Tank, id: number): boolean {
  return t.unbegrenzt ? id >= 0 && id < WEAPONS.length : t.waffen.includes(id);
}

/** Verbraucht einen Schuss der Waffe id (bei „Alle Waffen“ nichts). Gibt false zurück, wenn keiner da ist. */
export function verbrauche(t: Tank, id: number): boolean {
  if (t.unbegrenzt) return id >= 0 && id < WEAPONS.length;
  const i = t.waffen.indexOf(id);
  if (i < 0) return false;
  t.waffen.splice(i, 1);
  return true;
}

/** Waffe mit Anzahl für die Leiste; anzahl 0 bedeutet „unbegrenzt“. */
export interface WaffenPlatz {
  id: number;
  anzahl: number;
}

/** Alle Waffen, die der Panzer noch hat, aufsteigend nach id; gleiche Waffen als ein Platz mit Anzahl. */
export function waffenListe(t: Tank): WaffenPlatz[] {
  if (t.unbegrenzt) return WEAPONS.map((w) => ({ id: w.id, anzahl: 0 }));
  const out: WaffenPlatz[] = [];
  for (const id of t.waffen) {
    const letzter = out[out.length - 1];
    if (letzter && letzter.id === id) letzter.anzahl++;
    else out.push({ id, anzahl: 1 });
  }
  return out;
}

/** Zieht n Waffen für den Panzer (nicht bei „Alle Waffen“). */
export function ziehFuer(t: Tank, rng: Rng, n: number): void {
  for (let i = 0; i < n; i++) gibWaffe(t, ziehe(rng, t.pool));
}

/**
 * Anfangsvorrat aller Panzer in id-Reihenfolge. Bei „Alle Waffen“ ist jeder unbegrenzt bestückt,
 * sonst zieht jeder START_WAFFEN mal faktor(id). items: Je ein Stück von jedem Item.
 */
export function verteileStart(
  tanks: readonly Tank[],
  rng: Rng,
  pool: WaffenPool,
  items: boolean,
  faktor: (id: number) => number,
): void {
  for (const t of tanks) {
    t.unbegrenzt = pool === 'alle';
    t.waffen = [];
    if (!t.unbegrenzt) ziehFuer(t, rng, START_WAFFEN * faktor(t.id));
    if (items) t.items = t.items.map(() => 1);
  }
}

/** Beginnt die Runde round (ab 2): Alle NACHSCHUB_RUNDEN Runden kommen NACHSCHUB_WAFFEN dazu. */
export function nachschub(
  tanks: readonly Tank[],
  rng: Rng,
  round: number,
  faktor: (id: number) => number,
): void {
  if ((round - 1) % NACHSCHUB_RUNDEN !== 0) return;
  for (const t of tanks) {
    if (t.unbegrenzt || t.hp <= 0) continue;
    ziehFuer(t, rng, NACHSCHUB_WAFFEN * faktor(t.id));
  }
}

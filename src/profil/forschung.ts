/**
 * Forschung und Waffen-Tab (4.3): Stufen freischalten, Waffen ausschließen, eigener Pool.
 *
 * - Stufe I jeder Familie ist immer frei. Stufe II bis IV: automatisch, sobald die Waffen-XP der
 *   ganzen Familie (Summe über ihre Stufen) 250 / 800 / 1500 mal Stärke-Faktor erreicht, oder
 *   vorher kaufen für 100 / 200 / 300 Münzen. Nur der Reihe nach (II vor III vor IV).
 * - Stärke-Faktor der Familie: Schaden der Stufe I (Schaden mal Projektile) geteilt durch 30,
 *   auf ganze 10 % gerundet und auf 50 % bis 200 % begrenzt. Starke Familien brauchen mehr XP.
 * - Freigeschaltete Stufen stehen in profil.freigeschaltet (Stufe I nicht). Ausgeschlossene Waffen
 *   stehen in profil.ausgeschlossen und kommen im eigenen Pool nicht vor. Von jeder Familie bleibt
 *   mindestens eine freie Stufe im Pool; nur MAX_RAUS Familien dürfen komplett raus (damit bleiben
 *   immer mehr als MIN_POOL Waffen). Alles ganzzahlig, aber außerhalb der Simulation.
 */
import { WEAPONS } from '../sim/weapons';
import { aktuellesProfil, sichereProfil } from './aktuell';
import type { Profil } from './profil';

export interface WaffenFamilie {
  name: string;
  /** Waffen-ids nach Stufe: ids[0] ist Stufe I, ids[1] Stufe II …; nie Lücken. */
  ids: number[];
}

/** XP-Schwellen der Stufen II, III, IV (vor dem Stärke-Faktor) und Münzpreise. */
export const XP_SCHWELLEN: readonly number[] = [250, 800, 1500];
export const MUENZ_PREISE: readonly number[] = [100, 200, 300];
/** So viele Familien dürfen höchstens komplett (mit allen freien Stufen) aus dem Pool. */
export const MAX_RAUS = 5;
/** Bezugsschaden für Faktor 100 %. */
const BEZUGSSCHADEN = 30;

let liste: WaffenFamilie[] | null = null;

/** Alle Familien in der Reihenfolge der Waffendaten. */
export function waffenFamilien(): readonly WaffenFamilie[] {
  if (!liste) {
    const nach = new Map<string, WaffenFamilie>();
    for (const w of WEAPONS) {
      let f = nach.get(w.familie);
      if (!f) nach.set(w.familie, (f = { name: w.familie, ids: [] }));
      f.ids[w.stufe - 1] = w.id;
    }
    liste = [...nach.values()].map((f) => ({ ...f, ids: f.ids.filter((i) => i !== undefined) }));
  }
  return liste;
}

export function familieVon(id: number): WaffenFamilie | undefined {
  return waffenFamilien().find((f) => f.ids.includes(id));
}

/** Stärke-Faktor der Familie in Prozent (50 bis 200). */
export function staerkeProzent(f: WaffenFamilie): number {
  const w = WEAPONS[f.ids[0]!]!;
  const zehntel = Math.round((w.damage * w.count * 10) / BEZUGSSCHADEN);
  return Math.max(50, Math.min(200, zehntel * 10));
}

/** Waffen-XP der ganzen Familie (Summe über ihre Stufen). */
export function familienXp(p: Profil, f: WaffenFamilie): number {
  return f.ids.reduce((s, id) => s + (p.waffenXp[id] ?? 0), 0);
}

/** XP der Familie, ab der Stufe `stufe` (2 bis 4) von selbst frei wird. */
export function xpSchwelle(f: WaffenFamilie, stufe: number): number {
  return Math.floor((XP_SCHWELLEN[stufe - 2]! * staerkeProzent(f)) / 100);
}

/** Münzpreis der Stufe `stufe` (2 bis 4). */
export function preis(stufe: number): number {
  return MUENZ_PREISE[stufe - 2]!;
}

/** Ist die Waffe frei (Stufe I immer, sonst in profil.freigeschaltet)? */
export function istFrei(p: Profil, id: number): boolean {
  const w = WEAPONS[id];
  return !!w && (w.stufe === 1 || p.freigeschaltet.includes(id));
}

/** Die nächste noch gesperrte Waffe der Familie (null, wenn alle frei sind). */
export function naechsteStufe(p: Profil, f: WaffenFamilie): number | null {
  return f.ids.find((id) => !istFrei(p, id)) ?? null;
}

/**
 * Schaltet alle Stufen frei, deren XP-Schwelle erreicht ist (der Reihe nach). Gibt die neu
 * freigeschalteten Waffen-ids zurück. Der Aufrufer speichert das Profil.
 */
export function schalteFrei(p: Profil): number[] {
  const neu: number[] = [];
  for (const f of waffenFamilien()) {
    const xp = familienXp(p, f);
    for (let n = naechsteStufe(p, f); n !== null; n = naechsteStufe(p, f)) {
      if (xp < xpSchwelle(f, WEAPONS[n]!.stufe)) break;
      p.freigeschaltet.push(n);
      neu.push(n);
    }
  }
  return neu;
}

export type KaufErgebnis = 'ok' | 'frei' | 'reihenfolge' | 'muenzen';

/** Kann die Waffe jetzt gekauft werden? Nur die nächste Stufe der Familie, und die Münzen müssen reichen. */
export function kaufStatus(p: Profil, id: number): KaufErgebnis {
  const w = WEAPONS[id];
  if (!w || istFrei(p, id)) return 'frei';
  const f = familieVon(id)!;
  if (naechsteStufe(p, f) !== id) return 'reihenfolge';
  return p.muenzen >= preis(w.stufe) ? 'ok' : 'muenzen';
}

/** Kauft die Stufe; gibt zurück, ob es geklappt hat. Der Aufrufer speichert das Profil. */
export function kaufe(p: Profil, id: number): boolean {
  if (kaufStatus(p, id) !== 'ok') return false;
  p.muenzen -= preis(WEAPONS[id]!.stufe);
  p.freigeschaltet.push(id);
  return true;
}

/** Ausgeschlossene Waffen, die man auch hat (nur die zählen). */
export function ausgeschlossenGehabt(p: Profil): number[] {
  return p.ausgeschlossen.filter((id) => istFrei(p, id));
}

/** Der eigene Pool: alle freien, nicht ausgeschlossenen Waffen, aufsteigend. */
export function eigenerPool(p: Profil): number[] {
  const aus = new Set(p.ausgeschlossen);
  return WEAPONS.filter((w) => istFrei(p, w.id) && !aus.has(w.id)).map((w) => w.id);
}

/** Ist die Familie komplett raus, also jede freie Stufe ausgeschlossen? */
export function istRaus(p: Profil, f: WaffenFamilie): boolean {
  return f.ids.every((id) => !istFrei(p, id) || p.ausgeschlossen.includes(id));
}

/** Zahl der Familien, die komplett raus sind. */
export function anzahlRaus(p: Profil): number {
  return waffenFamilien().filter((f) => istRaus(p, f)).length;
}

/**
 * Alte oder importierte Stände: Sind mehr als MAX_RAUS Familien komplett raus, kommt bei den
 * überzähligen die höchste freie Stufe zurück. Gibt zurück, ob sich etwas geändert hat.
 */
export function begrenzeRaus(p: Profil): boolean {
  const zuviel = waffenFamilien()
    .filter((f) => istRaus(p, f))
    .slice(MAX_RAUS);
  const zurueck = new Set(zuviel.map((f) => f.ids.filter((id) => istFrei(p, id)).at(-1)));
  if (zurueck.size > 0) p.ausgeschlossen = p.ausgeschlossen.filter((id) => !zurueck.has(id));
  return zurueck.size > 0;
}

/** Der eigene Pool des Profils der laufenden App. */
export function poolDesProfils(): number[] {
  const p = aktuellesProfil();
  if (begrenzeRaus(p)) sichereProfil();
  return eigenerPool(p);
}

/**
 * Darf die Waffe ausgeschlossen werden? Sie muss frei sein, und entweder bleibt eine andere Stufe
 * der Familie im Pool oder es sind noch keine MAX_RAUS Familien komplett raus.
 */
export function darfAusschliessen(p: Profil, id: number): boolean {
  if (!istFrei(p, id) || p.ausgeschlossen.includes(id)) return false;
  const andere = familieVon(id)!.ids.some(
    (i) => i !== id && istFrei(p, i) && !p.ausgeschlossen.includes(i),
  );
  return andere || anzahlRaus(p) < MAX_RAUS;
}

/** Schaltet den Ausschluss einer Waffe um (wieder aufnehmen geht immer). Gibt zurück, ob sich etwas geändert hat. */
export function schalteAusschluss(p: Profil, id: number): boolean {
  if (p.ausgeschlossen.includes(id)) {
    p.ausgeschlossen = p.ausgeschlossen.filter((i) => i !== id);
    return true;
  }
  if (!darfAusschliessen(p, id)) return false;
  p.ausgeschlossen.push(id);
  return true;
}

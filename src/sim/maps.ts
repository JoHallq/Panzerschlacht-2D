/**
 * Maps (2.15): vorgefertigte Maps als Generator-Parameter, Map-Code zum Teilen und sichere
 * Startplätze. Der Zufalls-Generator ist STANDARD_MAP aus terrain.ts mit gewürfeltem Seed.
 *
 * Map-Code: „FORM-BASIS-HOEHE-WELLE-STAERKE-SEED“, z. B. „SCH-50-60-100-35-48213“. FORM ist ein
 * Kürzel aus drei Buchstaben, die vier Zahlen sind die MapParams, der Seed liegt bei 1 bis 999999.
 * Aus dem Code entsteht genau dieselbe Map (gleiches Gelände, gleiche Startplätze).
 */
import { MAP_FORMEN, type MapForm } from './mapform';
import { TANK_HALF_W } from './tank';
import { AIR, DIRT, STANDARD_MAP, type MapParams, type Terrain } from './terrain';

export const SEED_MAX = 999999;

export interface MapDef {
  /** Kurzname, auch Schlüssel für den Anzeigenamen (i18n). */
  id: string;
  params: MapParams;
}

const m = (
  id: string,
  form: MapForm,
  basis: number,
  hoehe: number,
  welle: number,
  staerke: number,
): MapDef => ({ id, params: { basis, hoehe, welle, form, staerke } });

/** Die vorgefertigten Maps. */
export const MAPS: readonly MapDef[] = [
  m('huegelland', 'frei', 60, 130, 100, 0),
  m('ebene', 'frei', 65, 30, 120, 0),
  m('duenen', 'frei', 62, 80, 65, 0),
  m('gebirge', 'frei', 70, 170, 85, 0),
  m('schlucht', 'schlucht', 50, 60, 100, 35),
  m('plateau', 'plateau', 68, 50, 100, 25),
  m('doppelberg', 'doppelberg', 68, 40, 100, 30),
  m('senke', 'senke', 52, 60, 100, 22),
  m('gipfel', 'berg', 70, 40, 100, 35),
];

const FORM_KUERZEL: Record<MapForm, string> = {
  frei: 'FRE',
  berg: 'BER',
  doppelberg: 'DOP',
  senke: 'SEN',
  schlucht: 'SCH',
  plateau: 'PLA',
};

export interface MapWahl {
  params: MapParams;
  seed: number;
}

function gleich(a: MapParams, b: MapParams): boolean {
  return (
    a.form === b.form &&
    a.basis === b.basis &&
    a.hoehe === b.hoehe &&
    a.welle === b.welle &&
    a.staerke === b.staerke
  );
}

/** Die vorgefertigte Map mit diesen Parametern, sonst undefined. */
export function mapVon(params: MapParams): MapDef | undefined {
  return MAPS.find((d) => gleich(d.params, params));
}

export function mapCode(w: MapWahl): string {
  const p = w.params;
  return [FORM_KUERZEL[p.form], p.basis, p.hoehe, p.welle, p.staerke, w.seed].join('-');
}

const BEREICH = { basis: [35, 85], hoehe: [0, 300], welle: [40, 300], staerke: [0, 60] } as const;

/** Liest einen Map-Code (Groß- und Kleinschreibung egal); null, wenn er nicht gültig ist. */
export function mapAusCode(text: string): MapWahl | null {
  const teile = text.trim().toUpperCase().split('-');
  if (teile.length !== 6 || !teile.slice(1).every((t) => /^\d{1,6}$/.test(t))) return null;
  const form = MAP_FORMEN.find((f) => FORM_KUERZEL[f] === teile[0]);
  if (!form) return null;
  const [basis, hoehe, welle, staerke, seed] = teile.slice(1).map(Number) as [
    number,
    number,
    number,
    number,
    number,
  ];
  const ok = (v: number, [lo, hi]: readonly [number, number]): boolean => v >= lo && v <= hi;
  if (!ok(basis, BEREICH.basis) || !ok(hoehe, BEREICH.hoehe)) return null;
  if (!ok(welle, BEREICH.welle) || !ok(staerke, BEREICH.staerke) || !ok(seed, [1, SEED_MAX])) {
    return null;
  }
  return { params: { basis, hoehe, welle, form, staerke }, seed };
}

/** Der Zufalls-Generator als Map-Wahl (alte Maps mit festem Seed bleiben gleich). */
export function zufallsMap(seed: number): MapWahl {
  return { params: STANDARD_MAP, seed };
}

// ---------- Startplätze ----------

/** So viele Pixel Abstand wenigstens zwischen zwei Startplätzen. */
const MIN_ABSTAND = 40;
/** So weit darf ein Startplatz vom Wunsch abrücken. */
const MAX_VERSCHUB = 240;

/**
 * Steht ein Panzer in Spalte x sicher? Nicht auf einer steilen Flanke und nicht tief unter dem
 * Umland (Schlucht, Grube): Die Oberfläche ringsum liegt höchstens 60 Pixel höher.
 */
function istSicher(t: Terrain, x: number): boolean {
  if (x < TANK_HALF_W + 8 || x > t.width - 1 - TANK_HALF_W - 8) return false;
  const h = t.surfaceY(x);
  const links = t.surfaceY(x - 20);
  const rechts = t.surfaceY(x + 20);
  if (Math.abs(links - rechts) > 30 || Math.abs(links - h) > 24 || Math.abs(rechts - h) > 24) {
    return false;
  }
  for (const d of [60, 120]) {
    if (h - t.surfaceY(x - d) > 60 || h - t.surfaceY(x + d) > 60) return false;
  }
  return true;
}

/** Macht die Oberfläche um Spalte x auf der Höhe h (Standard: die von x) eben, damit der Panzer gerade steht. */
function ebne(t: Terrain, x: number, h = t.surfaceY(x)): void {
  for (let c = x - TANK_HALF_W - 4; c <= x + TANK_HALF_W + 4; c++) {
    if (c < 0 || c >= t.width) continue;
    const s = t.surfaceY(c);
    for (let y = Math.min(s, h); y < Math.max(s, h); y++) {
      t.mask[y * t.width + c] = s > h ? DIRT : AIR;
    }
  }
  t.version++;
}

/**
 * Sichere Startspalten zu den gewünschten: Jede rückt notfalls zur nächsten sicheren Stelle
 * (höchstens MAX_VERSCHUB Pixel, mit MIN_ABSTAND zum Vorgänger); dort wird der Boden eben gemacht.
 * Gibt es keine sichere Stelle, wird am Wunschplatz eine Standfläche aufgeschüttet.
 * Die Reihenfolge der Panzer bleibt erhalten. Ändert das Gelände (nur die Standflächen).
 */
export function sichereStartspalten(t: Terrain, wunsch: readonly number[]): number[] {
  const ergebnis = wunsch.slice();
  const reihe = wunsch.map((_, i) => i).sort((a, b) => wunsch[a]! - wunsch[b]! || a - b);
  let vorher = -Infinity;
  for (const i of reihe) {
    let wahl = Math.max(wunsch[i]!, vorher + MIN_ABSTAND);
    let hoehe: number | undefined;
    for (let d = 0; d <= MAX_VERSCHUB; d++) {
      const kandidat = [wunsch[i]! + d, wunsch[i]! - d].find(
        (x) => x >= vorher + MIN_ABSTAND && istSicher(t, x),
      );
      if (kandidat !== undefined) {
        wahl = kandidat;
        break;
      }
      // Nichts Sicheres in Reichweite: Standfläche auf die Höhe des höchsten Punkts ringsum aufschütten
      if (d === MAX_VERSCHUB) {
        hoehe = t.surfaceY(wahl);
        for (let k = -120; k <= 120; k += 10) hoehe = Math.min(hoehe, t.surfaceY(wahl + k));
      }
    }
    ebne(t, wahl, hoehe);
    ergebnis[i] = wahl;
    vorher = wahl;
  }
  return ergebnis;
}

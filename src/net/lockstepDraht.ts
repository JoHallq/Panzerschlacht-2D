/**
 * Lockstep: kompakte Form der Eingaben auf dem Draht. Jeder Browser schickt seine Eingaben nicht
 * mehr einzeln je Tick, sondern gesammelt alle SENDE_ALLE Ticks, und gleiche Eingaben hintereinander
 * als ein Lauf („n Ticks lang dasselbe“). Das spart viele kleine Nachrichten, wichtig, wenn die
 * Verbindung über ein TURN-Relais mit begrenztem Datenvolumen läuft.
 */
import type { Input } from '../sim/world';
import type { NetzNachricht } from './protokoll';

/**
 * Eine Eingabe als Zahlenliste: move, angle, power, weaponId, confirm, item, itemX, itemY, aufgeben
 * (null = fehlt, hinten gekürzt; confirm und aufgeben als 1). 0 = keine Eingabe (nichts tun).
 */
export type KurzEingabe = (number | null)[] | 0;
/** Lauf gleicher Eingaben: [Anzahl Ticks, Eingabe]. */
export type EingabeLauf = [number, KurzEingabe];
/** Eingaben eines Panzers ab einem Tick, ohne Lücke: [tankId, ab Tick, Läufe]. */
export type EingabeReihe = [number, number, EingabeLauf[]];

/** Höchstens so viele Ticks darf eine Nachricht insgesamt enthalten (Schutz vor Unsinn). */
export const MAX_BLOCK_TICKS = 1000;

export function kurz(i: Input | null): KurzEingabe {
  if (!i) return 0;
  const z: (number | null)[] = [
    i.move,
    i.angle,
    i.power,
    i.weaponId ?? null,
    i.confirm ? 1 : null,
    i.item ?? null,
    i.itemX ?? null,
    i.itemY ?? null,
    i.aufgeben ? 1 : null,
  ];
  while (z.length > 3 && z[z.length - 1] === null) z.pop();
  return z;
}

/**
 * Zurück in eine Eingabe für den Panzer tankId; undefined = kaputt (bricht beim Empfänger ab). Die
 * Wertebereiche prüft danach eingabeMoeglich; hier nur die Form.
 */
export function lang(k: unknown, tankId: number): Input | null | undefined {
  if (k === 0) return null;
  if (!Array.isArray(k) || k.length < 3 || k.length > 9) return undefined;
  if (!k.every((x) => x === null || typeof x === 'number')) return undefined;
  const [move, angle, power, weaponId, confirm, item, itemX, itemY, aufgeben] = k as (
    number | null | undefined
  )[];
  const i = { tankId, move, angle, power } as Input;
  if (weaponId != null) i.weaponId = weaponId;
  if (confirm != null) {
    if (confirm !== 1) return undefined;
    i.confirm = true;
  }
  if (item != null) i.item = item;
  if (itemX != null) i.itemX = itemX;
  if (itemY != null) i.itemY = itemY;
  if (aufgeben != null) {
    if (aufgeben !== 1) return undefined;
    i.aufgeben = true;
  }
  return i;
}

/** Eingabe so, wie sie beim Empfänger ankommt (gleiche Felder, gleiche Reihenfolge). */
export function normal(i: Input | null): Input | null {
  return i ? (lang(kurz(i), i.tankId) ?? null) : null;
}

/**
 * Baut die Reihen für die Panzer ids von Tick ab bis vor bis. Fehlt eine Eingabe (Lücke), beginnt
 * danach eine neue Reihe.
 */
export function baueReihen(
  ab: number,
  bis: number,
  ids: readonly number[],
  hole: (tick: number, tankId: number) => Input | null | undefined,
): EingabeReihe[] {
  const reihen: EingabeReihe[] = [];
  for (const id of ids) {
    let reihe: EingabeReihe | null = null;
    let zuletzt = '';
    for (let t = ab; t < bis; t++) {
      const i = hole(t, id);
      if (i === undefined) {
        reihe = null;
        continue;
      }
      const k = kurz(i);
      const text = JSON.stringify(k);
      if (!reihe) {
        reihe = [id, t, []];
        reihen.push(reihe);
        zuletzt = '';
      }
      const laeufe = reihe[2];
      if (text === zuletzt) laeufe[laeufe.length - 1]![0]++;
      else laeufe.push([1, k]);
      zuletzt = text;
    }
  }
  return reihen;
}

/** Nachricht mit einer einzelnen Eingabe (für Tests und Sonderfälle). */
export function eingabeNachricht(tick: number, tankId: number, input: Input | null): NetzNachricht {
  return { art: 'eingaben', r: [[tankId, tick, [[1, kurz(input)]]]] };
}

/**
 * Packt die Reihen einer Nachricht aus und meldet jede Eingabe; false = Form kaputt (Abbruch).
 */
export function entpacke(
  r: unknown,
  melde: (tick: number, tankId: number, input: Input | null) => boolean,
): boolean {
  if (!Array.isArray(r)) return false;
  let gesamt = 0;
  for (const reihe of r) {
    if (!Array.isArray(reihe) || reihe.length !== 3) return false;
    const [id, ab, laeufe] = reihe as unknown[];
    if (!Number.isInteger(id) || !Number.isInteger(ab) || !Array.isArray(laeufe)) return false;
    let t = ab as number;
    for (const lauf of laeufe) {
      if (!Array.isArray(lauf) || lauf.length !== 2) return false;
      const [n, k] = lauf as unknown[];
      if (!Number.isInteger(n) || (n as number) < 1) return false;
      gesamt += n as number;
      if (gesamt > MAX_BLOCK_TICKS) return false;
      const i = lang(k, id as number);
      if (i === undefined) return false;
      for (let j = 0; j < (n as number); j++)
        if (!melde(t++, id as number, i && { ...i })) return false;
    }
  }
  return true;
}

/**
 * Steigende Lava (Sudden Death): Ab der eingestellten Runde steigt der Spiegel zu Beginn jeder
 * Runde um LAVA_SCHRITT Pixel, vom unteren Rand aus. Wer am Ende einer Runde mit den Ketten in
 * der Lava steht, nimmt LAVA_SCHADEN. Nach einem Anstieg hat also jeder noch seinen Zug, um auf
 * höheren Grund zu fahren. Fahren und Geschosse stört die Lava nicht. Ohne Zufall.
 */
import { tankFoot, type Tank } from './tank';
import type { World } from './world';

/** Um so viele Pixel steigt die Lava je Runde. */
export const LAVA_SCHRITT = 40;
/** So viel Schaden am Ende jeder Runde in der Lava. */
export const LAVA_SCHADEN = 40;
/** Frühester und spätester wählbarer Beginn (0 = aus). */
export const LAVA_AB = { min: 3, max: 30 } as const;

export interface Lava {
  /** Runde, mit der sie zu steigen beginnt, 0 = keine Lava. */
  ab: number;
  /** Höhe des Spiegels über dem unteren Rand in Pixeln. */
  hoehe: number;
  /** Runde, an deren Ende zuletzt gebrannt hat (höchstens einmal je Runde). */
  gebrannt: number;
}

export function neueLava(ab = 0): Lava {
  return { ab, hoehe: 0, gebrannt: 0 };
}

/** Höhe des Spiegels in der Runde runde (nach dem Anstieg zu ihrem Beginn). */
export function lavaHoehe(ab: number, runde: number): number {
  return ab > 0 && runde >= ab ? (runde - ab + 1) * LAVA_SCHRITT : 0;
}

/** Zu Beginn einer neuen Runde. */
export function lavaSteigt(w: World, runde: number): void {
  w.lava.hoehe = lavaHoehe(w.lava.ab, runde);
}

/** Steht der Panzer bei einem Spiegel von hoehe Pixeln mit den Ketten in der Lava? */
export function inLava(w: World, t: Tank, hoehe = w.lava.hoehe): boolean {
  return hoehe > 0 && tankFoot(t) > w.terrain.height - hoehe;
}

/**
 * Am Ende der Runde runde: Schaden für alle in der Lava. Gibt true zurück, wenn jemand etwas
 * abbekommen hat (der Zugablauf wartet dann noch einmal, auch auf Wracks).
 */
export function lavaBrennt(w: World, runde: number): boolean {
  if (w.lava.hoehe <= 0 || w.lava.gebrannt >= runde) return false;
  w.lava.gebrannt = runde;
  let getroffen = false;
  for (const t of w.tanks) {
    if (t.hp <= 0 || !inLava(w, t)) continue;
    const vorher = t.hp + t.armor;
    w.hurt(t, LAVA_SCHADEN, { lava: true });
    if (t.hp + t.armor < vorher) getroffen = true;
  }
  return getroffen;
}

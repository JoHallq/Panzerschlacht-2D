/**
 * Boss-Regeln: Schild, Frost, Wut mit Zusatzzug, Sprung (bossSprung.ts) und Heilung. Die Typen
 * stehen in bossTypen.ts. Alles ganzzahlig; Zufall nur beim Sprung, aus dem Zufall der Welt.
 *
 * Eingehängt in: createTank (Aufbau), World.hurt (Schild, Wut, Frost), Match.beginTurn (Frost)
 * und Match.endResolve (Schild kehrt zurück, Zusatzzug, Sprung), dazu die Prüfsumme (addBossToHash).
 */
import { bossSpringt } from './bossSprung';
import type { BossSetup, BossZustand } from './bossTypen';
import type { Hasher } from './hash';
import type { Tank } from './tank';
import type { Cause, World } from './world';

/** So viele eigene Züge bleibt ein geknackter Schild weg. */
export const BOSS_SCHILD_ZUEGE = 3;
/** Der Schild kommt mit diesem Anteil von schildMax zurück, in Prozent. */
export const BOSS_SCHILD_RUECKKEHR_PROZENT = 50;
/** Unter diesem Anteil der Leben (Prozent) gerät der Lavafürst in Wut. */
export const BOSS_WUT_AB_PROZENT = 50;
/** Schaden eines wütenden Bosses in Prozent des normalen (125 = 25 % mehr). */
export const BOSS_WUT_SCHADEN_PROZENT = 125;
/** Ein vereister Panzer hat im nächsten Zug diesen Anteil seines Treibstoffs, in Prozent. */
export const BOSS_FROST_TREIBSTOFF_PROZENT = 50;

/** So viel des ausgeteilten Schadens heilt der Nachtmahr, in Prozent. */
export const BOSS_HEILUNG_PROZENT = 50;
/** Der Kraterkönig springt nach jedem so vielten eigenen Zug. */
export const BOSS_SPRUNG_ALLE_ZUEGE = 2;

/** Boss-Zustand für den Aufbau; der Panzer bekommt maxHp und hp aus leben. */
export function bossAufbau(t: Tank, setup: BossSetup): void {
  t.maxHp = setup.leben;
  t.hp = setup.leben;
  t.boss = {
    art: setup.art,
    schild: setup.schild,
    schildMax: setup.schild,
    schildIn: 0,
    zurueck: false,
    wut: false,
    zusatzzug: false,
    ...(setup.art === 'krater' ? { zuege: 0 } : {}),
  };
}

export function kopiereBoss(b: BossZustand): BossZustand {
  return { ...b };
}

/** Wer verursacht den Schaden? Der Panzer-Besitzer der Explosion (Schuss oder Wrack); Lava: keiner. */
function quelle(w: World, cause: Cause): Tank | undefined {
  if ('lava' in cause) return undefined;
  return w.tank('shooter' in cause ? cause.shooter : cause.wreck);
}

/**
 * Schaden vor dem Abzug: Ein wütender Boss macht 25 % mehr (nur gegen andere als sich selbst).
 */
export function bossSchaden(w: World, t: Tank, damage: number, cause: Cause): number {
  if (!('shooter' in cause) || cause.shooter === t.id) return damage;
  const b = w.tank(cause.shooter)?.boss;
  return b?.wut ? Math.floor((damage * BOSS_WUT_SCHADEN_PROZENT) / 100) : damage;
}

/**
 * Steht der Schild von t? Dann geht der Schaden nur dorthin: Gegner (auch ihr Wrack) senken ihn,
 * Selbst-, Team- und Eigenschaden prallen wirkungslos ab. Gibt den Schadenswert zurück, der
 * als Verlust gilt (nie mehr als der Schild hatte), oder -1, wenn kein Schild steht.
 */
export function bossSchildFaengt(w: World, t: Tank, damage: number, cause: Cause): number {
  const b = t.boss;
  if (!b || b.schild <= 0) return -1;
  const q = quelle(w, cause);
  if (!q || q.id === t.id || !w.feinde(q, t)) return 0;
  const loss = Math.min(damage, b.schild);
  b.schild -= loss;
  w.observer?.boss?.(t.id, 'schildTreffer');
  if (b.schild <= 0) {
    // einmal geknackt: weg für ein paar eigene Züge, danach nie wieder
    if (!b.zurueck) b.schildIn = BOSS_SCHILD_ZUEGE;
    w.observer?.boss?.(t.id, 'schildWeg');
  }
  return loss;
}

/** Der Nachtmahr heilt sich um die Hälfte des Schadens am Gegner t, höchstens bis maxHp. */
function bossHeilt(w: World, t: Tank, loss: number, cause: Cause): void {
  if (loss <= 0 || !('shooter' in cause) || cause.shooter === t.id) return;
  const s = w.tank(cause.shooter);
  if (s?.boss?.art !== 'nacht' || s.hp <= 0 || !w.feinde(s, t)) return;
  const menge = Math.min(s.maxHp - s.hp, Math.floor((loss * BOSS_HEILUNG_PROZENT) / 100));
  if (menge <= 0) return;
  s.hp += menge;
  w.observer?.boss?.(s.id, 'heilung', t, { menge });
}

/** Nach einem echten Treffer: Wut des Lavafürsten, Frost des Frostriesen, Heilung des Nachtmahrs. */
export function bossNachTreffer(w: World, t: Tank, loss: number, cause: Cause): void {
  const b = t.boss;
  if (b?.art === 'lava' && !b.wut && t.hp > 0 && t.hp * 100 < t.maxHp * BOSS_WUT_AB_PROZENT) {
    b.wut = true;
    w.observer?.boss?.(t.id, 'wut');
  }
  bossHeilt(w, t, loss, cause);
  if (loss <= 0 || !('shooter' in cause) || cause.shooter === t.id || t.hp <= 0) return;
  const s = w.tank(cause.shooter);
  if (s?.boss?.art === 'frost' && w.feinde(s, t) && !t.frost) {
    t.frost = true;
    w.observer?.boss?.(s.id, 'frost', t);
  }
}

/** Zu Beginn eines eigenen Zugs (nach dem Auftanken): vereist = halber Treibstoff, einmalig. */
export function bossZugBeginn(t: Tank): void {
  if (!t.frost) return;
  t.fuel = Math.floor((t.fuelMax * BOSS_FROST_TREIBSTOFF_PROZENT) / 100);
  delete t.frost;
}

/**
 * Nach dem Auflösen eines Zugs der Panzer ids: Der geknackte Schild rückt einen eigenen Zug näher
 * und kommt beim letzten zurück, der Kraterkönig springt nach jedem zweiten (bei laeuft).
 * Bei laeuft (Match geht weiter) und zusatz (Zugsystem einzeln,
 * normale Spielart) bekommt ein wütender Boss gleich noch einen Zug; nie zwei hintereinander.
 * Gibt den Boss für den Zusatzzug zurück, sonst null.
 */
export function bossNachZug(
  w: World,
  ids: readonly number[],
  laeuft: boolean,
  zusatz: boolean,
): Tank | null {
  let extra: Tank | null = null;
  for (const id of ids) {
    const t = w.tank(id);
    const b = t?.boss;
    if (!t || !b) continue;
    const warZusatz = b.zusatzzug;
    b.zusatzzug = false;
    if (t.hp <= 0) continue;
    if (b.schildIn > 0 && --b.schildIn === 0 && !b.zurueck) {
      b.zurueck = true;
      b.schild = Math.floor((b.schildMax * BOSS_SCHILD_RUECKKEHR_PROZENT) / 100);
      w.observer?.boss?.(t.id, 'schildDa');
    }
    if (b.zuege !== undefined && ++b.zuege % BOSS_SPRUNG_ALLE_ZUEGE === 0 && laeuft) {
      bossSpringt(w, t);
    }
    if (laeuft && zusatz && b.wut && !warZusatz) {
      b.zusatzzug = true;
      extra = t;
    }
  }
  return extra;
}

/** Nur wenn vorhanden: Prüfsumme eines Bosses und des Frost-Merkers. */
export function addBossToHash(t: Tank, h: Hasher): void {
  const b = t.boss;
  if (b) {
    h.string(b.art).int(b.schild).int(b.schildMax).int(b.schildIn);
    h.bool(b.zurueck).bool(b.wut).bool(b.zusatzzug);
    // nur beim Kraterkönig, so bleiben die Prüfsummen der anderen Bosse gleich
    if (b.zuege !== undefined) h.int(b.zuege);
  }
  if (t.frost) h.string('frost');
}

/** Was ein Treffer auf t gerade abträgt: der Schild, solange er steht, sonst Rüstung plus Leben (Bots). */
export function trefferPuffer(t: Tank): number {
  return t.boss && t.boss.schild > 0 ? t.boss.schild : t.hp + t.armor;
}

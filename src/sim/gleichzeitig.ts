/**
 * Zugsystem „gleichzeitig“ (2.2): Alle aktiven Panzer fahren und zielen zugleich. Bestätigen
 * loggt den Schuss ein, gefeuert wird erst, wenn alle eingeloggt sind oder die Zeit um ist.
 */
import type { LockedShot } from './matchTypen';
import { hatWaffe } from './vorrat';
import type { Input, World } from './world';

/**
 * Ein Tick Planen: Eingaben der aktiven, noch nicht eingeloggten Panzer anwenden (ohne zu
 * schießen) und Bestätigungen einloggen. `aktiv` sagt, wer gerade planen darf.
 * Gibt zurück, ob alle aktiven Panzer eingeloggt (oder zerstört) sind.
 */
export function planeGleichzeitig(
  world: World,
  active: readonly number[],
  locked: LockedShot[],
  inputs: readonly Input[],
  aktiv: (id: number) => boolean,
): boolean {
  const mine = inputs.filter((i) => aktiv(i.tankId));
  world.step(mine.map((i) => ({ ...i, confirm: false })));
  const eingeloggt = (id: number): boolean => locked.some((l) => l.tankId === id);
  for (const i of mine) {
    const t = world.tank(i.tankId)!;
    if (i.confirm && t.hp > 0 && !eingeloggt(t.id) && hatWaffe(t, t.weapon)) {
      locked.push({ tankId: t.id, angle: t.angle, power: t.power, weapon: t.weapon });
    }
  }
  return active.every((id) => eingeloggt(id) || !(world.tank(id)!.hp > 0));
}

/** Alle eingeloggten Schüsse zugleich abfeuern, in id-Reihenfolge. */
export function feuereEingeloggte(world: World, locked: readonly LockedShot[]): void {
  for (const l of [...locked].sort((a, b) => a.tankId - b.tankId)) {
    const t = world.tank(l.tankId)!;
    t.angle = l.angle;
    t.power = l.power;
    t.weapon = l.weapon;
    world.shoot(t, true);
  }
}

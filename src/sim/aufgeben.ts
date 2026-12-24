/**
 * Aufgeben (Multiplayer, 3.5): Die Eingabe mit `aufgeben` zerstört den Panzer sofort, egal ob er
 * dran ist und in welcher Phase. Es gibt dafür keinen Schaden über `hurt` und keine Punkte; das
 * Wrack explodiert wie jedes andere beim Auflösen.
 */
import type { Input, World } from './world';

/** Wendet alle Aufgaben aus den Eingaben an; gibt die ids der Panzer zurück, die gerade aufgegeben haben. */
export function gibAuf(world: World, inputs: readonly Input[]): number[] {
  const ids: number[] = [];
  for (const i of inputs) {
    const t = i.aufgeben ? world.tank(i.tankId) : undefined;
    if (!t || t.hp <= 0) continue;
    t.hp = 0;
    t.armor = 0;
    t.schild = false;
    ids.push(t.id);
  }
  return ids;
}

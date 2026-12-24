/**
 * Match-Statistik für den Ergebnis-Bildschirm: Schüsse, Treffer, Schaden ausgeteilt und eingesteckt,
 * dazu die Platzierung der Teams.
 *
 * Liegt außerhalb von sim/ und geht nicht in die Prüfsumme. Sie hängt sich als Beobachter an die
 * Welt (2.1/2.2): Jeder Schuss und jeder Schaden wird seinem Verursacher zugerechnet, auch wenn
 * mehrere Panzer zugleich schießen. Die Explosion eines zerstörten Panzers zählt für den, der ihn
 * zuletzt getroffen hat. Schaden am eigenen Team zählt nicht als ausgeteilt, aber als eingesteckt.
 */
import type { Tank } from '../sim/tank';
import type { TrickArt } from '../sim/trickshot';
import { trickBonus } from './trickshots';
import type { Match } from '../sim/turn';
import type { Cause, WorldObserver } from '../sim/world';

export interface PanzerStatistik {
  schuesse: number;
  /** Schüsse, die einem Gegner Schaden gemacht haben. */
  treffer: number;
  ausgeteilt: number;
  eingesteckt: number;
  /** Reihenfolge des Ausscheidens (0 = als Erster zerstört), -1 = lebt noch. */
  ausgeschieden: number;
  /** Trickshots (4.7): Treffer mit mindestens einer Art. */
  trickshots: number;
}

export class Statistik implements WorldObserver {
  readonly werte = new Map<number, PanzerStatistik>();
  /** Hat der letzte Schuss des Panzers schon einen Gegner getroffen? */
  private getroffen = new Map<number, boolean>();
  /** Wer einen Panzer zuletzt getroffen hat (für die Explosion des Wracks). */
  private letzterTreffer = new Map<number, number>();
  private ausgeschiedene = 0;
  /** Schaden an Gegnern je Panzer und Waffen-id (für Waffen-XP, 4.2). */
  readonly waffenSchaden = new Map<number, Map<number, number>>();
  /** Runden, in denen ein Panzer Schaden gemacht hat (für Münzen, 4.2). */
  readonly schadensRunden = new Map<number, Set<number>>();
  /** Bonus-XP der Trickshots je Panzer, vor dem XP-Multiplikator (4.7). */
  readonly trickXp = new Map<number, number>();

  constructor(private readonly match: Match) {
    for (const t of match.world.tanks) {
      this.werte.set(t.id, {
        schuesse: 0,
        treffer: 0,
        ausgeteilt: 0,
        eingesteckt: 0,
        ausgeschieden: -1,
        trickshots: 0,
      });
    }
    match.world.observer = this;
  }

  von(id: number): PanzerStatistik {
    let s = this.werte.get(id);
    if (!s) {
      s = {
        schuesse: 0,
        treffer: 0,
        ausgeteilt: 0,
        eingesteckt: 0,
        ausgeschieden: -1,
        trickshots: 0,
      };
      this.werte.set(id, s);
    }
    return s;
  }

  shot(tankId: number): void {
    this.von(tankId).schuesse++;
    this.getroffen.set(tankId, false);
  }

  /** Rechnet den Schaden zu; gibt den Panzer zurück, dem er als ausgeteilt zählt, sonst -1. */
  damage(cause: Cause, target: Tank, loss: number): number {
    const opfer = this.von(target.id);
    opfer.eingesteckt += loss;
    if (target.hp <= 0 && opfer.ausgeschieden < 0) opfer.ausgeschieden = this.ausgeschiedene++;
    // Lava hat keinen Verursacher: niemand bekommt etwas dafür
    if ('lava' in cause) return -1;
    const schuetzeId =
      'shooter' in cause ? cause.shooter : (this.letzterTreffer.get(cause.wreck) ?? -1);
    const schuetze = this.match.world.tank(schuetzeId);
    if ('shooter' in cause && schuetzeId !== target.id)
      this.letzterTreffer.set(target.id, schuetzeId);
    if (!schuetze || !this.match.world.feinde(schuetze, target)) return -1;
    const s = this.von(schuetze.id);
    s.ausgeteilt += loss;
    this.fortschritt(schuetze.id, cause, loss);
    if ('shooter' in cause && this.getroffen.get(schuetze.id) === false) {
      s.treffer++;
      this.getroffen.set(schuetze.id, true);
    }
    return schuetze.id;
  }

  /** Trickshot des Panzers shooter mit Schaden loss: zählen und Bonus-XP merken. */
  trickshot(shooter: number, arten: readonly TrickArt[], _target: Tank, loss: number): void {
    this.von(shooter).trickshots++;
    this.trickXp.set(shooter, (this.trickXp.get(shooter) ?? 0) + trickBonus(arten, loss));
  }

  private fortschritt(id: number, cause: Cause, loss: number): void {
    if (loss <= 0) return;
    const runden = this.schadensRunden.get(id) ?? new Set<number>();
    runden.add(this.match.round);
    this.schadensRunden.set(id, runden);
    if (!('weapon' in cause) || cause.weapon === undefined) return;
    const waffen = this.waffenSchaden.get(id) ?? new Map<number, number>();
    waffen.set(cause.weapon, (waffen.get(cause.weapon) ?? 0) + loss);
    this.waffenSchaden.set(id, waffen);
  }

  /**
   * Teams vom besten zum schlechtesten Platz. Teams mit Überlebenden zuerst (mehr Leben plus Rüstung
   * ist besser), danach die Teams in umgekehrter Reihenfolge ihres Ausscheidens.
   */
  platzierung(): number[] {
    const tanks = this.match.world.tanks;
    const teams = [...new Set(tanks.map((t) => t.team))];
    // Punkte-Modus und Juggernaut: nach Punkten, nicht nach Leben (2.12)
    if (this.match.modus !== 'normal') {
      const punkte = (team: number): number =>
        tanks.reduce(
          (n, t) => n + (t.team === team ? (this.match.world.modus.punkte[t.id] ?? 0) : 0),
          0,
        );
      return teams.sort((a, b) => punkte(b) - punkte(a) || a - b);
    }
    const wert = (team: number): number => {
      const mitglieder = tanks.filter((t) => t.team === team);
      const rest = mitglieder.reduce((n, t) => n + Math.max(0, t.hp) + (t.hp > 0 ? t.armor : 0), 0);
      if (rest > 0) return 1_000_000 + rest;
      return Math.max(...mitglieder.map((t) => this.von(t.id).ausgeschieden));
    };
    return teams.sort((a, b) => wert(b) - wert(a) || a - b);
  }
}

/**
 * Was seit dem letzten Bild im Match passiert ist, für Sound und Effekte (Etappe 5). Vergleicht nur
 * den Zustand der Welt mit dem letzten Bild: sim/ weiß nichts davon, nichts geht in die Prüfsumme.
 * main.ts ruft einmal pro Bild `neue(match, zahlen)` auf.
 */
import type { Effekt } from '../sim/bausteine';
import type { Match } from '../sim/turn';
import { weapon } from '../sim/weapons';
import { FP_ONE } from '../sim/fixed';
import { SUB_ONE, muzzle, type Explosion, type Projectile } from '../sim/projectile';
import type { Tank } from '../sim/tank';
import type { SchadenZahl, SchadenZahlen } from './schadenZahlen';

export type Ereignis =
  /** Ein Geschoss verlässt ein Rohr; vx, vy in Pixeln pro Tick. */
  | { art: 'schuss'; x: number; y: number; vx: number; vy: number; weapon: number; owner: number }
  /** Ein Geschoss entsteht im Flug: Teil nach dem Aufteilen, Bombe eines Leuchtsignals. */
  | { art: 'teil'; x: number; y: number; weapon: number; owner: number }
  | { art: 'explosion'; x: number; y: number; r: number; weapon?: number }
  /** Abpraller an der Randwand (side -1 links, 1 rechts). */
  | { art: 'wand'; side: number; y: number }
  | { art: 'schaden'; tankId: number; wert: number; krit: boolean }
  | { art: 'kiste'; tankId: number }
  /** Ein Panzer ist zerstört (genau einmal je Panzer). */
  | { art: 'zerstoert'; tankId: number }
  /** Ein neuer Zug beginnt; aktiv sind die Panzer, die jetzt planen. */
  | { art: 'zug'; aktiv: readonly number[] }
  | { art: 'ende'; winner: number };

/** Begann die Flugbahn an der Mündung des Schützen? Sonst ist es ein Teil, eine Bombe, ein Hüpfer. */
function ausDemRohr(p: Projectile, t: Tank | undefined): boolean {
  if (!t) return false;
  const m = muzzle(t);
  const dx = p.trail[0]! - m.x / FP_ONE;
  const dy = p.trail[1]! - m.y / FP_ONE;
  return dx * dx + dy * dy < 36;
}

export class Ereignisse {
  private match: Match | null = null;
  private geschosse = new WeakSet<Projectile>();
  private effekte = new WeakSet<Effekt>();
  private explosionen = new WeakSet<Explosion>();
  private waende = new WeakSet<object>();
  private zahlen = new WeakSet<SchadenZahl>();
  private tot = new Set<number>();
  private zug = 0;
  private vorbei = false;

  /** Alles Neue seit dem letzten Aufruf. Ein anderes Match beginnt still, ohne Ereignisse. */
  neue(m: Match, zahlen: SchadenZahlen): Ereignis[] {
    const still = m !== this.match;
    if (still) {
      this.match = m;
      this.tot.clear();
    }
    const aus: Ereignis[] = [];
    const w = m.world;
    for (const p of w.projectiles) {
      // eine Salve meldet jedes Geschoss erst, wenn es wirklich losfliegt
      if (p.wait > 0 || this.geschosse.has(p)) continue;
      this.geschosse.add(p);
      const ort = { x: p.x / SUB_ONE, y: p.y / SUB_ONE, weapon: p.weapon, owner: p.owner };
      if (!ausDemRohr(p, w.tank(p.owner))) aus.push({ art: 'teil', ...ort });
      else aus.push({ art: 'schuss', ...ort, vx: p.vx / SUB_ONE, vy: p.vy / SUB_ONE });
    }
    // Waffen ohne Geschoss (Rüttelplatte): der Schuss ist ihr Effekt
    for (const e of w.effekte) {
      if (this.effekte.has(e) || !weapon(e.weapon).sofort) continue;
      this.effekte.add(e);
      aus.push({ art: 'schuss', x: e.x, y: e.y, vx: 0, vy: 0, weapon: e.weapon, owner: e.owner });
    }
    for (const e of w.explosions) {
      if (this.explosionen.has(e)) continue;
      this.explosionen.add(e);
      const waffe = e.weapon === undefined ? {} : { weapon: e.weapon };
      aus.push({ art: 'explosion', x: e.x, y: e.y, r: e.r, ...waffe });
    }
    for (const f of w.wallFlashes) {
      if (this.waende.has(f)) continue;
      this.waende.add(f);
      aus.push({ art: 'wand', side: f.side, y: f.y });
    }
    for (const z of zahlen.zahlen) {
      if (this.zahlen.has(z)) continue;
      this.zahlen.add(z);
      if (z.wert > 0) aus.push({ art: 'schaden', tankId: z.tankId, wert: z.wert, krit: !!z.krit });
      else aus.push({ art: 'kiste', tankId: z.tankId });
    }
    for (const t of w.tanks) {
      if (t.hp > 0 || this.tot.has(t.id)) continue;
      this.tot.add(t.id);
      aus.push({ art: 'zerstoert', tankId: t.id });
    }
    if (m.turn !== this.zug && m.phase === 'plan') aus.push({ art: 'zug', aktiv: [...m.active] });
    if (m.phase === 'plan') this.zug = m.turn;
    const vorbei = m.phase === 'over';
    if (vorbei && !this.vorbei) aus.push({ art: 'ende', winner: m.winner });
    this.vorbei = vorbei;
    return still ? [] : aus;
  }
}

/**
 * Zustand der Boss-Anzeigen: Schriftzüge zu Ereignissen, Aufblitzen des Schilds bei Treffern,
 * Spuren der Sprünge und der Auftritt zu Beginn der Mission. Liegt außerhalb von sim/ und geht
 * nicht in die Prüfsumme. Die Zeit läuft über die Ticks der Welt, in der Pause bleibt alles stehen.
 */
import type { BossEreignis, BossInfo } from '../sim/bossTypen';

/** Schriftzüge gibt es für diese Ereignisse (Schildtreffer lassen nur den Schild aufblitzen). */
export type BossSchrift = 'schildWeg' | 'schildDa' | 'wut' | 'frost' | 'sprung' | 'heilung';

/** So lange bleibt ein Schriftzug sichtbar, in Ticks. */
export const BOSS_DAUER = 110;
/** So viele Schriftzüge stehen höchstens zugleich untereinander. */
export const BOSS_MAX = 3;
/**
 * Der Auftritt zu Beginn der Mission: 3 Sekunden. Er läuft nach der Uhr, nicht nach den Ticks der
 * Welt, denn in der ersten Planungsphase steht die Welt still.
 */
export const AUFTRITT_MS = 3000;
/** So lange blitzt der Schild nach einem Treffer auf. */
export const BLITZ_DAUER = 14;
/** So lange ist die Spur eines Sprungs zu sehen, in Ticks. */
export const SPRUNG_DAUER = 70;
/** Heilungen innerhalb so vieler Ticks (Splitter, Flammen) zählen zu einem Schriftzug. */
export const HEILUNG_SAMMELN = 60;

export interface BossEintrag {
  art: BossSchrift;
  start: number;
  /** Nur bei 'heilung': geheilte Leben. */
  menge?: number;
}

export interface BossSprung {
  von: { x: number; y: number };
  nach: { x: number; y: number };
  start: number;
}

export class BossAnzeige {
  eintraege: BossEintrag[] = [];
  /** Tick des letzten Schildtreffers je Boss (Panzer-id). */
  private readonly blitze = new Map<number, number>();
  private spuren: BossSprung[] = [];
  /** Zeit (ms, performance.now), zu der der Auftritt beginnt; null = kein Auftritt. */
  auftrittStart: number | null = null;

  /** Ein Ereignis aus der Simulation (WorldObserver.boss). */
  ereignis(bossId: number, e: BossEreignis, tick: number, info?: BossInfo): void {
    if (e === 'schildTreffer') {
      this.blitze.set(bossId, tick);
      return;
    }
    if (info?.von && info.nach) this.spuren.push({ von: info.von, nach: info.nach, start: tick });
    let menge = info?.menge;
    if (e === 'heilung') {
      const i = this.eintraege.findIndex((x) => x.art === e && tick - x.start < HEILUNG_SAMMELN);
      if (i >= 0) menge = (menge ?? 0) + (this.eintraege.splice(i, 1)[0]!.menge ?? 0);
    }
    this.eintraege.push({ art: e, start: tick, ...(menge ? { menge } : {}) });
  }

  /** Die Sprünge, deren Spur noch zu sehen ist. */
  spruenge(tick: number): BossSprung[] {
    this.spuren = this.spuren.filter((s) => tick - s.start < SPRUNG_DAUER);
    return this.spuren;
  }

  /** Gerade geheilte Leben (für die Leiste), 0 = nichts. */
  heilung(tick: number): number {
    const e = this.eintraege.find((x) => x.art === 'heilung' && tick - x.start < BOSS_DAUER);
    return e?.menge ?? 0;
  }

  /** Die Schriftzüge, die gerade zu sehen sind (alte werden weggeräumt), die neuesten höchstens BOSS_MAX. */
  sichtbar(tick: number): BossEintrag[] {
    this.eintraege = this.eintraege.filter((e) => tick - e.start < BOSS_DAUER);
    return this.eintraege.slice(-BOSS_MAX);
  }

  /** Aufblitzen des Schilds, 0 (nicht) bis 1 (gerade getroffen). */
  blitz(bossId: number, tick: number): number {
    const t = this.blitze.get(bossId);
    if (t === undefined) return 0;
    return Math.max(0, 1 - (tick - t) / BLITZ_DAUER);
  }

  /** Fortschritt des Auftritts, 0 bis 1; null, wenn keiner läuft. */
  auftritt(jetzt: number): number | null {
    if (this.auftrittStart === null) return null;
    const p = (jetzt - this.auftrittStart) / AUFTRITT_MS;
    return p >= 0 && p < 1 ? p : null;
  }
}

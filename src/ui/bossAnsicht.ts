import type { BossAnzeige } from '../app/bossAnzeige';
import { zeichneBossAuftritt, zeichneBossSchriften } from '../render/boss';
import { zeichneBossLeiste } from '../render/bossLeiste';
import type { Match } from '../sim/turn';

/** Boss-Anzeigen im Match: Leiste, Schriftzüge und Auftritt; ohne Boss (oder tot) passiert nichts. */
export function zeichneBossAnzeigen(
  c: CanvasRenderingContext2D,
  match: Match,
  anzeige: BossAnzeige,
): void {
  const tick = match.world.tick;
  const boss = match.world.tanks.find((t) => t.boss);
  if (!boss?.boss) return;
  if (boss.hp > 0) {
    const heilung = anzeige.heilung(tick);
    zeichneBossLeiste(c, { hp: boss.hp, maxHp: boss.maxHp, boss: boss.boss, heilung }, tick);
  }
  zeichneBossSchriften(c, anzeige.sichtbar(tick), tick);
  const auftritt = anzeige.auftritt(performance.now());
  if (auftritt !== null) zeichneBossAuftritt(c, boss.boss.art, auftritt);
}

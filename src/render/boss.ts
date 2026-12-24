/**
 * Boss-Darstellung im Match (Etappe 4, Welle 3): die Schild-Hülle um den Boss, Schriftzüge bei
 * Ereignissen und der Auftritt zu Beginn. Die Hülle ist ein Neon-Vieleck, dessen Dicke und Füllung
 * mit den Schildpunkten schwinden; ohne Schild wird nichts gezeichnet. Der Panzer selbst leuchtet nie.
 */
import { SCHRIFT } from './stil';
import {
  BOSS_DAUER,
  SPRUNG_DAUER,
  type BossEintrag,
  type BossSchrift,
  type BossSprung,
} from '../app/bossAnzeige';
import { BOSS_TEXTE } from '../i18n/boss';
import type { BossArt, BossZustand } from '../sim/bossTypen';
import { leuchtText, sperrung } from './menu';
import { NEON, leuchten } from './neon';

export const BOSS_FARBEN: Record<BossArt, string> = {
  koloss: NEON.gelb,
  frost: NEON.cyan,
  lava: NEON.pink,
  krater: '#cfd6e6',
  nacht: NEON.violett,
};

const SCHRIFT_FARBE: Record<BossSchrift, string> = {
  schildWeg: NEON.gelb,
  schildDa: NEON.cyan,
  wut: NEON.pink,
  frost: NEON.cyan,
  sprung: '#cfd6e6',
  heilung: NEON.gruen,
};
const EIN = 12;
const AUS = 30;
/** Baseline des ersten Schriftzugs: unter der Boss-Leiste, über den Trickshot-Schriftzügen. */
const SCHRIFT_Y = 196;
const SCHRIFT_ZEILE = 46;

/** Radius der Hülle in Welteinheiten (Panzer sind etwa 30 breit). */
const HUELLE_R = 33;

/** Schild-Hülle um den Boss bei (x, y), blitz 0 bis 1 nach einem Treffer. */
export function zeichneBossSchild(
  c: CanvasRenderingContext2D,
  b: BossZustand,
  x: number,
  y: number,
  tick: number,
  blitz = 0,
): void {
  if (b.schild <= 0 || b.schildMax <= 0) return;
  const anteil = Math.min(1, b.schild / b.schildMax);
  const farbe = BOSS_FARBEN[b.art];
  const r = HUELLE_R + Math.sin(tick / 14) * 1.2 + blitz * 3;
  const ecken = 8;
  const pfad = (): void => {
    c.beginPath();
    for (let i = 0; i < ecken; i++) {
      const w = (i / ecken) * Math.PI * 2 + Math.PI / ecken;
      const px = x + Math.cos(w) * r;
      const py = y + Math.sin(w) * r * 0.85;
      if (i === 0) c.moveTo(px, py);
      else c.lineTo(px, py);
    }
    c.closePath();
  };
  c.save();
  c.lineJoin = 'miter';
  c.strokeStyle = farbe;
  c.lineWidth = 1.5 + anteil * 3 + blitz * 2;
  c.globalAlpha = 0.55 + anteil * 0.45;
  leuchten(c, farbe, 6 + blitz * 10, () => (pfad(), c.stroke()), 1);
  pfad();
  c.fillStyle = farbe;
  const f = c.globalAlpha;
  c.globalAlpha = f * (0.05 + anteil * 0.11 + blitz * 0.25);
  c.fill();
  c.globalAlpha = f;
  c.stroke();
  c.restore();
}

/** Schriftzüge bei Ereignissen, in der Mitte oben, untereinander. */
export function zeichneBossSchriften(
  c: CanvasRenderingContext2D,
  eintraege: readonly BossEintrag[],
  tick: number,
): void {
  eintraege.forEach((e, i) => {
    const alter = tick - e.start;
    const ein = Math.min(1, alter / EIN);
    const aus = Math.min(1, (BOSS_DAUER - alter) / AUS);
    c.save();
    c.globalAlpha = Math.max(0, Math.min(ein, aus));
    leuchtText(
      c,
      BOSS_TEXTE.schrift[e.art] + (e.menge ? `  +${e.menge}` : ''),
      800,
      SCHRIFT_Y + i * SCHRIFT_ZEILE,
      36 * (1 + 0.4 * (1 - ein)),
      SCHRIFT_FARBE[e.art],
      16,
    );
    c.restore();
  });
}

/** Spur eines Sprungs: gestrichelter Bogen und Ringe an Start und Ziel, verblasst. */
export function zeichneBossSprung(c: CanvasRenderingContext2D, s: BossSprung, tick: number): void {
  const p = Math.max(0, Math.min(1, (tick - s.start) / SPRUNG_DAUER));
  const { von, nach } = s;
  c.save();
  c.strokeStyle = BOSS_FARBEN.krater;
  c.globalAlpha = 1 - p;
  c.lineWidth = 3;
  c.setLineDash([12, 10]);
  c.beginPath();
  c.moveTo(von.x, von.y - 12);
  c.quadraticCurveTo((von.x + nach.x) / 2, Math.min(von.y, nach.y) - 190, nach.x, nach.y - 12);
  c.stroke();
  c.setLineDash([]);
  for (const o of [von, nach]) {
    c.beginPath();
    c.ellipse(o.x, o.y - 6, 16 + p * 44, 8 + p * 20, 0, 0, Math.PI * 2);
    c.stroke();
  }
  c.restore();
}

/** Auftritt zu Beginn: Name und Sonderregel, blendet ein und aus, blockiert nichts. */
export function zeichneBossAuftritt(
  c: CanvasRenderingContext2D,
  art: BossArt,
  fortschritt: number,
): void {
  const ein = Math.min(1, fortschritt / 0.12);
  const aus = Math.min(1, (1 - fortschritt) / 0.2);
  const farbe = BOSS_FARBEN[art];
  c.save();
  c.globalAlpha = Math.max(0, Math.min(ein, aus));
  c.fillStyle = 'rgba(2, 3, 10, 0.4)';
  c.fillRect(0, 330, 1600, 150);
  c.fillStyle = farbe;
  c.fillRect(0, 330, 1600, 2);
  c.fillRect(0, 478, 1600, 2);
  c.font = `800 18px ${SCHRIFT}`;
  sperrung(c, 8);
  c.textAlign = 'center';
  c.fillStyle = NEON.pink;
  c.fillText(BOSS_TEXTE.auftritt, 800, 366);
  leuchtText(c, BOSS_TEXTE.name[art], 800, 428, 64 * (1 + 0.25 * (1 - ein)), farbe, 20);
  c.font = `600 19px ${SCHRIFT}`;
  sperrung(c, 1);
  c.fillStyle = '#dfe6f5';
  c.textAlign = 'center';
  c.fillText(BOSS_TEXTE.regel[art], 800, 462);
  c.restore();
}

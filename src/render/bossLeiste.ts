/**
 * Boss-Leiste (Etappe 4, Welle 3): oben in der Mitte unter der Zuganzeige. Name, Leben, Schild und
 * bei Wut ein deutliches Zeichen. Liegt zwischen Zuganzeige (bis y 92) und Hinweisen (ab y 150).
 */
import { SCHRIFT, UI } from './stil';
import { BOSS_TEXTE } from '../i18n/boss';
import type { BossZustand } from '../sim/bossTypen';
import { BOSS_FARBEN } from './boss';
import { kasten, sperrung } from './menu';

export const BOSS_LEISTE = { x: 530, y: 98, b: 540, h: 52 } as const;

export interface BossLeistenDaten {
  hp: number;
  maxHp: number;
  boss: BossZustand;
  /** Gerade geheilte Leben (Nachtmahr), 0 oder fehlt = keine. */
  heilung?: number;
}

function balken(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  b: number,
  h: number,
  anteil: number,
  farbe: string,
): void {
  c.fillStyle = 'rgba(223, 230, 245, 0.14)';
  c.fillRect(x, y, b, h);
  c.fillStyle = farbe;
  c.fillRect(x, y, Math.max(0, Math.min(1, anteil)) * b, h);
  c.strokeStyle = 'rgba(223, 230, 245, 0.45)';
  c.lineWidth = 1;
  c.strokeRect(x, y, b, h);
}

export function zeichneBossLeiste(
  c: CanvasRenderingContext2D,
  d: BossLeistenDaten,
  tick: number,
): void {
  const f = BOSS_LEISTE;
  const farbe = BOSS_FARBEN[d.boss.art];
  const wut = d.boss.wut;
  const rand = wut ? UI.rot : farbe;
  c.save();
  kasten(c, f);
  c.fillStyle = 'rgba(5, 14, 27, 0.82)';
  c.fill();
  c.strokeStyle = rand;
  c.lineWidth = wut ? 3 : 2;
  if (wut) c.globalAlpha = 0.65 + 0.35 * Math.sin(tick / 5) ** 2;
  c.stroke();
  c.restore();

  c.save();
  c.textBaseline = 'alphabetic';
  c.font = `800 16px ${SCHRIFT}`;
  sperrung(c, 3);
  c.textAlign = 'left';
  c.fillStyle = '#ffffff';
  c.fillText(BOSS_TEXTE.name[d.boss.art], f.x + 18, f.y + 20);
  if (wut) {
    c.fillStyle = UI.rot;
    c.globalAlpha = 0.7 + 0.3 * Math.sin(tick / 5) ** 2;
    c.fillText(
      `  ${BOSS_TEXTE.leiste.wut}!`,
      f.x + 18 + c.measureText(BOSS_TEXTE.name[d.boss.art]).width,
      f.y + 20,
    );
    c.globalAlpha = 1;
  }
  c.font = `800 13px ${SCHRIFT}`;
  sperrung(c, 2);
  c.textAlign = 'right';
  c.fillStyle = '#dfe6f5';
  const zahl = `${Math.max(0, Math.ceil(d.hp))} / ${d.maxHp}`;
  c.fillText(zahl, f.x + f.b - 18, f.y + 20);
  if (d.heilung) {
    const links = f.x + f.b - 28 - c.measureText(zahl).width;
    c.fillStyle = UI.gruen;
    c.fillText(`+${d.heilung}`, links, f.y + 20);
  }
  c.restore();

  const bx = f.x + 18;
  const bb = f.b - 36;
  balken(c, bx, f.y + 27, bb, 10, d.hp / d.maxHp, wut ? UI.rot : '#e0524a');
  // Schild: Balken, solange er steht; sonst die Wartezeit bis zur Rückkehr
  if (d.boss.schild > 0) {
    balken(c, bx, f.y + 41, bb, 6, d.boss.schild / d.boss.schildMax, farbe);
  } else if (d.boss.schildIn > 0) {
    c.save();
    c.font = `800 11px ${SCHRIFT}`;
    sperrung(c, 2);
    c.textAlign = 'left';
    c.fillStyle = farbe;
    c.fillText(BOSS_TEXTE.leiste.schildKommt(d.boss.schildIn), bx, f.y + 47);
    c.restore();
  }
}

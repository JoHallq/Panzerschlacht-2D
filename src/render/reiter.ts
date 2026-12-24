/**
 * Reiterleiste oben auf den Seiten Karriere bis Einstellungen: links zurück zum Start, daneben die
 * Seiten als einfache Schrift. Die offene Seite ist größer und hat einen leicht leuchtenden Grund.
 */
import { MENUE_TEXTE as T } from '../i18n/menue';
import { PROFIL_TEXTE } from '../i18n/profil';
import { knopfBei, sperrung, type Knopf } from './menu';
import { SCHRIFT, UI } from './stil';

/** Seiten mit Reiterleiste, in dieser Reihenfolge, mit der Breite ihres Reiters. */
const BREITEN = {
  karriere: 170,
  profil: 135,
  garage: 145,
  techtree: 175,
  forschung: 190,
  einstellungen: 250,
} as const;
export type Seite = keyof typeof BREITEN;
export const SEITEN = Object.keys(BREITEN) as Seite[];

/** Höhe der Leiste; die Seiten beginnen darunter. */
export const REITER_H = 76;
const X0 = 200;

export function istSeite(id: string): id is Seite {
  return id in BREITEN;
}

/** Knöpfe mit den ids tab:home und tab:<seite>. */
export function reiterKnoepfe(): Knopf[] {
  let x = X0;
  const seiten = SEITEN.map((s) => {
    const k = knopfBei(`tab:${s}`, x, 8, BREITEN[s], REITER_H - 16, T.punkte[s]);
    x += BREITEN[s];
    return k;
  });
  return [knopfBei('tab:home', 24, 8, 150, REITER_H - 16, T.start), ...seiten];
}

export function zeichneReiter(
  c: CanvasRenderingContext2D,
  offen: Seite,
  hover: string | null,
  muenzen: number,
): void {
  c.save();
  c.fillStyle = 'rgba(5, 14, 27, 0.88)';
  c.fillRect(0, 0, 1600, REITER_H);
  c.fillStyle = 'rgba(143, 196, 238, 0.22)';
  c.fillRect(0, REITER_H - 1, 1600, 1);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  for (const k of reiterKnoepfe()) {
    const f = k.feld;
    const mx = f.x + f.b / 2;
    const an = k.id === `tab:${offen}`;
    if (an) {
      const schein = c.createRadialGradient(0, 0, 0, 0, 0, 1);
      schein.addColorStop(0, 'rgba(110, 180, 240, 0.42)');
      schein.addColorStop(1, 'rgba(110, 180, 240, 0)');
      c.save();
      c.beginPath();
      c.rect(f.x, 0, f.b, REITER_H - 1);
      c.clip();
      c.translate(mx, REITER_H - 8);
      c.scale(f.b * 0.55, REITER_H * 0.95);
      c.fillStyle = schein;
      c.fillRect(-1, -1, 2, 2);
      c.restore();
      c.fillStyle = UI.akzent;
      c.fillRect(f.x + 12, REITER_H - 3, f.b - 24, 3);
    }
    c.font = `800 ${an ? 25 : 18}px ${SCHRIFT}`;
    sperrung(c, an ? 2 : 1.5);
    c.fillStyle = an ? UI.hell : hover === k.id ? UI.akzent : UI.matt;
    c.fillText(k.text, mx, f.y + f.h / 2 + 1);
  }
  c.font = `800 18px ${SCHRIFT}`;
  sperrung(c, 1.5);
  c.textAlign = 'right';
  c.fillStyle = UI.gelb;
  c.fillText(`${muenzen} ${PROFIL_TEXTE.muenzen}`, 1568, REITER_H / 2 + 1);
  c.restore();
}

/**
 * Bildschirm „Eigenes Match“ (Game Creator): Zeichnen. Das Layout steht in creatorLayout.ts.
 */
import { SCHRIFT, UI } from './stil';
import { CREATOR_TEXTE as T } from '../i18n/creator';
import { type Knopf, abdunkeln, kasten, leuchtText, sperrung, zeichneKnopf } from './menu';

import type { Feld } from './panel';
import { PANZER_FARBEN } from './tank';
import {
  LINKS,
  RECHTS,
  WELT_X,
  ZEILE_H,
  type CreatorLayout,
  type WertZeile,
} from './creatorLayout';
export { creatorLayout, type BotZeile, type CreatorLayout, type WertZeile } from './creatorLayout';

// ---------- Zeichnen ----------

export function text(
  c: CanvasRenderingContext2D,
  t: string,
  x: number,
  y: number,
  groesse: number,
  farbe: string,
  ausrichtung: CanvasTextAlign = 'left',
  alpha = 1,
): void {
  c.save();
  c.font = `800 ${groesse}px ${SCHRIFT}`;
  sperrung(c, Math.round(groesse / 8));
  c.textAlign = ausrichtung;
  c.textBaseline = 'middle';
  c.fillStyle = farbe;
  c.globalAlpha = alpha;
  c.fillText(t, x, y);
  c.restore();
}

export function mitte(f: Feld): number {
  return f.x + f.b / 2;
}

/** Ausgegrauter Knopf (SPIELEN ohne gültiges Match). */
export function zeichneGedimmt(c: CanvasRenderingContext2D, k: Knopf): void {
  c.save();
  c.fillStyle = 'rgba(5, 14, 27, 0.7)';
  kasten(c, k.feld);
  c.fill();
  c.strokeStyle = '#6a7085';
  c.lineWidth = 1.2;
  c.stroke();
  c.restore();
  text(c, k.text, mitte(k.feld), k.feld.y + k.feld.h / 2 + 1, 28, '#6a7085', 'center');
}

function zeichneRahmen(c: CanvasRenderingContext2D, f: Feld, alpha: number): void {
  c.save();
  c.strokeStyle = UI.akzent;
  c.globalAlpha = alpha;
  c.lineWidth = 1;
  c.strokeRect(f.x, f.y, f.b, f.h);
  c.restore();
}

/** Die Einstellungszeilen (auch in der Lobby): Beschriftung und Wert im Rahmen. */
export function zeichneZeilen(c: CanvasRenderingContext2D, zeilen: readonly WertZeile[]): void {
  for (const z of zeilen) {
    const my = z.y + z.h / 2;
    text(c, z.label, z.x, my, 16, '#dfe6f5', 'left', z.aus ? 0.35 : 0.9);
    zeichneRahmen(c, z.wertFeld, z.aus ? 0.12 : 0.3);
    text(
      c,
      z.wert,
      mitte(z.wertFeld),
      my,
      z.wert.length > 24 ? 12 : z.wert.length > 17 ? 14 : 18,
      z.aus ? '#6a7085' : '#ffffff',
      'center',
    );
  }
}

export function zeichneCreator(
  c: CanvasRenderingContext2D,
  l: CreatorLayout,
  hover: string | null,
): void {
  abdunkeln(c, 0.55);
  c.save();
  c.fillStyle = 'rgba(5, 14, 27, 0.72)';
  c.fillRect(40, 30, 1520, 840);
  c.strokeStyle = UI.akzent;
  c.globalAlpha = 0.35;
  c.lineWidth = 1;
  c.strokeRect(40, 30, 1520, 840);
  c.restore();
  leuchtText(c, T.titel, 800, 100, 48, UI.akzent, 14);
  text(c, T.kopfEinstellungen, LINKS, 150, 13, UI.akzent, 'left', 0.85);
  text(c, T.kopfTeilnehmer, RECHTS, 150, 13, UI.akzent, 'left', 0.85);
  text(c, T.kopfObjekte, RECHTS, 584, 13, UI.violett, 'left', 0.85);
  text(c, T.kopfWelt, WELT_X, 584, 13, UI.violett, 'left', 0.85);

  zeichneZeilen(c, l.zeilen);

  // du
  const duY = l.du.y + ZEILE_H / 2;
  c.save();
  c.fillStyle = PANZER_FARBEN.self;
  c.fillRect(RECHTS, l.du.y + 8, 30, ZEILE_H - 16);
  c.restore();
  text(c, T.du, RECHTS + 44, duY, 16, PANZER_FARBEN.self);
  if (l.du.team) text(c, l.du.team, RECHTS + 154, duY, 16, PANZER_FARBEN.team, 'center');

  for (const b of l.bots) {
    const my = b.y + ZEILE_H / 2;
    c.save();
    c.fillStyle = b.teamFarbe;
    c.fillRect(RECHTS, b.y + 8, 30, ZEILE_H - 16);
    c.restore();
    text(c, b.label, RECHTS + 44, my, 16, '#dfe6f5', 'left', 0.9);
    if (b.team) text(c, b.team, mitte(b.teamFeld), my, 14, b.teamFarbe, 'center');
    text(c, b.stufe, mitte(b.stufeFeld), my, 14, '#ffffff', 'center');
  }

  if (l.hinweis) text(c, l.hinweis, 800, 752, 18, UI.rot, 'center');
  else if (l.info) text(c, l.info, 800, 752, 18, UI.akzent, 'center');

  for (const k of l.knoepfe) {
    if (k.id === 'spielen' && !l.spielenAktiv) {
      zeichneGedimmt(c, k);
      continue;
    }
    const gross = k.id === 'spielen' || k.id === 'zurueck';
    zeichneKnopf(c, k, {
      hover: hover === k.id,
      voll: k.id === 'spielen',
      groesse: gross ? 28 : k.text.length > 1 ? 15 : 24,
    });
  }
}

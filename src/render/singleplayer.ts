/** Seite „Singleplayer“: links das schnelle Match gegen einen Bot, rechts der Weg zum eigenen Match. */
import { TEXTE } from '../i18n/de';
import { MENUE_TEXTE as T } from '../i18n/menue';
import { text } from './creator';
import { abdunkeln, kasten, knopfBei, leuchtText, zeichneKnopf, type Knopf } from './menu';
import type { Feld } from './panelLayout';
import { UI } from './stil';

const LINKS: Feld = { x: 64, y: 210, b: 716, h: 400 };
const RECHTS: Feld = { x: 820, y: 210, b: 716, h: 400 };
const RAND = 36;

export interface SingleplayerLayout {
  stufen: Knopf[];
  spielen: Knopf;
  eigenes: Knopf;
  zurueck: Knopf;
}

export function singleplayerLayout(
  stufen: readonly string[],
  namen: readonly string[],
): SingleplayerLayout {
  const luecke = 10;
  const b = (LINKS.b - 2 * RAND - (stufen.length - 1) * luecke) / stufen.length;
  const unten = LINKS.y + LINKS.h - RAND - 76;
  return {
    stufen: stufen.map((s, i) =>
      knopfBei(`stufe:${s}`, LINKS.x + RAND + i * (b + luecke), 380, b, 52, namen[i] ?? s),
    ),
    spielen: knopfBei(
      'spielen',
      LINKS.x + RAND,
      unten,
      LINKS.b - 2 * RAND,
      76,
      T.spielen,
      TEXTE.spielenTaste,
    ),
    eigenes: knopfBei(
      'eigenes',
      RECHTS.x + RAND,
      unten,
      RECHTS.b - 2 * RAND,
      76,
      T.einrichten,
      TEXTE.eigenesTaste,
    ),
    zurueck: knopfBei('zurueck', LINKS.x, 650, 240, 60, T.zurueck, TEXTE.escTaste),
  };
}

export function singleplayerKnoepfe(l: SingleplayerLayout): Knopf[] {
  return [...l.stufen, l.spielen, l.eigenes, l.zurueck];
}

export function zeichneSingleplayer(
  c: CanvasRenderingContext2D,
  l: SingleplayerLayout,
  stufe: string,
  hover: string | null,
): void {
  abdunkeln(c, 0.65);
  leuchtText(c, T.punkte.singleplayer, 64, 118, 60, UI.akzent, 10, 'left');
  for (const [f, titel, zeile] of [
    [LINKS, T.schnell, T.schnellText],
    [RECHTS, T.eigenes, T.eigenesText],
  ] as const) {
    c.save();
    c.fillStyle = 'rgba(6, 17, 32, 0.8)';
    kasten(c, f);
    c.fill();
    c.restore();
    text(c, titel, f.x + RAND, f.y + 50, 30, UI.hell);
    text(c, zeile, f.x + RAND, f.y + 94, 17, UI.akzent);
  }
  text(c, TEXTE.botStufeWahl, LINKS.x + RAND, 358, 14, UI.matt);
  for (const k of l.stufen) {
    zeichneKnopf(c, k, { hover: hover === k.id, voll: k.id === `stufe:${stufe}`, groesse: 16 });
  }
  zeichneKnopf(c, l.spielen, { hover: hover === l.spielen.id, voll: true, groesse: 28 });
  zeichneKnopf(c, l.eigenes, { hover: hover === l.eigenes.id, groesse: 26 });
  zeichneKnopf(c, l.zurueck, { hover: hover === l.zurueck.id, groesse: 20 });
}

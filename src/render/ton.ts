/** Die Regler TON und MUSIK: je − Wert +, nebeneinander und mittig. */
import { SCHRIFT, UI } from './stil';
import { TON_TEXTE as T } from '../i18n/ton';
import type { Lautstaerke, Regler } from '../audio/lautstaerke';
import { MITTE, knopfBei, sperrung, zeichneKnopf, type Knopf } from './menu';

/** Höhe der Zeile auf der Seite Einstellungen und in der Pause. */
export const TON_Y_EINSTELLUNGEN = 200;
export const TON_Y_PAUSE = 476;

const BREITE = 236;
const LUECKE = 32;
const TASTE = 40;
const REGLER: readonly Regler[] = ['ton', 'musik'];

const links = (i: number): number => MITTE - (2 * BREITE + LUECKE) / 2 + i * (BREITE + LUECKE);

/** Vier Knöpfe mit den ids ton:-, ton:+, musik:-, musik:+. */
export function tonKnoepfe(y: number): Knopf[] {
  return REGLER.flatMap((r, i) => [
    knopfBei(`${r}:-`, links(i), y, TASTE, TASTE, '−'),
    knopfBei(`${r}:+`, links(i) + BREITE - TASTE, y, TASTE, TASTE, '+'),
  ]);
}

export function zeichneTon(
  c: CanvasRenderingContext2D,
  y: number,
  l: Lautstaerke,
  hover: string | null,
): void {
  for (const k of tonKnoepfe(y)) zeichneKnopf(c, k, { hover: hover === k.id, groesse: 22 });
  c.save();
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `800 16px ${SCHRIFT}`;
  sperrung(c, 2);
  c.fillStyle = UI.akzent;
  REGLER.forEach((r, i) => {
    const wert = l.stumm ? T.aus : `${l[r]} %`;
    c.fillText(`${T[r]} ${wert}`, links(i) + BREITE / 2, y + TASTE / 2 + 1);
  });
  c.restore();
}

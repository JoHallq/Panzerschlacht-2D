/**
 * Trickshot-Schriftzüge (4.7): großer Neon-Text in der Bildmitte, blendet kurz ein (springt von
 * groß auf Normalgröße) und am Ende aus. Mehrere stehen untereinander.
 */
import { TRICK_DAUER, type TrickEintrag } from '../app/trickshotAnzeige';
import { TRICK_TEXTE } from '../i18n/trickshot';
import type { TrickArt } from '../sim/trickshot';
import { leuchtText } from './menu';
import { NEON } from './neon';

const FARBE: Record<TrickArt, string> = {
  abpraller: NEON.cyan,
  feld: NEON.gelb,
  portal: NEON.pink,
  kombi: NEON.gelb,
  weit: NEON.cyan,
  luft: NEON.pink,
};
/** Ticks des Einblendens und des Ausblendens. */
const EIN = 12;
const AUS = 30;
const MITTE_X = 800;
const OBEN_Y = 230;
const ZEILE = 80;

export function zeichneTrickshots(
  c: CanvasRenderingContext2D,
  eintraege: readonly TrickEintrag[],
  tick: number,
): void {
  eintraege.forEach((e, i) => {
    const alter = tick - e.start;
    const ein = Math.min(1, alter / EIN);
    const aus = Math.min(1, (TRICK_DAUER - alter) / AUS);
    const groesse = (e.art === 'kombi' ? 62 : 48) * (1 + 0.5 * (1 - ein));
    c.save();
    c.globalAlpha = Math.max(0, Math.min(ein, aus));
    leuchtText(
      c,
      TRICK_TEXTE.schrift[e.art],
      MITTE_X,
      OBEN_Y + i * ZEILE,
      groesse,
      FARBE[e.art],
      22,
    );
    c.restore();
  });
}

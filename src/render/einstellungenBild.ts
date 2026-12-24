/** Seite „Einstellungen“: Lautstärke und die Übersicht der Steuerung. */
import { klang } from '../audio/klang';
import { MENUE_TEXTE as T } from '../i18n/menue';
import { text } from './creator';
import { MITTE, abdunkeln, zeichneSteuerung } from './menu';
import { UI } from './stil';
import { TON_Y_EINSTELLUNGEN, zeichneTon } from './ton';
import { istTouch } from './touchModus';

export function zeichneEinstellungen(c: CanvasRenderingContext2D, hover: string | null): void {
  abdunkeln(c, 0.75);
  text(c, T.lautstaerke, MITTE, TON_Y_EINSTELLUNGEN - 34, 24, UI.hell, 'center');
  zeichneTon(c, TON_Y_EINSTELLUNGEN, klang.lautstaerke, hover);
  if (istTouch()) return;
  text(c, T.stummHinweis, MITTE, TON_Y_EINSTELLUNGEN + 66, 14, UI.matt, 'center');
  zeichneSteuerung(c, MITTE - 340, 350, 680);
}

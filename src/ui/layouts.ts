/** Lagen der Bedienelemente; die Eingabe braucht sie für die Treffer-Prüfung. */
import { BOT_LEVELS } from '../bot/bot';
import { TEXTE } from '../i18n/de';
import { abbruchLayout } from '../render/hinweis';
import { homeLayout } from '../render/home';
import { ergebnisLayout, pauseLayout } from '../render/menu';
import { PANEL_LAYOUT } from './leiste';

export const LAYOUTS = {
  panel: PANEL_LAYOUT,
  home: homeLayout(
    BOT_LEVELS,
    BOT_LEVELS.map((l) => TEXTE.botStufen[l]),
  ),
  pause: pauseLayout(),
  ergebnis: ergebnisLayout(),
  abbruch: abbruchLayout(),
};

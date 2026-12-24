/** Lagen der Bedienelemente; die Eingabe braucht sie für die Treffer-Prüfung. */
import { BOT_LEVELS } from '../bot/bot';
import { TEXTE } from '../i18n/de';
import { abbruchLayout } from '../render/hinweis';
import { homeLayout } from '../render/home';
import { singleplayerLayout } from '../render/singleplayer';
import { ergebnisLayout, pauseLayout } from '../render/menu';

export const LAYOUTS = {
  home: homeLayout(),
  singleplayer: singleplayerLayout(
    BOT_LEVELS,
    BOT_LEVELS.map((l) => TEXTE.botStufen[l]),
  ),
  pause: pauseLayout(),
  ergebnis: ergebnisLayout(),
  abbruch: abbruchLayout(),
};

/** Die gewählte Bot-Stufe des schnellen Matches, im Browser gemerkt. */
import { BOT_LEVELS, type BotLevel } from '../bot/bot';

const STUFE_SCHLUESSEL = 'panzerschlacht.botStufe';

export function gemerkteStufe(): BotLevel {
  try {
    const s = localStorage.getItem(STUFE_SCHLUESSEL);
    if (s && (BOT_LEVELS as readonly string[]).includes(s)) return s as BotLevel;
  } catch {
    // ohne Speicher (z. B. privater Modus) eben mit Standard
  }
  return 'mittel';
}

export function stufeMerken(s: BotLevel): void {
  try {
    localStorage.setItem(STUFE_SCHLUESSEL, s);
  } catch {
    // nicht schlimm
  }
}

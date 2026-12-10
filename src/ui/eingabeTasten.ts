/** Tasten im Match (Schnell-Chat, Pause, Zielen, Waffen, Items); getrennt von eingabe.ts. */
import { normWinkel } from '../render/aim';
import { waffenListe } from '../sim/vorrat';
import { TEXTE } from '../i18n/de';
import type { App } from './app';
import { rasterVon } from './leiste';

const ITEM_TASTEN = TEXTE.itemTasten.map((t) => t.toLowerCase());

/**
 * Tasten im Match: A/D fahren, ←/→ Winkel (mit Umschalt fein), ↑/↓ Kraft, 1–9 und 0 die ersten
 * zehn sichtbaren Waffen der Leiste, Q/E vorige/nächste Waffe, F/J/H/R die Items Schild, Sprung,
 * Reparatur, Radar, Leertaste schießen.
 */
const STEUERUNG = [
  'a',
  'd',
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  ' ',
  '1',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  '0',
  'q',
  'e',
  ...ITEM_TASTEN,
];

/** Eine Taste im Match; true, wenn sie benutzt wurde (dann kein Standardverhalten des Browsers). */
export function tasteImMatch(app: App, e: KeyboardEvent, taste: string): boolean {
  // Schnell-Chat (nur online): T öffnet die Liste, 1 bis 8 wählen einen Satz
  if (app.chat) {
    if (app.chat.taste(taste)) return true;
    if (taste === 't') {
      if (!e.repeat) app.chat.umschalten();
      return true;
    }
  }
  if (taste === 'Escape') {
    // zuerst einen vorbereiteten Sprung abbrechen, dann Aufgeklapptes schließen
    if (app.spieler.sprungBereit) app.spieler.sprungBereit = false;
    else if (app.spieler.leisteOffen) app.spieler.leisteOffen = null;
    else app.pausieren();
    return true;
  }
  if (!STEUERUNG.includes(taste)) return false;
  if (!app.ichDran()) return true;
  const sp = app.spieler;
  const id = sp.lokal;
  const z = sp.zielVon(id);
  const schritt = e.shiftKey ? 0.1 : 1;
  switch (taste) {
    case 'a':
    case 'd':
      sp.gedrueckt.add(taste);
      break;
    case 'ArrowLeft':
      z.winkel = normWinkel(z.winkel + schritt);
      break;
    case 'ArrowRight':
      z.winkel = normWinkel(z.winkel - schritt);
      break;
    case 'ArrowUp':
      z.kraft = Math.min(100, z.kraft + 1);
      break;
    case 'ArrowDown':
      z.kraft = Math.max(0, z.kraft - 1);
      break;
    case ' ':
      if (!e.repeat) {
        sp.feuern = true;
        sp.leisteOffen = null;
      }
      break;
    case 'q':
    case 'e':
      sp.waffeVerschieben(app.match.world.tank(id)!, taste === 'q' ? -1 : 1);
      break;
    default: {
      const item = ITEM_TASTEN.indexOf(taste);
      const ich = app.match.world.tank(id)!;
      if (item >= 0) {
        if ((ich.items[item] ?? 0) > 0 && !e.repeat) sp.itemWaehlen(item);
        break;
      }
      // 1 bis 9 und 0: die sichtbaren Kacheln der Leiste von links oben
      const k = rasterVon(app, ich).kacheln.find((kachel) => kachel.taste === taste);
      const platz = k && waffenListe(ich)[k.index];
      if (platz) sp.waffeWaehlen(id, platz.id);
    }
  }
  return true;
}

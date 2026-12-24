/** Tasten im Match (Chat, Pause, Zielen, Waffen, Items); getrennt von eingabe.ts. */
import { WINKEL_SCHRITT, normWinkel } from '../render/aim';
import { klang } from '../audio/klang';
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
  // Chat (nur online): T öffnet das Eingabefeld, dann gehören alle Tasten zum Text
  if (app.chat) {
    if (app.chat.offen) {
      // Strg+V und Ähnliches bleibt beim Browser; AltGr (Strg+Alt) tippt Zeichen wie @
      if ((e.ctrlKey || e.metaKey) && !e.altKey) return false;
      // gehalten wiederholt sich nur die Rücktaste
      return e.repeat && e.key !== 'Backspace' ? true : app.chat.taste(e.key);
    }
    if (taste === 't' && !e.ctrlKey && !e.metaKey) {
      if (e.repeat) return true;
      app.chat.oeffnen();
      app.spieler.leisteOffen = null;
      app.spieler.gedrueckt.clear();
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
  const schritt = e.shiftKey ? WINKEL_SCHRITT : 1;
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
      klang.klick();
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
      if (platz) {
        klang.klick();
        sp.waffeWaehlen(id, platz.id);
      }
    }
  }
  return true;
}

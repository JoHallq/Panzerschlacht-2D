/**
 * Hinweise im Online-Match: Warte-Hinweis über dem Spielfeld (Match läuft weiter) und der
 * Abbruch-Bildschirm mit Grund und Knopf zurück ins Menü. Welteinheiten 1600 × 900, Neon wie das HUD.
 */
import { MATCH_TEXTE } from '../i18n/online';
import { abdunkeln, abgeschraegt, leuchtText, zeichneKnopf, type Knopf } from './menu';
import { NEON } from './neon';

const MITTE = 800;

/** Kasten mit ein oder zwei Zeilen unter der Zuganzeige (Warten auf jemanden, Nachholen). */
export function zeichneMatchHinweis(
  c: CanvasRenderingContext2D,
  zeile: string,
  zusatz?: string,
): void {
  const b = 620;
  const h = zusatz ? 84 : 52;
  const feld = { x: MITTE - b / 2, y: 130, b, h };
  c.save();
  abgeschraegt(c, feld, 12);
  c.fillStyle = 'rgba(2, 3, 10, 0.8)';
  c.fill();
  c.strokeStyle = NEON.gelb;
  c.lineWidth = 2;
  c.stroke();
  c.restore();
  leuchtText(c, zeile, MITTE, feld.y + 34, 24, NEON.gelb, 8);
  if (zusatz) leuchtText(c, zusatz, MITTE, feld.y + 68, 20, NEON.pink, 6);
}

export interface AbbruchLayout {
  zurueck: Knopf;
}

export function abbruchLayout(): AbbruchLayout {
  return {
    zurueck: {
      id: 'abbruchMenue',
      feld: { x: MITTE - 220, y: 440, b: 440, h: 70 },
      text: MATCH_TEXTE.zurueck,
      taste: MATCH_TEXTE.tasteZurueck,
    },
  };
}

/** Abbruch-Bildschirm: Titel, Grund (Text, schon übersetzt) und der Knopf zurück ins Menü. */
export function zeichneAbbruch(
  c: CanvasRenderingContext2D,
  l: AbbruchLayout,
  grund: string,
  hover: string | null,
): void {
  abdunkeln(c, 0.7);
  leuchtText(c, MATCH_TEXTE.abbruchTitel, MITTE, 300, 56, NEON.pink, 14);
  leuchtText(c, grund, MITTE, 370, 28, NEON.gelb, 8);
  zeichneKnopf(c, l.zurueck, { hover: hover === l.zurueck.id, voll: true, groesse: 22 });
}

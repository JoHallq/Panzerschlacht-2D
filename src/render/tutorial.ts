/** Tutorial-Hinweis im Match (4.6): Kasten unter der Zuganzeige mit Schritt, Titel und Text. */
import { SCHRIFT, UI } from './stil';
import { KARRIERE_TEXTE as T } from '../i18n/karriere';
import { TUTORIAL_SCHRITTE, type TutorialSchritt } from '../karriere/tutorial';
import { kasten, leuchtText, sperrung } from './menu';

import { TOUCH_TEXTE } from '../i18n/touch';
import { istTouch } from './touchModus';
import { umbrechen } from './textHilfe';

const BREITE = 760;
const MITTE = 800;
const OBEN = 124;

export function zeichneTutorialHinweis(
  c: CanvasRenderingContext2D,
  schritt: TutorialSchritt,
): void {
  const nr = TUTORIAL_SCHRITTE.indexOf(schritt) + 1;
  const t = T.tutorial[schritt];
  const eigen = istTouch() && schritt !== 'wind' ? TOUCH_TEXTE.tutorial[schritt] : t.text;
  c.save();
  c.font = `600 18px ${SCHRIFT}`;
  const zeilen = umbrechen(c, eigen, BREITE - 56);
  c.restore();
  const h = 78 + zeilen.length * 26;
  const feld = { x: MITTE - BREITE / 2, y: OBEN, b: BREITE, h };
  c.save();
  kasten(c, feld);
  c.fillStyle = 'rgba(5, 14, 27, 0.82)';
  c.fill();
  c.strokeStyle = UI.gelb;
  c.lineWidth = 2;
  c.stroke();
  c.restore();
  c.save();
  c.textBaseline = 'alphabetic';
  c.textAlign = 'left';
  c.font = `800 12px ${SCHRIFT}`;
  sperrung(c, 3);
  c.fillStyle = UI.akzent;
  c.globalAlpha = 0.85;
  c.fillText(T.tutorial.kopf(nr, TUTORIAL_SCHRITTE.length), feld.x + 28, feld.y + 26);
  c.restore();
  leuchtText(c, t.titel, feld.x + 28, feld.y + 56, 24, UI.gelb, 8, 'left');
  c.save();
  c.font = `600 18px ${SCHRIFT}`;
  c.textAlign = 'left';
  c.fillStyle = '#dfe6f5';
  zeilen.forEach((z, i) => c.fillText(z, feld.x + 28, feld.y + 86 + i * 26));
  c.restore();
}

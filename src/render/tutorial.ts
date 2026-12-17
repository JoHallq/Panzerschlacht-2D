/** Tutorial-Hinweis im Match (4.6): Kasten unter der Zuganzeige mit Schritt, Titel und Text. */
import { KARRIERE_TEXTE as T } from '../i18n/karriere';
import { TUTORIAL_SCHRITTE, type TutorialSchritt } from '../karriere/tutorial';
import { abgeschraegt, leuchtText, sperrung, SCHRIFT } from './menu';
import { NEON } from './neon';

const BREITE = 760;
const MITTE = 800;
const OBEN = 124;

/** Bricht text so um, dass keine Zeile breiter als `breite` wird (Schrift muss gesetzt sein). */
function umbrechen(c: CanvasRenderingContext2D, text: string, breite: number): string[] {
  const zeilen: string[] = [];
  let zeile = '';
  for (const wort of text.split(' ')) {
    const probe = zeile ? `${zeile} ${wort}` : wort;
    if (zeile && c.measureText(probe).width > breite) {
      zeilen.push(zeile);
      zeile = wort;
    } else zeile = probe;
  }
  if (zeile) zeilen.push(zeile);
  return zeilen;
}

export function zeichneTutorialHinweis(
  c: CanvasRenderingContext2D,
  schritt: TutorialSchritt,
): void {
  const nr = TUTORIAL_SCHRITTE.indexOf(schritt) + 1;
  const t = T.tutorial[schritt];
  c.save();
  c.font = `600 18px ${SCHRIFT}`;
  const zeilen = umbrechen(c, t.text, BREITE - 56);
  c.restore();
  const h = 78 + zeilen.length * 26;
  const feld = { x: MITTE - BREITE / 2, y: OBEN, b: BREITE, h };
  c.save();
  abgeschraegt(c, feld, 12);
  c.fillStyle = 'rgba(2, 3, 10, 0.82)';
  c.fill();
  c.strokeStyle = NEON.gelb;
  c.lineWidth = 2;
  c.stroke();
  c.restore();
  c.save();
  c.textBaseline = 'alphabetic';
  c.textAlign = 'left';
  c.font = `800 12px ${SCHRIFT}`;
  sperrung(c, 3);
  c.fillStyle = NEON.cyan;
  c.globalAlpha = 0.85;
  c.fillText(T.tutorial.kopf(nr, TUTORIAL_SCHRITTE.length), feld.x + 28, feld.y + 26);
  c.restore();
  leuchtText(c, t.titel, feld.x + 28, feld.y + 56, 24, NEON.gelb, 8, 'left');
  c.save();
  c.font = `600 18px ${SCHRIFT}`;
  c.textAlign = 'left';
  c.fillStyle = '#dfe6f5';
  zeilen.forEach((z, i) => c.fillText(z, feld.x + 28, feld.y + 86 + i * 26));
  c.restore();
}

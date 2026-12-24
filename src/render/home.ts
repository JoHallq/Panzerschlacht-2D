/**
 * Startbildschirm: oben links der Schriftzug, unten rechts die Menüpunkte als schlichte Liste.
 * Der gewählte Punkt (Maus oder Pfeiltasten) bekommt ein helles Kästchen mit Panzer, die anderen
 * nur einen schmalen Strich. Welteinheiten 1600 × 900.
 */
import { TEXTE } from '../i18n/de';
import { MENUE_TEXTE as T } from '../i18n/menue';
import { knopfBei, leuchtText, sperrung, type Knopf } from './menu';
import { zeichneProfilKopf, type ProfilKopf } from './profilAnzeige';
import { SCHRIFT, UI } from './stil';

export type MenuePunkt = keyof typeof T.punkte;
export const MENUE_PUNKTE = Object.keys(T.punkte) as MenuePunkt[];

const LISTE_X = 1090;
const LISTE_B = 450;
const ZEILE_H = 56;
const LISTE_Y = 850 - MENUE_PUNKTE.length * ZEILE_H;
/** Kästchen vor dem gewählten Punkt; der Strich der anderen sitzt an seiner rechten Kante. */
const KASTEN_B = 48;
const KASTEN_H = 38;
const STRICH_B = 8;
const TEXT_X = LISTE_X + KASTEN_B + 20;

export function homeLayout(): Knopf[] {
  return MENUE_PUNKTE.map((id, i) =>
    knopfBei(id, LISTE_X, LISTE_Y + i * ZEILE_H, LISTE_B, ZEILE_H, T.punkte[id]),
  );
}

/** Kleiner Panzer von der Seite, um (x, y). */
function zeichneSymbol(c: CanvasRenderingContext2D, x: number, y: number): void {
  c.fillStyle = '#12304d';
  c.fillRect(x - 15, y + 3, 30, 8);
  c.fillRect(x - 11, y - 2, 22, 5);
  c.fillRect(x - 6, y - 9, 11, 7);
  c.fillRect(x + 5, y - 7, 13, 3);
}

function zeichnePunkt(c: CanvasRenderingContext2D, k: Knopf, gewaehlt: boolean): void {
  const f = k.feld;
  const my = f.y + f.h / 2;
  c.save();
  if (gewaehlt) {
    // weicher Streifen, der nach rechts ausläuft
    const streifen = c.createLinearGradient(f.x, 0, f.x + f.b, 0);
    streifen.addColorStop(0, 'rgba(90, 160, 220, 0.3)');
    streifen.addColorStop(1, 'rgba(90, 160, 220, 0)');
    c.fillStyle = streifen;
    c.fillRect(f.x, f.y + 3, f.b, f.h - 6);
    c.fillStyle = UI.hell;
    c.fillRect(f.x, my - KASTEN_H / 2, KASTEN_B, KASTEN_H);
    zeichneSymbol(c, f.x + KASTEN_B / 2 - 1, my);
  } else {
    c.fillStyle = 'rgba(91, 143, 189, 0.55)';
    c.fillRect(f.x + KASTEN_B - STRICH_B, my - KASTEN_H / 2, STRICH_B, KASTEN_H);
  }
  c.restore();
  if (gewaehlt) {
    leuchtText(c, k.text, TEXT_X, my + 13, 38, UI.akzent, 10, 'left');
    return;
  }
  c.save();
  c.font = `800 33px ${SCHRIFT}`;
  sperrung(c, 3);
  c.textBaseline = 'alphabetic';
  c.fillStyle = UI.matt;
  c.fillText(k.text, TEXT_X, my + 11);
  c.restore();
}

export function zeichneHome(
  c: CanvasRenderingContext2D,
  punkte: readonly Knopf[],
  wahl: MenuePunkt,
  kopf: ProfilKopf,
): void {
  // die Map bleibt links sichtbar, rechts unter dem Menü wird es dunkel
  const dunkel = c.createLinearGradient(0, 0, 1600, 0);
  dunkel.addColorStop(0, 'rgba(4, 14, 28, 0.5)');
  dunkel.addColorStop(0.55, 'rgba(4, 14, 28, 0.68)');
  dunkel.addColorStop(0.75, 'rgba(4, 14, 28, 0.93)');
  c.save();
  c.fillStyle = dunkel;
  c.fillRect(0, 0, 1600, 900);
  c.font = `900 76px ${SCHRIFT}`;
  sperrung(c, 8);
  const breite = c.measureText(TEXTE.titel).width;
  c.restore();
  leuchtText(c, TEXTE.titel, 64, 118, 76, UI.akzent, 14, 'left');
  leuchtText(c, TEXTE.titelZusatz, 64 + breite + 20, 118, 76, UI.matt, 8, 'left');
  zeichneProfilKopf(c, kopf);
  for (const k of punkte) zeichnePunkt(c, k, k.id === wahl);
}

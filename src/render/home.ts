/**
 * Startbildschirm (Home): Titel, Hauptknöpfe in einer Reihe, Nebenknöpfe oben rechts, Bot-Stufe und
 * Steuerung. Welteinheiten 1600 × 900. Ein neuer Bereich bekommt hier einen Knopf und in
 * ui/eingabe.ts seinen Klick und seine Taste.
 */
import { TEXTE } from '../i18n/de';
import { GARAGE_TEXTE } from '../i18n/garage';
import { ONLINE_TEXTE } from '../i18n/online';
import { PROFIL_TEXTE } from '../i18n/profil';
import { TECHTREE_TEXTE } from '../i18n/techtree';
import {
  MITTE,
  SCHRIFT,
  abdunkeln,
  knopfBei,
  leuchtText,
  sperrung,
  zeichneKnopf,
  zeichneSteuerung,
  type Knopf,
} from './menu';
import { NEON } from './neon';
import { zeichneProfilKopf, type ProfilKopf } from './profilAnzeige';

export interface HomeLayout {
  /** Hauptreihe: Spielen gegen Bot, Karriere, Eigenes Match, Online. */
  spielen: Knopf;
  karriere: Knopf;
  eigenes: Knopf;
  online: Knopf;
  /** Nebenknöpfe oben rechts. */
  profil: Knopf;
  garage: Knopf;
  techtree: Knopf;
  forschung: Knopf;
  stufen: Knopf[];
}

/** Breiten der Hauptreihe (Spielen, Karriere, Eigenes, Online) und Abstand. */
const REIHE = [380, 240, 260, 180] as const;
const REIHE_LUECKE = 16;
const REIHE_Y = 318;
/** Nebenknöpfe oben rechts: Spalte. */
const NEBEN = { x: 1356, y: 24, b: 220, h: 48, luecke: 10 } as const;

export function homeLayout(stufen: readonly string[], namen: readonly string[]): HomeLayout {
  const b = 170;
  const luecke = 14;
  const x0 = MITTE - (stufen.length * b + (stufen.length - 1) * luecke) / 2;
  const gesamt = REIHE.reduce((a, x) => a + x, 0) + REIHE_LUECKE * (REIHE.length - 1);
  const xs: number[] = [];
  let x = MITTE - gesamt / 2;
  for (const w of REIHE) {
    xs.push(x);
    x += w + REIHE_LUECKE;
  }
  const haupt = (i: number, id: string, text: string, taste: string): Knopf =>
    knopfBei(id, xs[i]!, REIHE_Y, REIHE[i]!, 84, text, taste);
  const neben = (i: number, id: string, text: string, taste: string): Knopf =>
    knopfBei(id, NEBEN.x, NEBEN.y + i * (NEBEN.h + NEBEN.luecke), NEBEN.b, NEBEN.h, text, taste);
  return {
    spielen: haupt(0, 'spielen', TEXTE.spielenGegenBot, TEXTE.spielenTaste),
    karriere: haupt(1, 'karriere', TEXTE.karriere, TEXTE.karriereTaste),
    eigenes: haupt(2, 'eigenes', TEXTE.eigenesMatch, TEXTE.eigenesTaste),
    online: haupt(3, 'online', ONLINE_TEXTE.knopfHome, ONLINE_TEXTE.tasteHome),
    profil: neben(0, 'profil', PROFIL_TEXTE.knopf, PROFIL_TEXTE.taste),
    garage: neben(1, 'garage', GARAGE_TEXTE.knopfHome, GARAGE_TEXTE.tasteHome),
    techtree: neben(2, 'techtree', TECHTREE_TEXTE.knopfHome, TECHTREE_TEXTE.tasteHome),
    forschung: neben(3, 'forschung', TEXTE.forschung, TEXTE.forschungTaste),
    stufen: stufen.map((s, i) =>
      knopfBei(`stufe:${s}`, x0 + i * (b + luecke), 474, b, 54, namen[i] ?? s),
    ),
  };
}

export function homeKnoepfe(l: HomeLayout): Knopf[] {
  return [
    l.profil,
    l.garage,
    l.techtree,
    l.forschung,
    l.spielen,
    l.karriere,
    l.eigenes,
    l.online,
    ...l.stufen,
  ];
}

export function zeichneHome(
  c: CanvasRenderingContext2D,
  l: HomeLayout,
  stufe: string,
  hover: string | null,
  kopf: ProfilKopf,
): void {
  abdunkeln(c, 0.55);
  zeichneProfilKopf(c, kopf);
  for (const k of [l.profil, l.garage, l.techtree, l.forschung]) {
    zeichneKnopf(c, k, { hover: hover === k.id, groesse: 18 });
  }
  // Titel: PANZERSCHLACHT in Cyan, 2D in Pink dahinter
  c.save();
  c.font = `900 92px ${SCHRIFT}`;
  sperrung(c, 9);
  const tb = c.measureText(TEXTE.titel).width;
  c.font = `900 56px ${SCHRIFT}`;
  sperrung(c, 6);
  const zb = c.measureText(TEXTE.titelZusatz).width;
  c.restore();
  const tx = MITTE - (tb + 24 + zb) / 2;
  leuchtText(c, TEXTE.titel, tx, 200, 92, NEON.cyan, 16, 'left');
  leuchtText(c, TEXTE.titelZusatz, tx + tb + 24, 200, 56, NEON.pink, 12, 'left');

  c.save();
  c.font = `500 20px ${SCHRIFT}`;
  c.textAlign = 'center';
  c.fillStyle = '#dfe6f5';
  c.globalAlpha = 0.85;
  c.fillText(TEXTE.untertitel, MITTE, 262);
  c.restore();

  zeichneKnopf(c, l.spielen, { hover: hover === l.spielen.id, voll: true, groesse: 28 });
  for (const k of [l.karriere, l.eigenes, l.online]) {
    zeichneKnopf(c, k, { hover: hover === k.id, groesse: 22 });
  }

  c.save();
  c.font = `800 13px ${SCHRIFT}`;
  sperrung(c, 3);
  c.textAlign = 'center';
  c.fillStyle = NEON.cyan;
  c.globalAlpha = 0.85;
  c.fillText(`${TEXTE.botStufeWahl}  ${TEXTE.botStufeTasten}`, MITTE, 458);
  c.restore();
  for (const k of l.stufen) {
    zeichneKnopf(c, k, { hover: hover === k.id, voll: k.id === `stufe:${stufe}`, groesse: 16 });
  }

  zeichneSteuerung(c, MITTE - 340, 572, 680);
}

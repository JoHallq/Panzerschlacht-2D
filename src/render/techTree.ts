/**
 * Bildschirm „Tech-Tree“ (4.4): Layout und Zeichnen. Drei Äste als Ketten aus Knoten und Spezials;
 * ein Klick auf einen Ast vergibt einen Punkt im nächsten offenen Feld.
 */
import { TECHTREE_TEXTE as T } from '../i18n/techtree';
import type { TechTreePunkte } from '../profil/profil';
import { SPEZIAL_KOSTEN, KNOTEN_MAX, AST_MAX, PUNKTE_MAX, bonusWerte } from '../sim/techtree';
import { type Knopf, abdunkeln, abgeschraegt, leuchtText, sperrung, zeichneKnopf } from './menu';
import { NEON } from './neon';
import type { Feld } from './panel';

const SCHRIFT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

export type Ast = keyof TechTreePunkte;
export const AESTE: readonly Ast[] = ['chassis', 'ketten', 'waffe'];
const FARBEN: Record<Ast, string> = { chassis: NEON.cyan, ketten: NEON.gruen, waffe: NEON.pink };

/** Die sechs Glieder einer Kette: Art und Größe in Punkten. */
const GLIEDER = [
  { art: 'knoten', groesse: KNOTEN_MAX },
  { art: 'spezial', groesse: SPEZIAL_KOSTEN[0]!, nr: 0 },
  { art: 'knoten', groesse: KNOTEN_MAX },
  { art: 'spezial', groesse: SPEZIAL_KOSTEN[1]!, nr: 1 },
  { art: 'knoten', groesse: KNOTEN_MAX },
  { art: 'spezial', groesse: SPEZIAL_KOSTEN[2]!, nr: 2 },
] as const;

const SPALTE_B = 420;
const SPALTE_X = [120, 590, 1060];
const KETTE_Y = 250;
const GLIED_H = 66;
const GLIED_LUECKE = 14;

export interface TechTreeLayout {
  aeste: Knopf[];
  zurueck: Knopf;
  zuruecksetzen: Knopf;
}

export function techTreeLayout(): TechTreeLayout {
  const hoehe = GLIEDER.length * (GLIED_H + GLIED_LUECKE);
  return {
    aeste: AESTE.map((a, i) => ({
      id: `ast:${a}`,
      feld: { x: SPALTE_X[i]!, y: KETTE_Y - 10, b: SPALTE_B, h: hoehe + 4 },
      text: T.aeste[a],
    })),
    zurueck: { id: 'zurueck', feld: { x: 60, y: 820, b: 240, h: 56 }, text: T.zurueck },
    zuruecksetzen: {
      id: 'zuruecksetzen',
      feld: { x: 1300, y: 820, b: 240, h: 56 },
      text: T.zuruecksetzen,
    },
  };
}

export function techTreeKnoepfe(l: TechTreeLayout): Knopf[] {
  return [...l.aeste, l.zurueck, l.zuruecksetzen];
}

function text(
  c: CanvasRenderingContext2D,
  t: string,
  x: number,
  y: number,
  groesse: number,
  farbe: string,
  ausrichtung: CanvasTextAlign = 'left',
  alpha = 1,
): void {
  c.save();
  c.font = `800 ${groesse}px ${SCHRIFT}`;
  sperrung(c, Math.round(groesse / 8));
  c.textAlign = ausrichtung;
  c.textBaseline = 'middle';
  c.fillStyle = farbe;
  c.globalAlpha = alpha;
  c.fillText(t, x, y);
  c.restore();
}

function jetztText(a: Ast, p: TechTreePunkte): string {
  const w = bonusWerte(p);
  if (a === 'chassis') return T.jetzt.chassis(w.ruestungProzent);
  if (a === 'ketten') return T.jetzt.ketten(Math.round(w.maxClimb / 10), w.treibstoffProzent);
  const f = `${Math.floor(w.critFaktor / 100)},${String(w.critFaktor % 100).padStart(2, '0')}`;
  return T.jetzt.waffe(w.critChance, f.replace(/0$/, ''));
}

function zeichneGlied(
  c: CanvasRenderingContext2D,
  f: Feld,
  farbe: string,
  titel: string,
  beschreibung: string,
  gefuellt: number,
  groesse: number,
  spezial: boolean,
): void {
  const voll = gefuellt >= groesse;
  c.save();
  c.fillStyle = voll ? 'rgba(2, 3, 10, 0.55)' : 'rgba(2, 3, 10, 0.78)';
  abgeschraegt(c, f, spezial ? 14 : 6);
  c.fill();
  c.strokeStyle = farbe;
  c.lineWidth = voll ? 2 : 1.2;
  c.globalAlpha = voll ? 1 : gefuellt > 0 ? 0.8 : 0.45;
  abgeschraegt(c, f, spezial ? 14 : 6);
  c.stroke();
  c.restore();
  text(c, titel, f.x + 16, f.y + 20, 15, farbe, 'left', voll || gefuellt > 0 ? 1 : 0.7);
  text(c, beschreibung, f.x + 16, f.y + 46, 13, '#dfe6f5', 'left', voll ? 0.95 : 0.55);
  // Punkte-Kästchen rechts
  const kb = 14;
  const abstand = 5;
  const x0 = f.x + f.b - 16 - groesse * (kb + abstand) + abstand;
  for (let i = 0; i < groesse; i++) {
    c.save();
    c.strokeStyle = farbe;
    c.fillStyle = farbe;
    c.lineWidth = 1.2;
    const bx = x0 + i * (kb + abstand);
    const by = f.y + f.h / 2 - kb / 2;
    if (i < gefuellt) c.fillRect(bx, by, kb, kb);
    else {
      c.globalAlpha = 0.5;
      c.strokeRect(bx, by, kb, kb);
    }
    c.restore();
  }
}

export interface TechTreeAnsicht {
  punkte: TechTreePunkte;
  verfuegbar: number;
}

export function zeichneTechTree(
  c: CanvasRenderingContext2D,
  l: TechTreeLayout,
  a: TechTreeAnsicht,
  hover: string | null,
): void {
  abdunkeln(c, 0.78);
  leuchtText(c, T.titel, 800, 80, 56, NEON.cyan, 14);
  const verteilt = a.punkte.chassis + a.punkte.ketten + a.punkte.waffe;
  text(c, T.punkte(a.verfuegbar), 800, 130, 26, NEON.gelb, 'center');
  text(c, T.verteilt(verteilt, PUNKTE_MAX), 800, 164, 14, '#dfe6f5', 'center', 0.7);
  text(c, a.verfuegbar > 0 ? T.untertitel : T.keinPunkt, 800, 194, 14, '#dfe6f5', 'center', 0.55);

  AESTE.forEach((ast, i) => {
    const farbe = FARBEN[ast];
    const x = SPALTE_X[i]!;
    const p = a.punkte[ast];
    const knopf = l.aeste[i]!;
    const heiss = hover === knopf.id;
    if (heiss && p < AST_MAX && a.verfuegbar > 0) {
      c.save();
      c.strokeStyle = farbe;
      c.globalAlpha = 0.5;
      c.lineWidth = 2;
      c.strokeRect(knopf.feld.x - 6, knopf.feld.y - 6, knopf.feld.b + 12, knopf.feld.h + 12);
      c.restore();
    }
    text(c, `${T.aeste[ast]}  ${p}/${AST_MAX}`, x + SPALTE_B / 2, 226, 22, farbe, 'center');
    let start = 0;
    GLIEDER.forEach((g, k) => {
      const y = KETTE_Y + k * (GLIED_H + GLIED_LUECKE);
      const gefuellt = Math.min(g.groesse, Math.max(0, p - start));
      start += g.groesse;
      if (k > 0) {
        c.save();
        c.strokeStyle = farbe;
        c.globalAlpha = 0.5;
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(x + SPALTE_B / 2, y - GLIED_LUECKE);
        c.lineTo(x + SPALTE_B / 2, y);
        c.stroke();
        c.restore();
      }
      const spezial = g.art === 'spezial';
      const nr = spezial ? g.nr : 0;
      zeichneGlied(
        c,
        { x, y, b: SPALTE_B, h: GLIED_H },
        farbe,
        spezial ? T.spezial(nr + 1) : T.knoten,
        spezial ? T.spezials[ast][nr]! : T.wirkung[ast],
        gefuellt,
        g.groesse,
        spezial,
      );
    });
    text(c, jetztText(ast, a.punkte), x + SPALTE_B / 2, 780, 14, farbe, 'center', 0.95);
  });

  zeichneKnopf(c, l.zurueck, { hover: hover === l.zurueck.id, groesse: 20 });
  zeichneKnopf(c, l.zuruecksetzen, { hover: hover === l.zuruecksetzen.id, groesse: 18 });
}

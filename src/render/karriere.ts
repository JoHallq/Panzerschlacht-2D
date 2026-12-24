/**
 * Weltkarte der Karriere (4.6): drei von fünf Gebieten als Low-Poly-Flächen , die Missionen als
 * Punkte auf einem Pfad mit Sternen darunter, unten (karriereKarte.ts) die gewählte Mission. Alles in
 * Welteinheiten 1600 × 900. Das Layout (Knöpfe) steht oben, damit die Eingabe es mitbenutzt.
 */
import { UI } from './stil';
import { KARRIERE_TEXTE as T } from '../i18n/karriere';
import { GEBIETE, MISSIONEN, MISSIONEN_JE_GEBIET, type Mission } from '../karriere/missionen';
import { FARBEN, KARTE, text, zeichneMissionsKarte } from './karriereKarte';
import { abdunkeln, knopfBei, leuchtText, zeichneKnopf, type Knopf } from './menu';
import { zeichneStern } from './sterne';
import { BOSS_R, zackenPfad, zeichneKrone } from './karriereBoss';
import { flaeche } from './lowpoly';

const GEBIET_B = 488;
const GEBIET_X0 = 40;
const GEBIET_SCHRITT = 516;
export const GEBIETE_SICHTBAR = 3;
const GEBIET_Y = 112;
const GEBIET_H = 490;
const PUNKT_R = 24;
/** Der Boss-Punkt am Ende des Pfads ist deutlich größer. */

const radiusVon = (m: Mission): number => (m.boss ? BOSS_R : PUNKT_R);

export interface KarteLayout {
  starten: Knopf;
  /** Pfeile am Rand, um die Gebiete zu verschieben. */
  links: Knopf;
  rechts: Knopf;
}

export function karteLayout(): KarteLayout {
  return {
    starten: knopfBei(
      'starten',
      KARTE.x + KARTE.b - 280,
      KARTE.y + 148,
      250,
      78,
      T.starten,
      'ENTER',
    ),
    links: knopfBei('links', 2, GEBIET_Y + 185, 34, 120, '‹'),
    rechts: knopfBei('rechts', 1564, GEBIET_Y + 185, 34, 120, '›'),
  };
}

/** Linker Rand eines Gebiets, wenn die Karte um versatz Gebiete verschoben ist. */
const gebietX = (g: number, versatz: number): number => GEBIET_X0 + (g - versatz) * GEBIET_SCHRITT;

/** Mittelpunkt des Punkts einer Mission: Zickzack von unten links nach oben rechts. */
export function punktPos(g: number, nr: number, versatz = 0): { x: number; y: number } {
  const x0 = gebietX(g, versatz);
  const schritt = (GEBIET_B - 120) / (MISSIONEN_JE_GEBIET - 1);
  const hoch = (GEBIET_H - 270) / (MISSIONEN_JE_GEBIET - 1);
  return {
    x: x0 + 60 + nr * schritt,
    y: GEBIET_Y + GEBIET_H - 100 - nr * hoch + (nr % 2 === 0 ? 26 : -26),
  };
}

/** Knöpfe der spielbaren Missionen in den sichtbaren Gebieten ab ansicht. */
export function punktKnoepfe(offen: (m: Mission) => boolean, ansicht: number): Knopf[] {
  const sichtbar = (m: Mission): boolean =>
    m.gebiet >= ansicht && m.gebiet < ansicht + GEBIETE_SICHTBAR;
  return MISSIONEN.filter((m) => sichtbar(m) && offen(m)).map((m) => {
    const p = punktPos(m.gebiet, m.nr, ansicht);
    const r = m.boss ? BOSS_R + 8 : 34;
    return knopfBei(`m:${m.id}`, p.x - r, p.y - r, 2 * r, r + 66, m.name);
  });
}

export interface KarteDaten {
  sterne: (m: Mission) => number;
  offen: (m: Mission) => boolean;
  gebietOffen: (g: number) => boolean;
  gebietSterne: (g: number) => number;
  /** Sterne, die zum Öffnen des Gebiets im vorigen nötig sind. */
  noetig: number;
  auswahl: Mission;
  /** Verschiebung in Gebieten (während der Bewegung eine Kommazahl). */
  versatz: number;
  /** Welche Pfeile es gerade gibt. */
  knoepfe: { links: boolean; rechts: boolean };
}

function zeichneGebiet(c: CanvasRenderingContext2D, g: number, d: KarteDaten): void {
  const x = gebietX(g, d.versatz);
  const farbe = FARBEN[g]!;
  const offen = d.gebietOffen(g);
  flaeche(c, g, x, GEBIET_Y, GEBIET_B, GEBIET_H);
  // Kopfstreifen mit Namen und Sternen im Gebiet
  c.fillStyle = 'rgba(5, 14, 27, 0.72)';
  c.fillRect(x, GEBIET_Y, GEBIET_B, 54);
  leuchtText(c, GEBIETE[g]!.name, x + 22, GEBIET_Y + 38, 28, farbe, 8, 'left');
  text(
    c,
    T.gebietSterne(d.gebietSterne(g), MISSIONEN_JE_GEBIET * 3),
    x + GEBIET_B - 22,
    GEBIET_Y + 35,
    20,
    UI.gelb,
    'right',
  );
  // Pfad zwischen den Punkten
  const pos = Array.from({ length: MISSIONEN_JE_GEBIET }, (_, nr) => punktPos(g, nr, d.versatz));
  c.save();
  c.strokeStyle = farbe;
  c.lineWidth = 3;
  c.setLineDash([10, 9]);
  c.globalAlpha = 0.8;
  c.beginPath();
  pos.forEach((p, i) => (i === 0 ? c.moveTo(p.x, p.y) : c.lineTo(p.x, p.y)));
  c.stroke();
  c.restore();
  // Missionen
  for (const m of MISSIONEN.filter((q) => q.gebiet === g)) {
    const p = pos[m.nr]!;
    const frei = d.offen(m);
    const sterne = d.sterne(m);
    const gewaehlt = d.auswahl.id === m.id;
    const r = radiusVon(m);
    c.save();
    if (m.boss) zackenPfad(c, p.x, p.y, r);
    else {
      c.beginPath();
      c.arc(p.x, p.y, r, 0, Math.PI * 2);
    }
    c.fillStyle = frei ? 'rgba(5, 14, 27, 0.88)' : 'rgba(5, 14, 27, 0.6)';
    c.fill();
    c.strokeStyle = frei ? farbe : 'rgba(223, 230, 245, 0.35)';
    c.lineWidth = gewaehlt ? 5 : 2.5;
    c.stroke();
    c.restore();
    if (m.boss) zeichneKrone(c, p.x, p.y + 1, frei ? UI.rot : 'rgba(223,230,245,0.4)');
    else
      text(
        c,
        String(m.nr + 1),
        p.x,
        p.y + 8,
        24,
        frei ? '#ffffff' : 'rgba(223,230,245,0.4)',
        'center',
        900,
        0,
      );
    for (let s = 0; s < 3; s++) zeichneStern(c, p.x + (s - 1) * 22, p.y + r + 22, 9, s < sterne);
  }
  if (!offen) {
    c.fillStyle = 'rgba(5, 14, 27, 0.78)';
    c.fillRect(x, GEBIET_Y + 54, GEBIET_B, GEBIET_H - 54);
    leuchtText(
      c,
      T.gesperrt(d.noetig),
      x + GEBIET_B / 2,
      GEBIET_Y + GEBIET_H / 2 + 6,
      40,
      UI.gelb,
      12,
    );
    text(
      c,
      `IM GEBIET ${GEBIETE[g - 1]!.name}`,
      x + GEBIET_B / 2,
      GEBIET_Y + GEBIET_H / 2 + 42,
      16,
      '#dfe6f5',
      'center',
      700,
      3,
    );
  }
  c.save();
  c.strokeStyle = farbe;
  c.globalAlpha = offen ? 0.9 : 0.35;
  c.lineWidth = 2;
  c.strokeRect(x, GEBIET_Y, GEBIET_B, GEBIET_H);
  c.restore();
}

export function zeichneKarriere(
  c: CanvasRenderingContext2D,
  d: KarteDaten,
  l: KarteLayout,
  hover: string | null,
): void {
  abdunkeln(c, 0.78);
  c.save();
  c.beginPath();
  c.rect(GEBIET_X0 - 2, GEBIET_Y - 4, 1524, GEBIET_H + 8);
  c.clip();
  for (let g = 0; g < GEBIETE.length; g++) {
    const x = gebietX(g, d.versatz);
    if (x < 1560 && x + GEBIET_B > GEBIET_X0) zeichneGebiet(c, g, d);
  }
  c.restore();
  for (const [an, k] of [
    [d.knoepfe.links, l.links],
    [d.knoepfe.rechts, l.rechts],
  ] as const) {
    if (an) zeichneKnopf(c, k, { hover: hover === k.id, groesse: 36 });
  }
  zeichneMissionsKarte(c, d, l, hover);
  // Hover: Name der Mission unter der Maus
  const treffer = MISSIONEN.find((m) => hover === `m:${m.id}`);
  if (treffer && treffer.id !== d.auswahl.id) {
    const p = punktPos(treffer.gebiet, treffer.nr, d.versatz);
    text(c, treffer.name, p.x, p.y - radiusVon(treffer) - 14, 14, '#ffffff', 'center', 800, 2);
  }
}

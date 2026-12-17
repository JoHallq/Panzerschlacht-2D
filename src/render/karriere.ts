/**
 * Weltkarte der Karriere (4.6): drei Gebiete als Low-Poly-Flächen im Neon-Stil, die Missionen als
 * Punkte auf einem Pfad mit Sternen darunter, unten die Karte der gewählten Mission. Alles in
 * Welteinheiten 1600 × 900. Das Layout (Knöpfe) steht oben, damit die Eingabe es mitbenutzt.
 */
import { KARRIERE_TEXTE as T } from '../i18n/karriere';
import { GEBIETE, MISSIONEN, MISSIONEN_JE_GEBIET, type Mission } from '../karriere/missionen';
import { muenzenFuer } from '../karriere/sterne';
import {
  SCHRIFT,
  abdunkeln,
  abgeschraegt,
  knopfBei,
  leuchtText,
  sperrung,
  zeichneKnopf,
  type Knopf,
} from './menu';
import { NEON, leuchten } from './neon';
import { zeichneStern } from './sterne';

const GEBIET_B = 488;
const GEBIET_X = [40, 556, 1072] as const;
const GEBIET_Y = 112;
const GEBIET_H = 490;
const KARTE = { x: 40, y: 626, b: 1520, h: 254 } as const;
const PUNKT_R = 24;
/** Farbe und Grundton (rot, grün, blau) je Gebiet. */
const FARBEN = [NEON.gelb, NEON.cyan, NEON.pink] as const;
const GRUND = [
  [196, 140, 70],
  [120, 180, 215],
  [170, 60, 45],
] as const;

export interface KarteLayout {
  zurueck: Knopf;
  starten: Knopf;
}

export function karteLayout(): KarteLayout {
  return {
    zurueck: knopfBei('zurueck', 40, 24, 200, 52, T.zurueck, 'ESC'),
    starten: knopfBei(
      'starten',
      KARTE.x + KARTE.b - 280,
      KARTE.y + 148,
      250,
      78,
      T.starten,
      'ENTER',
    ),
  };
}

/** Mittelpunkt des Punkts einer Mission: Zickzack von unten links nach oben rechts. */
export function punktPos(g: number, nr: number): { x: number; y: number } {
  const x0 = GEBIET_X[g]!;
  const schritt = (GEBIET_B - 120) / (MISSIONEN_JE_GEBIET - 1);
  const hoch = (GEBIET_H - 190) / (MISSIONEN_JE_GEBIET - 1);
  return {
    x: x0 + 60 + nr * schritt,
    y: GEBIET_Y + GEBIET_H - 100 - nr * hoch + (nr % 2 === 0 ? 26 : -26),
  };
}

/** Knöpfe der spielbaren Missionen (gesperrte lassen sich nicht anklicken). */
export function punktKnoepfe(offen: (m: Mission) => boolean): Knopf[] {
  return MISSIONEN.filter(offen).map((m) => {
    const p = punktPos(m.gebiet, m.nr);
    return knopfBei(`m:${m.id}`, p.x - 34, p.y - 34, 68, 100, m.name);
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
  muenzen: number;
}

/** Zufall ohne Zustand: gleicher Eingang, gleiche Zahl 0 bis 1 (für das Low-Poly-Muster). */
function streu(a: number, b: number, c: number): number {
  let h = Math.imul(a + 1, 374761393) ^ Math.imul(b + 1, 668265263) ^ Math.imul(c + 1, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Low-Poly-Fläche eines Gebiets: gewürfeltes Dreiecksnetz in den Grundtönen. */
function flaeche(
  c: CanvasRenderingContext2D,
  g: number,
  x: number,
  y: number,
  b: number,
  h: number,
): void {
  const sp = 8;
  const ze = 7;
  const punkt = (i: number, j: number): [number, number] => {
    const rand = i === 0 || j === 0 || i === sp || j === ze;
    const dx = rand ? 0 : (streu(g, i, j) - 0.5) * (b / sp) * 0.7;
    const dy = rand ? 0 : (streu(g, j, i + 40) - 0.5) * (h / ze) * 0.7;
    return [x + (i * b) / sp + dx, y + (j * h) / ze + dy];
  };
  const [r, gr, bl] = GRUND[g]!;
  c.save();
  c.beginPath();
  c.rect(x, y, b, h);
  c.clip();
  for (let j = 0; j < ze; j++) {
    for (let i = 0; i < sp; i++) {
      const ecken = [punkt(i, j), punkt(i + 1, j), punkt(i + 1, j + 1), punkt(i, j + 1)] as const;
      const dreiecke =
        (i + j) % 2 === 0
          ? [
              [ecken[0], ecken[1], ecken[2]],
              [ecken[0], ecken[2], ecken[3]],
            ]
          : [
              [ecken[0], ecken[1], ecken[3]],
              [ecken[1], ecken[2], ecken[3]],
            ];
      dreiecke.forEach((d, k) => {
        const hell = 0.35 + streu(g * 100 + i, j, k) * 0.5;
        c.fillStyle = `rgb(${Math.round(r * hell)}, ${Math.round(gr * hell)}, ${Math.round(bl * hell)})`;
        c.strokeStyle = 'rgba(2, 3, 10, 0.35)';
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(d[0]![0], d[0]![1]);
        c.lineTo(d[1]![0], d[1]![1]);
        c.lineTo(d[2]![0], d[2]![1]);
        c.closePath();
        c.fill();
        c.stroke();
      });
    }
  }
  c.restore();
}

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

function text(
  c: CanvasRenderingContext2D,
  t: string,
  x: number,
  y: number,
  groesse: number,
  farbe: string,
  ausrichtung: CanvasTextAlign = 'left',
  gewicht = 800,
  abstand = 2,
): void {
  c.save();
  c.font = `${gewicht} ${groesse}px ${SCHRIFT}`;
  sperrung(c, abstand);
  c.textAlign = ausrichtung;
  c.textBaseline = 'alphabetic';
  c.fillStyle = farbe;
  c.fillText(t, x, y);
  c.restore();
}

function zeichneGebiet(c: CanvasRenderingContext2D, g: number, d: KarteDaten): void {
  const x = GEBIET_X[g]!;
  const farbe = FARBEN[g]!;
  const offen = d.gebietOffen(g);
  flaeche(c, g, x, GEBIET_Y, GEBIET_B, GEBIET_H);
  // Kopfstreifen mit Namen und Sternen im Gebiet
  c.fillStyle = 'rgba(2, 3, 10, 0.72)';
  c.fillRect(x, GEBIET_Y, GEBIET_B, 54);
  leuchtText(c, GEBIETE[g]!.name, x + 22, GEBIET_Y + 38, 28, farbe, 8, 'left');
  text(
    c,
    T.gebietSterne(d.gebietSterne(g), MISSIONEN_JE_GEBIET * 3),
    x + GEBIET_B - 22,
    GEBIET_Y + 35,
    20,
    NEON.gelb,
    'right',
  );
  // Pfad zwischen den Punkten
  const pos = Array.from({ length: MISSIONEN_JE_GEBIET }, (_, nr) => punktPos(g, nr));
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
    c.save();
    c.beginPath();
    c.arc(p.x, p.y, PUNKT_R, 0, Math.PI * 2);
    c.fillStyle = frei ? 'rgba(2, 3, 10, 0.88)' : 'rgba(2, 3, 10, 0.6)';
    c.fill();
    c.strokeStyle = frei ? farbe : 'rgba(223, 230, 245, 0.35)';
    c.lineWidth = gewaehlt ? 5 : 2.5;
    if (frei) leuchten(c, farbe, gewaehlt ? 14 : 6, () => c.stroke());
    c.stroke();
    c.restore();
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
    for (let s = 0; s < 3; s++)
      zeichneStern(c, p.x + (s - 1) * 22, p.y + PUNKT_R + 22, 9, s < sterne);
  }
  if (!offen) {
    c.fillStyle = 'rgba(2, 3, 10, 0.78)';
    c.fillRect(x, GEBIET_Y + 54, GEBIET_B, GEBIET_H - 54);
    leuchtText(
      c,
      T.gesperrt(d.noetig),
      x + GEBIET_B / 2,
      GEBIET_Y + GEBIET_H / 2 + 6,
      40,
      NEON.gelb,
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

function zeichneMissionsKarte(
  c: CanvasRenderingContext2D,
  d: KarteDaten,
  l: KarteLayout,
  hover: string | null,
): void {
  const m = d.auswahl;
  const farbe = FARBEN[m.gebiet]!;
  const f = KARTE;
  c.save();
  abgeschraegt(c, f, 14);
  c.fillStyle = 'rgba(2, 3, 10, 0.86)';
  c.fill();
  c.strokeStyle = farbe;
  c.lineWidth = 2;
  c.stroke();
  c.restore();
  text(
    c,
    `${GEBIETE[m.gebiet]!.name} · MISSION ${m.nr + 1}`,
    f.x + 34,
    f.y + 38,
    14,
    farbe,
    'left',
    800,
    3,
  );
  leuchtText(c, m.name, f.x + 34, f.y + 84, 38, '#ffffff', 8, 'left');
  c.save();
  c.font = `500 19px ${SCHRIFT}`;
  const zeilen = umbrechen(c, m.text, 640);
  c.fillStyle = '#dfe6f5';
  zeilen.forEach((z, i) => c.fillText(z, f.x + 34, f.y + 126 + i * 28));
  c.restore();
  const e = m.einstellungen;
  const gegner = e.modus === 'ffa' ? e.bots.length : e.bots.filter((b) => b.team !== 0).length;
  text(
    c,
    `${gegner} GEGNER  ·  ${e.spielart === 'punkte' ? 'PUNKTE' : 'NORMAL'}  ·  WIND ${e.wind ? e.windMax : 0}`,
    f.x + 34,
    f.y + f.h - 28,
    14,
    farbe,
    'left',
    800,
    3,
  );
  // Ziele mit Sternen und Münzen
  const punkte = e.spielart === 'punkte';
  const ziele = [
    T.ziele.eins,
    punkte ? T.ziele.zweiPunkte : T.ziele.zwei,
    punkte ? T.ziele.dreiPunkte : T.ziele.drei(m.runden3),
  ];
  const erreicht = d.sterne(m);
  ziele.forEach((z, i) => {
    const y = f.y + 70 + i * 48;
    zeichneStern(c, f.x + 770, y - 6, 15, i < erreicht);
    text(c, z, f.x + 800, y, 16, i < erreicht ? NEON.gelb : '#dfe6f5', 'left', 700, 1);
    text(c, `+${muenzenFuer(m, i, i + 1)}`, f.x + 1250, y, 18, NEON.gelb, 'right', 800, 1);
  });
  zeichneKnopf(c, l.starten, { hover: hover === l.starten.id, voll: true, groesse: 28 });
}

export function zeichneKarriere(
  c: CanvasRenderingContext2D,
  d: KarteDaten,
  l: KarteLayout,
  hover: string | null,
): void {
  abdunkeln(c, 0.78);
  leuchtText(c, T.titel, 800, 82, 52, NEON.cyan, 14);
  text(c, `${d.muenzen}  ${T.muenzen}`, 1560, 56, 20, NEON.gelb, 'right', 800, 2);
  zeichneKnopf(c, l.zurueck, { hover: hover === l.zurueck.id, groesse: 20 });
  for (let g = 0; g < GEBIETE.length; g++) zeichneGebiet(c, g, d);
  zeichneMissionsKarte(c, d, l, hover);
  // Hover: Name der Mission unter der Maus
  const treffer = MISSIONEN.find((m) => hover === `m:${m.id}`);
  if (treffer && treffer.id !== d.auswahl.id) {
    const p = punktPos(treffer.gebiet, treffer.nr);
    text(c, treffer.name, p.x, p.y - PUNKT_R - 12, 14, '#ffffff', 'center', 800, 2);
  }
}

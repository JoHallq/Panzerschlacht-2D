/**
 * Bildschirm „Garage“ (4.5): Layout und Zeichnen. Links die große Vorschau des eigenen Panzers
 * (das Rohr wippt langsam, hinter dem Panzer liegt eine Spur), rechts vier Zeilen mit ‹ Wert ›.
 */
import { GARAGE_TEXTE as T } from '../i18n/garage';
import type { Aussehen } from '../profil/profil';
import { AUSSEHEN_FELDER, RUMPF_FARBEN } from './aussehen';
import { MARKEN_ABSTAND, zeichneMarke } from './kettenspur';
import { type Knopf, abdunkeln, abgeschraegt, leuchtText, zeichneKnopf } from './menu';
import { NEON } from './neon';
import type { Feld } from './panel';
import { text, mitte } from './creator';
import { zeichnePanzer } from './tank';

export const SCHRIFT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
const VORSCHAU: Feld = { x: 80, y: 150, b: 700, h: 600 };
const ZEILEN_X = 860;
const ZEILE_H = 74;
const ZEILE_SCHRITT = 96;
const ZEILEN_Y = 190;
const WERT_X = ZEILEN_X + 200;
const WERT_B = 300;
const PFEIL_B = 56;
const GROESSE = 11;

export interface GarageZeile {
  feld: keyof Aussehen;
  label: string;
  wert: string;
  y: number;
  wertFeld: Feld;
}

export interface GarageLayout {
  zeilen: GarageZeile[];
  knoepfe: Knopf[];
}

export function garageLayout(a: Aussehen): GarageLayout {
  const knoepfe: Knopf[] = [];
  const zeilen = AUSSEHEN_FELDER.map((feld, i): GarageZeile => {
    const y = ZEILEN_Y + i * ZEILE_SCHRITT;
    const namen = T[feld === 'farbe' ? 'farben' : feld] as readonly string[];
    const pfeil = (id: string, x: number, t: string): Knopf => ({
      id,
      feld: { x, y, b: PFEIL_B, h: ZEILE_H },
      text: t,
    });
    knoepfe.push(
      pfeil(`${feld}:-`, WERT_X, '‹'),
      pfeil(`${feld}:+`, WERT_X + PFEIL_B + WERT_B + 16, '›'),
    );
    return {
      feld,
      label: T.zeilen[feld],
      wert: namen[a[feld]] ?? '',
      y,
      wertFeld: { x: WERT_X + PFEIL_B + 8, y, b: WERT_B, h: ZEILE_H },
    };
  });
  knoepfe.push({ id: 'zurueck', feld: { x: 860, y: 740, b: 300, h: 70 }, text: T.zurueck });
  return { zeilen, knoepfe };
}

function zeichneVorschau(c: CanvasRenderingContext2D, a: Aussehen, jetzt: number): void {
  const v = VORSCHAU;
  c.save();
  c.fillStyle = 'rgba(2, 3, 10, 0.6)';
  c.fillRect(v.x, v.y, v.b, v.h);
  c.strokeStyle = NEON.cyan;
  c.globalAlpha = 0.3;
  c.lineWidth = 1;
  c.strokeRect(v.x, v.y, v.b, v.h);
  c.restore();

  c.save();
  c.beginPath();
  c.rect(v.x, v.y, v.b, v.h);
  c.clip();
  // Boden: eine eckige Scholle, damit die Spur zu sehen ist
  const bodenY = v.y + 470;
  c.fillStyle = '#4a4360';
  c.fillRect(v.x, bodenY, v.b, v.h - 470);
  c.strokeStyle = '#6d6590';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(v.x, bodenY);
  c.lineTo(v.x + v.b, bodenY);
  c.stroke();

  c.translate(v.x + 470, bodenY);
  c.scale(GROESSE, GROESSE);
  // Spur hinter dem Panzer (nach links), nach hinten verblassend
  const marken = Math.floor(440 / GROESSE / MARKEN_ABSTAND);
  for (let i = 1; i <= marken; i++) {
    zeichneMarke(c, a.spur, -i * MARKEN_ABSTAND - 12, 0, 0, 0.7 * (1 - i / marken), i % 2);
  }
  const wippen = Math.sin(jetzt / 900) * 0.28;
  zeichnePanzer(c, {
    x: 0,
    y: 0,
    neigung: 0,
    rohrWinkel: Math.PI / 4 + wippen,
    seite: 'self',
    blick: 1,
    aussehen: a,
  });
  c.restore();
}

export function zeichneGarage(
  c: CanvasRenderingContext2D,
  l: GarageLayout,
  a: Aussehen,
  auswahl: number,
  hover: string | null,
  jetzt: number,
): void {
  abdunkeln(c, 0.55);
  c.save();
  c.fillStyle = 'rgba(2, 3, 10, 0.72)';
  c.fillRect(40, 30, 1520, 840);
  c.strokeStyle = NEON.cyan;
  c.globalAlpha = 0.35;
  c.lineWidth = 1;
  c.strokeRect(40, 30, 1520, 840);
  c.restore();
  leuchtText(c, T.titel, 800, 100, 48, NEON.cyan, 14);
  zeichneVorschau(c, a, jetzt);
  text(c, T.teamHinweis, VORSCHAU.x + VORSCHAU.b / 2, 790, 13, '#dfe6f5', 'center', 0.6);

  l.zeilen.forEach((z, i) => {
    const my = z.y + ZEILE_H / 2;
    const gewaehlt = i === auswahl;
    if (gewaehlt) {
      c.save();
      c.fillStyle = 'rgba(42, 245, 255, 0.1)';
      abgeschraegt(c, { x: ZEILEN_X - 20, y: z.y - 4, b: 700, h: ZEILE_H + 8 }, 10);
      c.fill();
      c.restore();
    }
    text(
      c,
      z.label,
      ZEILEN_X,
      my,
      20,
      gewaehlt ? NEON.cyan : '#dfe6f5',
      'left',
      gewaehlt ? 1 : 0.8,
    );
    c.save();
    c.strokeStyle = NEON.cyan;
    c.globalAlpha = gewaehlt ? 0.6 : 0.3;
    c.lineWidth = 1;
    c.strokeRect(z.wertFeld.x, z.wertFeld.y, z.wertFeld.b, z.wertFeld.h);
    c.restore();
    if (z.feld === 'farbe') {
      // Farbfeld neben dem Namen; bei der Teamfarbe die Farbe deiner Seite
      c.save();
      c.fillStyle = RUMPF_FARBEN[a.farbe] ?? '#3f7fc4';
      c.fillRect(z.wertFeld.x + 14, my - 12, 24, 24);
      c.strokeStyle = '#15131f';
      c.strokeRect(z.wertFeld.x + 14, my - 12, 24, 24);
      c.restore();
    }
    text(c, z.wert, mitte(z.wertFeld) + (z.feld === 'farbe' ? 16 : 0), my, 18, '#ffffff', 'center');
  });

  for (const k of l.knoepfe) {
    const gross = k.id === 'zurueck';
    zeichneKnopf(c, k, { hover: hover === k.id, voll: gross, groesse: gross ? 24 : 28 });
  }
  text(c, T.hinweis, 1060, 840, 13, NEON.cyan, 'center', 0.7);
}

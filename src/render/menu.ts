/**
 * Bildschirme außerhalb des Spielfelds: Home, Pause und Ergebnis, dazu der Pause-Knopf im Match.
 * Alles in Welteinheiten (1600 × 900) über dem abgedunkelten Spielfeld, Klicks über stage.zuWelt.
 * Knöpfe sind eckig mit abgeschrägten Ecken wie der Feuer-Knopf; rund sind nur Bumper und x2.
 */
import { TEXTE } from '../i18n/de';
import { GARAGE_TEXTE } from '../i18n/garage';
import { MATCH_TEXTE, ONLINE_TEXTE } from '../i18n/online';
import { TECHTREE_TEXTE } from '../i18n/techtree';
import { PROFIL_TEXTE } from '../i18n/profil';
import { NEON, leuchten } from './neon';
import type { Feld } from './panel';
import { zeichneProfilKopf, type ProfilKopf } from './profilAnzeige';

const SCHRIFT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
const MITTE = 800;

export interface Knopf {
  id: string;
  feld: Feld;
  text: string;
  /** Kleine Tastenangabe oben links im Knopf. */
  taste?: string;
}

function knopfBei(
  id: string,
  x: number,
  y: number,
  b: number,
  h: number,
  text: string,
  taste?: string,
): Knopf {
  return { id, feld: { x, y, b, h }, text, taste };
}

function drin(f: Feld, x: number, y: number): boolean {
  return x >= f.x && x <= f.x + f.b && y >= f.y && y <= f.y + f.h;
}

/** Welcher Knopf liegt unter dem Punkt? */
export function knopfTreffer(knoepfe: readonly Knopf[], x: number, y: number): Knopf | null {
  return knoepfe.find((k) => drin(k.feld, x, y)) ?? null;
}

export function sperrung(c: CanvasRenderingContext2D, px: number): void {
  (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${px}px`;
}

export function abgeschraegt(c: CanvasRenderingContext2D, f: Feld, k: number): void {
  c.beginPath();
  c.moveTo(f.x + k, f.y);
  c.lineTo(f.x + f.b - k, f.y);
  c.lineTo(f.x + f.b, f.y + k);
  c.lineTo(f.x + f.b, f.y + f.h - k);
  c.lineTo(f.x + f.b - k, f.y + f.h);
  c.lineTo(f.x + k, f.y + f.h);
  c.lineTo(f.x, f.y + f.h - k);
  c.lineTo(f.x, f.y + k);
  c.closePath();
}

export interface KnopfStil {
  /** Maus liegt darüber. */
  hover: boolean;
  /** Ausgewählt (z. B. die Bot-Stufe) oder Hauptknopf: gefüllt und leuchtend. */
  voll?: boolean;
  /** Schriftgröße des Textes. */
  groesse?: number;
}

export function zeichneKnopf(c: CanvasRenderingContext2D, k: Knopf, s: KnopfStil): void {
  const f = k.feld;
  const groesse = s.groesse ?? 18;
  c.save();
  c.fillStyle = s.voll
    ? `rgba(42, 245, 255, ${s.hover ? 0.32 : 0.22})`
    : `rgba(2, 3, 10, ${s.hover ? 0.55 : 0.7})`;
  abgeschraegt(c, f, 10);
  c.fill();
  c.strokeStyle = NEON.cyan;
  c.lineWidth = s.voll || s.hover ? 2 : 1.2;
  c.globalAlpha = s.voll || s.hover ? 1 : 0.55;
  const rahmen = (): void => {
    abgeschraegt(c, f, 10);
    c.stroke();
  };
  if (s.voll || s.hover) leuchten(c, NEON.cyan, s.voll ? 10 : 6, rahmen, 1);
  rahmen();
  c.globalAlpha = s.voll || s.hover ? 1 : 0.8;
  c.fillStyle = s.voll ? '#ffffff' : NEON.cyan;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `800 ${groesse}px ${SCHRIFT}`;
  sperrung(c, Math.round(groesse / 6));
  c.fillText(k.text, f.x + f.b / 2, f.y + f.h / 2 + 1);
  if (k.taste) {
    c.font = `800 10px ${SCHRIFT}`;
    sperrung(c, 1);
    c.textAlign = 'left';
    c.fillStyle = NEON.cyan;
    c.globalAlpha = 0.7;
    c.fillText(k.taste, f.x + 12, f.y + 13);
  }
  c.restore();
}

/** Spielfeld abdunkeln, damit Texte darüber gut lesbar sind. */
export function abdunkeln(c: CanvasRenderingContext2D, staerke: number): void {
  c.save();
  c.fillStyle = `rgba(2, 3, 10, ${staerke})`;
  c.fillRect(0, 0, 1600, 900);
  c.restore();
}

export function leuchtText(
  c: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  groesse: number,
  farbe: string,
  unscharf: number,
  ausrichtung: CanvasTextAlign = 'center',
): void {
  c.save();
  c.font = `900 ${groesse}px ${SCHRIFT}`;
  sperrung(c, Math.round(groesse / 10));
  c.textAlign = ausrichtung;
  c.textBaseline = 'alphabetic';
  c.fillStyle = farbe;
  leuchten(c, farbe, unscharf, () => c.fillText(text, x, y));
  c.fillText(text, x, y);
  c.restore();
}

/** Kasten mit der Steuerung, oben links bei (x, y), Breite b. */
function zeichneSteuerung(c: CanvasRenderingContext2D, x: number, y: number, b: number): void {
  const zeilen = TEXTE.steuerungListe;
  const h = 56 + zeilen.length * 26;
  c.save();
  c.fillStyle = 'rgba(2, 3, 10, 0.72)';
  c.fillRect(x, y, b, h);
  c.strokeStyle = NEON.cyan;
  c.globalAlpha = 0.35;
  c.lineWidth = 1;
  c.strokeRect(x, y, b, h);
  c.globalAlpha = 0.85;
  c.fillStyle = NEON.cyan;
  c.textBaseline = 'alphabetic';
  c.font = `800 13px ${SCHRIFT}`;
  sperrung(c, 3);
  c.fillText(TEXTE.steuerung, x + 24, y + 32);
  sperrung(c, 0);
  zeilen.forEach(([was, wie], i) => {
    const zy = y + 64 + i * 26;
    c.globalAlpha = 0.9;
    c.font = `800 15px ${SCHRIFT}`;
    c.fillStyle = NEON.cyan;
    c.fillText(was, x + 24, zy);
    c.globalAlpha = 0.85;
    c.font = `500 15px ${SCHRIFT}`;
    c.fillStyle = '#dfe6f5';
    c.fillText(wie, x + 150, zy);
  });
  c.restore();
}

// ---------- Home ----------

export interface HomeLayout {
  profil: Knopf;
  spielen: Knopf;
  eigenes: Knopf;
  online: Knopf;
  garage: Knopf;
  techtree: Knopf;
  stufen: Knopf[];
}

export function homeLayout(stufen: readonly string[], namen: readonly string[]): HomeLayout {
  const b = 170;
  const luecke = 14;
  const x0 = MITTE - (stufen.length * b + (stufen.length - 1) * luecke) / 2;
  return {
    profil: knopfBei('profil', 1356, 24, 220, 54, PROFIL_TEXTE.knopf, PROFIL_TEXTE.taste),
    spielen: knopfBei(
      'spielen',
      MITTE - 528,
      318,
      380,
      84,
      TEXTE.spielenGegenBot,
      TEXTE.spielenTaste,
    ),
    eigenes: knopfBei('eigenes', MITTE - 136, 318, 260, 84, TEXTE.eigenesMatch, TEXTE.eigenesTaste),
    online: knopfBei(
      'online',
      MITTE + 136,
      318,
      180,
      84,
      ONLINE_TEXTE.knopfHome,
      ONLINE_TEXTE.tasteHome,
    ),
    garage: knopfBei('garage', 1356, 90, 220, 54, GARAGE_TEXTE.knopfHome, GARAGE_TEXTE.tasteHome),
    techtree: knopfBei(
      'techtree',
      MITTE + 328,
      318,
      200,
      84,
      TECHTREE_TEXTE.knopfHome,
      TECHTREE_TEXTE.tasteHome,
    ),
    stufen: stufen.map((s, i) =>
      knopfBei(`stufe:${s}`, x0 + i * (b + luecke), 474, b, 54, namen[i] ?? s),
    ),
  };
}

export function homeKnoepfe(l: HomeLayout): Knopf[] {
  return [l.profil, l.spielen, l.eigenes, l.online, l.techtree, l.garage, ...l.stufen];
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
  zeichneKnopf(c, l.profil, { hover: hover === l.profil.id, groesse: 20 });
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
  zeichneKnopf(c, l.eigenes, { hover: hover === l.eigenes.id, groesse: 22 });
  zeichneKnopf(c, l.online, { hover: hover === l.online.id, groesse: 22 });
  zeichneKnopf(c, l.garage, { hover: hover === l.garage.id, groesse: 20 });
  zeichneKnopf(c, l.techtree, { hover: hover === l.techtree.id, groesse: 22 });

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

// ---------- Pause ----------

export interface PauseLayout {
  weiter: Knopf;
  aufgeben: Knopf;
}

export function pauseLayout(): PauseLayout {
  return {
    weiter: knopfBei('weiter', MITTE - 200, 300, 400, 70, TEXTE.weiter, TEXTE.escTaste),
    aufgeben: knopfBei('aufgeben', MITTE - 200, 386, 400, 70, TEXTE.aufgeben),
  };
}

export function pauseKnoepfe(l: PauseLayout): Knopf[] {
  return [l.weiter, l.aufgeben];
}

export function zeichnePause(
  c: CanvasRenderingContext2D,
  l: PauseLayout,
  hover: string | null,
  /** Online hält nichts an: anderer Titel und ein Hinweis darunter. */
  online = false,
): void {
  abdunkeln(c, online ? 0.35 : 0.6);
  leuchtText(c, online ? MATCH_TEXTE.pauseTitel : TEXTE.pause, MITTE, 240, 64, NEON.cyan, 14);
  if (online) leuchtText(c, MATCH_TEXTE.pauseHinweis, MITTE, 276, 20, NEON.gelb, 6);
  zeichneKnopf(c, l.weiter, { hover: hover === l.weiter.id, voll: true, groesse: 22 });
  zeichneKnopf(c, l.aufgeben, { hover: hover === l.aufgeben.id, groesse: 22 });
  zeichneSteuerung(c, MITTE - 340, 500, 680);
}

/** Kleiner Pause-Knopf oben rechts im Match. */
export const PAUSE_KNOPF: Knopf = knopfBei('pause', 1530, 22, 46, 40, '');

export function zeichnePauseKnopf(c: CanvasRenderingContext2D, hover: boolean): void {
  const f = PAUSE_KNOPF.feld;
  zeichneKnopf(c, PAUSE_KNOPF, { hover });
  c.save();
  c.fillStyle = NEON.cyan;
  c.globalAlpha = hover ? 1 : 0.8;
  const mx = f.x + f.b / 2;
  c.fillRect(mx - 8, f.y + 11, 5, f.h - 22);
  c.fillRect(mx + 3, f.y + 11, 5, f.h - 22);
  c.restore();
}

// ---------- Ergebnis ----------

export interface ErgebnisLayout {
  nochmal: Knopf;
  menue: Knopf;
}

export function ergebnisLayout(): ErgebnisLayout {
  return {
    nochmal: knopfBei('nochmal', MITTE - 270, 600, 260, 72, TEXTE.nochmal, TEXTE.spielenTaste),
    menue: knopfBei('menue', MITTE + 10, 600, 260, 72, TEXTE.menue, TEXTE.escTaste),
  };
}

export function ergebnisKnoepfe(l: ErgebnisLayout): Knopf[] {
  return [l.nochmal, l.menue];
}

export interface ErgebnisDaten {
  titel: string;
  farbe: string;
  zeile: string;
  /** Eine Spalte je Panzer: Name und Farbe der Überschrift. */
  spalten: { name: string; farbe: string }[];
  /** Tabellenzeilen: Beschriftung und ein Wert je Spalte. */
  tabelle: { name: string; werte: (number | string)[] }[];
}

/** Breite der Beschriftungsspalte und einer Wertespalte der Ergebnis-Tabelle. */
const ERGEBNIS_BESCHRIFTUNG = 250;
const ERGEBNIS_SPALTE = 104;

export function zeichneErgebnis(
  c: CanvasRenderingContext2D,
  l: ErgebnisLayout,
  d: ErgebnisDaten,
  hover: string | null,
): void {
  abdunkeln(c, 0.62);
  leuchtText(c, d.titel, MITTE, 200, 96, d.farbe, 18);
  c.save();
  c.textAlign = 'center';
  c.font = `800 18px ${SCHRIFT}`;
  sperrung(c, 3);
  c.fillStyle = NEON.cyan;
  c.globalAlpha = 0.85;
  c.fillText(d.zeile, MITTE, 252);

  // Tabelle: links die Beschriftung, rechts eine Spalte je Panzer, das Ganze mittig
  const breite = ERGEBNIS_BESCHRIFTUNG + d.spalten.length * ERGEBNIS_SPALTE;
  const links = MITTE - breite / 2;
  const spalteX = (i: number): number =>
    links + ERGEBNIS_BESCHRIFTUNG + i * ERGEBNIS_SPALTE + ERGEBNIS_SPALTE / 2;
  const oben = 316;
  const zeile = 42;
  const hoehe = 52 + d.tabelle.length * zeile;
  c.fillStyle = 'rgba(2, 3, 10, 0.72)';
  c.globalAlpha = 1;
  c.fillRect(links - 28, oben - 34, breite + 56, hoehe);
  c.strokeStyle = NEON.cyan;
  c.globalAlpha = 0.35;
  c.strokeRect(links - 28, oben - 34, breite + 56, hoehe);
  c.globalAlpha = 1;
  c.font = `800 14px ${SCHRIFT}`;
  sperrung(c, 2);
  d.spalten.forEach((s, i) => {
    c.fillStyle = s.farbe;
    c.fillText(s.name, spalteX(i), oben);
  });
  sperrung(c, 0);
  d.tabelle.forEach((r, i) => {
    const y = oben + zeile + i * zeile;
    c.textAlign = 'left';
    c.font = `600 18px ${SCHRIFT}`;
    c.fillStyle = '#dfe6f5';
    c.fillText(r.name, links, y);
    c.textAlign = 'center';
    c.font = `800 22px ${SCHRIFT}`;
    c.fillStyle = NEON.cyan;
    r.werte.forEach((w, k) => c.fillText(String(w), spalteX(k), y));
  });
  c.restore();

  zeichneKnopf(c, l.nochmal, { hover: hover === l.nochmal.id, voll: true, groesse: 24 });
  zeichneKnopf(c, l.menue, { hover: hover === l.menue.id, groesse: 24 });
}

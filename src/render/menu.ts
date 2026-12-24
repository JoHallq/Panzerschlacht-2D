/**
 * Bildschirme außerhalb des Spielfelds: Pause und Ergebnis, dazu der Pause-Knopf im Match und die
 * gemeinsamen Knopf-Helfer. Der Startbildschirm steht in home.ts.
 * Alles in Welteinheiten (1600 × 900) über dem abgedunkelten Spielfeld, Klicks über stage.zuWelt.
 * Knöpfe sind einfache Kästen ohne Leuchten; Schrift und Farben stehen in stil.ts.
 */
import { SCHRIFT, UI } from './stil';
import { klang } from '../audio/klang';
import { TEXTE } from '../i18n/de';
import { MATCH_TEXTE } from '../i18n/online';
import { leuchten } from './neon';
import type { Feld } from './panel';
import { istTouch } from './touchModus';
import { TON_Y_PAUSE, zeichneTon } from './ton';

export const MITTE = 800;

export interface Knopf {
  id: string;
  feld: Feld;
  text: string;
  /** Kleine Tastenangabe oben links im Knopf. */
  taste?: string;
}

export function knopfBei(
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

/** Einfacher rechteckiger Kasten als Pfad (Füllen und Rahmen macht der Aufrufer). */
export function kasten(c: CanvasRenderingContext2D, f: Feld): void {
  c.beginPath();
  c.rect(f.x, f.y, f.b, f.h);
}

export interface KnopfStil {
  /** Maus liegt darüber. */
  hover: boolean;
  /** Ausgewählt (z. B. die Bot-Stufe) oder Hauptknopf: heller gefüllt. */
  voll?: boolean;
  /** Schriftgröße des Textes. */
  groesse?: number;
}

export function zeichneKnopf(c: CanvasRenderingContext2D, k: Knopf, s: KnopfStil): void {
  const f = k.feld;
  const groesse = s.groesse ?? 18;
  c.save();
  c.fillStyle = s.voll
    ? `rgba(62, 116, 166, ${s.hover ? 0.95 : 0.8})`
    : s.hover
      ? 'rgba(34, 66, 100, 0.92)'
      : 'rgba(9, 22, 39, 0.82)';
  kasten(c, f);
  c.fill();
  c.strokeStyle = `rgba(143, 196, 238, ${s.voll || s.hover ? 0.75 : 0.32})`;
  c.lineWidth = 1;
  c.stroke();
  c.fillStyle = s.voll || s.hover ? UI.hell : UI.akzent;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `800 ${groesse}px ${SCHRIFT}`;
  sperrung(c, Math.round(groesse / 6));
  c.fillText(k.text, f.x + f.b / 2, f.y + f.h / 2 + 1);
  if (k.taste && !istTouch()) {
    c.font = `800 10px ${SCHRIFT}`;
    sperrung(c, 1);
    c.textAlign = 'left';
    c.fillStyle = UI.akzent;
    c.globalAlpha = 0.7;
    c.fillText(k.taste, f.x + 12, f.y + 13);
  }
  c.restore();
}

/** Spielfeld abdunkeln, damit Texte darüber gut lesbar sind. */
export function abdunkeln(c: CanvasRenderingContext2D, staerke: number): void {
  c.save();
  c.fillStyle = `rgba(5, 14, 27, ${staerke})`;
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
  // oben heller, unten die Farbe selbst, dazu nur ein Hauch Schein
  const verlauf = c.createLinearGradient(0, y - groesse * 1.3, 0, y);
  verlauf.addColorStop(0, UI.hell);
  verlauf.addColorStop(1, farbe);
  c.fillStyle = verlauf;
  c.save();
  c.globalAlpha *= 0.35;
  leuchten(c, farbe, unscharf, () => c.fillText(text, x, y), 1);
  c.restore();
  c.fillText(text, x, y);
  c.restore();
}

/** Kasten mit der Steuerung, oben links bei (x, y), Breite b. */
export function zeichneSteuerung(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  b: number,
): void {
  // am Finger gibt es keine Tasten
  if (istTouch()) return;
  const zeilen = TEXTE.steuerungListe;
  const h = 56 + zeilen.length * 26;
  c.save();
  c.fillStyle = 'rgba(5, 14, 27, 0.72)';
  c.fillRect(x, y, b, h);
  c.strokeStyle = UI.akzent;
  c.globalAlpha = 0.35;
  c.lineWidth = 1;
  c.strokeRect(x, y, b, h);
  c.globalAlpha = 0.85;
  c.fillStyle = UI.akzent;
  c.textBaseline = 'alphabetic';
  c.font = `800 13px ${SCHRIFT}`;
  sperrung(c, 3);
  c.fillText(TEXTE.steuerung, x + 24, y + 32);
  sperrung(c, 0);
  zeilen.forEach(([was, wie], i) => {
    const zy = y + 64 + i * 26;
    c.globalAlpha = 0.9;
    c.font = `800 15px ${SCHRIFT}`;
    c.fillStyle = UI.akzent;
    c.fillText(was, x + 24, zy);
    c.globalAlpha = 0.85;
    c.font = `500 15px ${SCHRIFT}`;
    c.fillStyle = '#dfe6f5';
    c.fillText(wie, x + 150, zy);
  });
  c.restore();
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
  runde = 1,
): void {
  abdunkeln(c, online ? 0.35 : 0.6);
  leuchtText(c, online ? MATCH_TEXTE.pauseTitel : TEXTE.pause, MITTE, 240, 64, UI.akzent, 14);
  const zusatz = online ? ` · ${MATCH_TEXTE.pauseHinweis}` : '';
  leuchtText(c, `${TEXTE.runde(runde)}${zusatz}`, MITTE, 276, 20, online ? UI.gelb : UI.matt, 6);
  zeichneKnopf(c, l.weiter, { hover: hover === l.weiter.id, voll: true, groesse: 22 });
  zeichneKnopf(c, l.aufgeben, { hover: hover === l.aufgeben.id, groesse: 22 });
  zeichneTon(c, TON_Y_PAUSE, klang.lautstaerke, hover);
  zeichneSteuerung(c, MITTE - 340, 536, 680);
}

/** Kleiner Pause-Knopf oben rechts im Match. */
export const PAUSE_KNOPF: Knopf = knopfBei('pause', 1530, 22, 46, 40, '');

export function zeichnePauseKnopf(c: CanvasRenderingContext2D, hover: boolean): void {
  const f = PAUSE_KNOPF.feld;
  zeichneKnopf(c, PAUSE_KNOPF, { hover });
  c.save();
  c.fillStyle = UI.akzent;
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
  c.fillStyle = UI.akzent;
  c.globalAlpha = 0.85;
  c.fillText(d.zeile, MITTE, 252);

  // Tabelle: links die Beschriftung, rechts eine Spalte je Panzer, das Ganze mittig
  const breite = ERGEBNIS_BESCHRIFTUNG + d.spalten.length * ERGEBNIS_SPALTE;
  const links = MITTE - breite / 2;
  const spalteX = (i: number): number =>
    links + ERGEBNIS_BESCHRIFTUNG + i * ERGEBNIS_SPALTE + ERGEBNIS_SPALTE / 2;
  const oben = 316;
  // mit der Punkte-Zeile sind es 7 Zeilen: enger, damit die Tabelle über den Knöpfen (y 600) endet
  const zeile = Math.min(42, Math.floor(258 / d.tabelle.length));
  const hoehe = 52 + d.tabelle.length * zeile;
  c.fillStyle = 'rgba(5, 14, 27, 0.72)';
  c.globalAlpha = 1;
  c.fillRect(links - 28, oben - 34, breite + 56, hoehe);
  c.strokeStyle = UI.akzent;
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
    c.fillStyle = UI.akzent;
    r.werte.forEach((w, k) => c.fillText(String(w), spalteX(k), y));
  });
  c.restore();

  zeichneKnopf(c, l.nochmal, { hover: hover === l.nochmal.id, voll: true, groesse: 24 });
  zeichneKnopf(c, l.menue, { hover: hover === l.menue.id, groesse: 24 });
}

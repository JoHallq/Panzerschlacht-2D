/**
 * Profil-Anzeigen: Level mit dünner XP-Leiste und Münzen auf dem Startbildschirm,
 * und der Fortschritt des Matches („+XP“, „+MÜNZEN“, Waffen-XP, „LEVEL UP“) im Ergebnis.
 */
import { SCHRIFT, UI } from './stil';
import type { FortschrittErgebnis } from '../app/fortschritt';
import { PROFIL_TEXTE as T } from '../i18n/profil';
import { TRICK_TEXTE } from '../i18n/trickshot';

import { leuchtText, sperrung } from './menu';

export interface ProfilKopf {
  level: number;
  /** Anteil im aktuellen Level, 0 bis unter 1. */
  anteil: number;
  muenzen: number;
}

/** XP-Leiste: dünner Balken, gefüllt bis anteil. */
export function zeichneXpLeiste(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  b: number,
  h: number,
  anteil: number,
): void {
  c.save();
  c.fillStyle = 'rgba(5, 14, 27, 0.7)';
  c.fillRect(x, y, b, h);
  c.fillStyle = UI.akzent;
  c.fillRect(x, y, Math.round(b * Math.max(0, Math.min(1, anteil))), h);
  c.strokeStyle = UI.akzent;
  c.globalAlpha = 0.5;
  c.lineWidth = 1;
  c.strokeRect(x + 0.5, y + 0.5, b - 1, h - 1);
  c.restore();
}

/** Unten links auf dem Startbildschirm, klein: LEVEL n und Münzen, darunter die XP-Leiste. */
export function zeichneProfilKopf(c: CanvasRenderingContext2D, d: ProfilKopf): void {
  c.save();
  c.font = `800 20px ${SCHRIFT}`;
  sperrung(c, 2);
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  c.fillStyle = UI.akzent;
  c.fillText(`${T.level} ${d.level}`, 64, 826);
  c.textAlign = 'right';
  c.fillStyle = UI.gelb;
  c.fillText(`${d.muenzen} ${T.muenzen}`, 364, 826);
  c.restore();
  zeichneXpLeiste(c, 64, 840, 300, 6, d.anteil);
}

/** Streifen unter den Knöpfen des Ergebnis-Bildschirms. */
export function zeichneFortschritt(
  c: CanvasRenderingContext2D,
  e: FortschrittErgebnis,
  training: boolean,
  waffenName: (id: number) => string,
): void {
  const mitte = 800;
  c.save();
  c.textAlign = 'center';
  if (training) {
    c.font = `800 16px ${SCHRIFT}`;
    sperrung(c, 3);
    c.fillStyle = UI.akzent;
    c.globalAlpha = 0.8;
    c.fillText(T.trainingKeine, mitte, 740);
    c.restore();
    return;
  }
  // alle Zeilen zusammen (Aufstieg, Trickshots, Waffen, Neues) enden bei 880, über dem Bildrand (900)
  let y = 722;
  if (e.levelNachher > e.levelVorher) {
    leuchtText(c, T.levelUp, mitte, y + 14, 52, UI.gelb, 22);
    c.font = `800 20px ${SCHRIFT}`;
    sperrung(c, 3);
    c.fillStyle = UI.gelb;
    c.fillText(T.levelWechsel(e.levelVorher, e.levelNachher), mitte, y + 42);
    y += 72;
  }
  c.font = `900 30px ${SCHRIFT}`;
  sperrung(c, 3);
  c.fillStyle = UI.akzent;
  c.fillText(T.plusXp(e.xp), mitte - 150, y + 10);
  c.fillStyle = UI.gelb;
  c.fillText(T.plusMuenzen(e.muenzen), mitte + 150, y + 10);
  if (e.trickXp > 0) {
    c.font = `800 16px ${SCHRIFT}`;
    sperrung(c, 2);
    c.fillStyle = UI.rot;
    c.fillText(TRICK_TEXTE.plusXp(e.trickXp), mitte, y + 34);
    y += 20;
  }
  if (e.waffen.length > 0) {
    c.font = `700 15px ${SCHRIFT}`;
    sperrung(c, 2);
    c.fillStyle = '#dfe6f5';
    c.globalAlpha = 0.85;
    const teile = e.waffen.slice(0, 4).map((w) => `${waffenName(w.id)} +${w.xp}`);
    c.fillText(`${T.waffenXp}:  ${teile.join('  ·  ')}`, mitte, y + 42);
  }
  if (e.neu.length > 0) {
    c.font = `900 20px ${SCHRIFT}`;
    sperrung(c, 3);
    c.fillStyle = UI.gruen;
    c.globalAlpha = 1;
    const namen = e.neu.slice(0, 3).map(waffenName).join('  ·  ');
    const mehr = e.neu.length > 3 ? `  +${e.neu.length - 3}` : '';
    c.fillText(`${T.neu}: ${namen}${mehr}`, mitte, y + 66);
  }
  c.restore();
}

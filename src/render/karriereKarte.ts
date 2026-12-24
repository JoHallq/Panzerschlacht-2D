/** Untere Karte der Weltkarte: die gewählte Mission mit Text, Werten, Zielen und Startknopf. */
import { SCHRIFT, UI } from './stil';
import { BOSS_TEXTE } from '../i18n/boss';
import { KARRIERE_TEXTE as T } from '../i18n/karriere';
import { GEBIETE } from '../karriere/missionen';
import { muenzenFuer } from '../karriere/sterne';
import type { KarteDaten, KarteLayout } from './karriere';
import { kasten, leuchtText, sperrung, zeichneKnopf } from './menu';

import { zeichneStern } from './sterne';
import { umbrechen } from './textHilfe';

export const KARTE = { x: 40, y: 626, b: 1520, h: 254 } as const;

/** Farbe je Gebiet. */
export const FARBEN = [UI.gelb, UI.akzent, UI.rot, '#cfd6e6', UI.violett] as const;

export function text(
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

export function zeichneMissionsKarte(
  c: CanvasRenderingContext2D,
  d: KarteDaten,
  l: KarteLayout,
  hover: string | null,
): void {
  const m = d.auswahl;
  const farbe = FARBEN[m.gebiet]!;
  const f = KARTE;
  c.save();
  kasten(c, f);
  c.fillStyle = 'rgba(5, 14, 27, 0.86)';
  c.fill();
  c.strokeStyle = farbe;
  c.lineWidth = 2;
  c.stroke();
  c.restore();
  text(
    c,
    m.boss
      ? `${GEBIETE[m.gebiet]!.name} · ${BOSS_TEXTE.boss}`
      : `${GEBIETE[m.gebiet]!.name} · MISSION ${m.nr + 1}`,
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
  const info = m.boss ? BOSS_TEXTE.werte(m.boss.leben, m.boss.schild) : null;
  const gegner = e.modus === 'ffa' ? e.bots.length : e.bots.filter((b) => b.team !== 0).length;
  text(
    c,
    `${info ?? `${gegner} GEGNER  ·  ${e.spielart === 'punkte' ? 'PUNKTE' : 'NORMAL'}`}  ·  WIND ${e.wind ? e.windMax : 0}`,
    f.x + 34,
    f.y + f.h - 28,
    14,
    farbe,
    'left',
    800,
    3,
  );
  if (m.boss) {
    text(
      c,
      `${BOSS_TEXTE.sonderregel}: ${BOSS_TEXTE.regelKurz[m.boss.art]}`,
      f.x + 34,
      f.y + f.h - 56,
      14,
      UI.rot,
      'left',
      800,
      2,
    );
  }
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
    text(c, z, f.x + 800, y, 16, i < erreicht ? UI.gelb : '#dfe6f5', 'left', 700, 1);
    text(c, `+${muenzenFuer(m, i, i + 1)}`, f.x + 1170, y, 18, UI.gelb, 'right', 800, 1);
  });
  zeichneKnopf(c, l.starten, { hover: hover === l.starten.id, voll: true, groesse: 28 });
}

/** Sterne und Münzen einer Mission im Ergebnis-Bildschirm (4.6), rechts neben der Tabelle. */
import { KARRIERE_TEXTE as T } from '../i18n/karriere';
import { GEBIETE, type Mission } from '../karriere/missionen';
import type { MissionsErgebnis } from '../karriere/sterne';
import { SCHRIFT, abgeschraegt, leuchtText, sperrung } from './menu';
import { NEON } from './neon';
import { zeichneStern } from './sterne';

const FELD = { x: 1190, y: 282, b: 360, h: 290 } as const;

function zeile(
  c: CanvasRenderingContext2D,
  t: string,
  x: number,
  y: number,
  groesse: number,
  farbe: string,
): void {
  c.save();
  c.font = `800 ${groesse}px ${SCHRIFT}`;
  sperrung(c, 2);
  c.textAlign = 'center';
  c.fillStyle = farbe;
  c.fillText(t, x, y);
  c.restore();
}

export function zeichneMissionsErgebnis(
  c: CanvasRenderingContext2D,
  m: Mission,
  e: MissionsErgebnis,
): void {
  const mx = FELD.x + FELD.b / 2;
  c.save();
  abgeschraegt(c, FELD, 12);
  c.fillStyle = 'rgba(2, 3, 10, 0.78)';
  c.fill();
  c.strokeStyle = NEON.gelb;
  c.lineWidth = 2;
  c.stroke();
  c.restore();
  zeile(
    c,
    `${GEBIETE[m.gebiet]!.name} · ${T.ergebnis.mission} ${m.nr + 1}`,
    mx,
    FELD.y + 34,
    13,
    NEON.cyan,
  );
  zeile(c, m.name, mx, FELD.y + 66, 22, '#ffffff');
  // drei Sterne; neu erreichte größer und weiß-gelb
  for (let s = 0; s < 3; s++) {
    const voll = s < e.sterne;
    const neu = voll && s >= e.vorher;
    zeichneStern(c, mx + (s - 1) * 92, FELD.y + 140, neu ? 38 : 32, voll, neu);
  }
  if (e.sterne === 0) zeile(c, T.ergebnis.keine, mx, FELD.y + 206, 18, NEON.pink);
  else if (e.sterne > e.vorher) leuchtText(c, T.ergebnis.neu, mx, FELD.y + 214, 26, NEON.gelb, 12);
  else zeile(c, T.ergebnis.bisher(e.vorher), mx, FELD.y + 206, 15, '#dfe6f5');
  zeile(
    c,
    e.muenzen > 0 ? T.ergebnis.muenzen(e.muenzen) : T.ergebnis.keineMuenzen,
    mx,
    FELD.y + 262,
    e.muenzen > 0 ? 24 : 15,
    e.muenzen > 0 ? NEON.gelb : '#dfe6f5',
  );
}

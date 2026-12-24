/**
 * Map-Objekte im Neon-Stil (2.9, 2.10, 2.13): lila Bumper
 * (Striche und Kreise), 2x-Felder (rot gestrichelter Kreis mit Schraffur), 3x-Felder (ebenso, als
 * Raute in Pink) und Portale (schwarze Löcher, eins orange, eins blau, mit Funken ringsum).
 */
import { SCHRIFT } from './stil';
import { STRICH_HALB, type Bumper, type Feld, type Objekte, type Portal } from '../sim/objekte';
import { NEON, leuchten } from './neon';

const BUMPER_DUNKEL = '#7a2bd6';
const BUMPER_HELL = '#c89bff';
/** Farbe je Ende des Portalpaars. */
const PORTAL_FARBEN = ['#ff8a2a', '#4d6bff'] as const;
/** Farbe der Felder je Faktor; auch alles, was ein Feld verstärkt hat, trägt sie. */
const FELD_FARBEN = { 2: '#ff3040', 3: NEON.pink } as const;

export function feldFarbe(faktor: number): string {
  return faktor >= 3 ? FELD_FARBEN[3] : FELD_FARBEN[2];
}

function polygon(c: CanvasRenderingContext2D, ecken: [number, number][]): void {
  c.beginPath();
  ecken.forEach(([x, y], i) => (i === 0 ? c.moveTo(x, y) : c.lineTo(x, y)));
  c.closePath();
}

function zeichneBumper(c: CanvasRenderingContext2D, b: Bumper): void {
  c.save();
  c.lineCap = 'round';
  const bahn = (): void => {
    c.beginPath();
    if (b.art === 'kreis') c.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    else {
      c.moveTo(b.x, b.y);
      c.lineTo(b.x2, b.y2);
    }
  };
  c.strokeStyle = BUMPER_DUNKEL;
  c.lineWidth = b.art === 'kreis' ? 6 : 2 * STRICH_HALB + 2;
  if (b.art === 'kreis') {
    c.fillStyle = 'rgba(122, 43, 214, 0.22)';
    bahn();
    c.fill();
  }
  leuchten(c, NEON.violett, 10, () => {
    bahn();
    c.stroke();
  });
  c.strokeStyle = BUMPER_HELL;
  c.lineWidth = 2;
  bahn();
  c.stroke();
  c.restore();
}

export function beschrifte(
  c: CanvasRenderingContext2D,
  t: string,
  x: number,
  y: number,
  farbe: string,
  groesse = 22,
): void {
  c.save();
  c.font = `800 ${groesse}px ${SCHRIFT}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineWidth = 4;
  c.lineJoin = 'round';
  c.strokeStyle = 'rgba(2, 3, 10, 0.85)';
  c.strokeText(t, x, y + 1);
  c.fillStyle = farbe;
  c.fillText(t, x, y + 1);
  c.restore();
}

/** Abstand der Schraffur-Linien im Feld (Pixel). */
const SCHRAFFUR = 11;

function zeichneFeld(c: CanvasRenderingContext2D, f: Feld, tick: number): void {
  const farbe = feldFarbe(f.faktor);
  c.save();
  const bahn = (): void => {
    if (f.faktor === 2) {
      c.beginPath();
      c.arc(f.x, f.y, f.r, 0, Math.PI * 2);
    } else {
      polygon(c, [
        [f.x, f.y - f.r],
        [f.x + f.r, f.y],
        [f.x, f.y + f.r],
        [f.x - f.r, f.y],
      ]);
    }
  };
  c.fillStyle = farbe;
  c.globalAlpha = 0.12;
  bahn();
  c.fill();
  // Schraffur, die langsam wandert (nur Anzeige, kein Zustand)
  c.strokeStyle = farbe;
  c.lineWidth = 2;
  c.globalAlpha = 0.55;
  c.save();
  bahn();
  c.clip();
  c.beginPath();
  for (let d = -2 * f.r + ((tick * 0.12) % SCHRAFFUR); d < 2 * f.r; d += SCHRAFFUR) {
    c.moveTo(f.x + d - f.r / 2, f.y + f.r);
    c.lineTo(f.x + d + f.r / 2, f.y - f.r);
  }
  c.stroke();
  c.restore();
  c.globalAlpha = 1;
  c.lineWidth = 2.5;
  c.setLineDash([10, 6]);
  leuchten(c, farbe, 8, () => {
    bahn();
    c.stroke();
  });
  c.restore();
  beschrifte(c, `${f.faktor}x`, f.x, f.y, '#ffffff');
}

/** Funken ums Portal: zwei Ringe aus kurzen Strichen, die gegeneinander kreisen. */
const FUNKEN = [
  { n: 7, abstand: 7, laenge: 0.16, tempo: 0.012 },
  { n: 9, abstand: 14, laenge: 0.1, tempo: -0.008 },
] as const;

function zeichnePortal(c: CanvasRenderingContext2D, p: Portal, tick: number): void {
  const farbe = PORTAL_FARBEN[p.ende];
  const loch = (): void => {
    c.beginPath();
    c.arc(p.x, p.y, p.r, 0, Math.PI * 2);
  };
  c.save();
  c.strokeStyle = farbe;
  c.lineWidth = 3;
  leuchten(c, farbe, 12, () => {
    loch();
    c.stroke();
  });
  // erst danach füllen, damit das Loch trotz Leuchten schwarz bleibt
  c.fillStyle = '#000000';
  loch();
  c.fill();
  c.stroke();
  c.lineCap = 'round';
  c.lineWidth = 2;
  for (const ring of FUNKEN) {
    c.beginPath();
    for (let i = 0; i < ring.n; i++) {
      const w = (i * Math.PI * 2) / ring.n + tick * ring.tempo;
      // jeder Funke etwas anders weit weg und anders lang, damit es nicht wie ein Zahnrad aussieht
      const r = p.r + ring.abstand + ((i * 5) % 4) - 1.5;
      const l = ring.laenge * (1 + (i % 3)) * 0.6;
      c.moveTo(p.x + Math.cos(w) * r, p.y + Math.sin(w) * r);
      c.arc(p.x, p.y, r, w, w + l);
    }
    c.globalAlpha = 0.85;
    c.stroke();
  }
  c.restore();
}

/** Alle Objekte der Welt; tick nur für die Bewegung der Schraffur und der Funken. */
export function zeichneObjekte(c: CanvasRenderingContext2D, o: Objekte, tick: number): void {
  for (const f of o.felder) zeichneFeld(c, f, tick);
  for (const p of o.portale) zeichnePortal(c, p, tick);
  for (const b of o.bumper) zeichneBumper(c, b);
}

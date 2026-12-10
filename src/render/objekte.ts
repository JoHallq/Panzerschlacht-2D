/**
 * Map-Objekte im Neon-Stil (2.9, 2.10, 2.13): lila Bumper (Striche und Kreise), x2-Felder (rund),
 * x3-Felder (Raute) und Portale (Sechseck-Ringe). Rund sind nur Bumper-Kreise und x2-Felder,
 * alles andere sind Polygone (Grafikstil im Design-Dokument).
 */
import { STRICH_HALB, type Bumper, type Feld, type Objekte, type Portal } from '../sim/objekte';
import { NEON, leuchten } from './neon';

const BUMPER_DUNKEL = '#7a2bd6';
const BUMPER_HELL = '#c89bff';
/** Farbe je Portalpaar. */
const PORTAL_FARBEN = [NEON.cyan, NEON.gruen] as const;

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

function beschrifte(
  c: CanvasRenderingContext2D,
  t: string,
  x: number,
  y: number,
  farbe: string,
): void {
  c.save();
  c.font = '800 22px "Russo One", system-ui, sans-serif';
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

function zeichneFeld(c: CanvasRenderingContext2D, f: Feld, tick: number): void {
  const farbe = f.faktor === 2 ? NEON.gelb : NEON.pink;
  // leichtes Pulsieren, nur Anzeige (kein Zustand)
  const alpha = 0.16 + 0.05 * ((tick >> 4) % 2);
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
  c.globalAlpha = alpha;
  bahn();
  c.fill();
  c.globalAlpha = 1;
  c.strokeStyle = farbe;
  c.lineWidth = 2.5;
  c.setLineDash([10, 6]);
  leuchten(c, farbe, 8, () => {
    bahn();
    c.stroke();
  });
  c.restore();
  beschrifte(c, `x${f.faktor}`, f.x, f.y, '#ffffff');
  // übrige Runden als Striche unter der Zahl
  c.save();
  c.fillStyle = farbe;
  for (let i = 0; i < f.bleibt; i++) c.fillRect(f.x - 10 + i * 8, f.y + 16, 6, 3);
  c.restore();
}

function sechseck(x: number, y: number, r: number): [number, number][] {
  // Eckpunkte eines liegenden Sechsecks, ohne Winkelfunktion (Anzeige)
  const h = Math.round(r * 0.866);
  const k = Math.round(r / 2);
  return [
    [x + r, y],
    [x + k, y + h],
    [x - k, y + h],
    [x - r, y],
    [x - k, y - h],
    [x + k, y - h],
  ];
}

function zeichnePortal(c: CanvasRenderingContext2D, p: Portal): void {
  const farbe = PORTAL_FARBEN[p.paar % PORTAL_FARBEN.length]!;
  c.save();
  c.fillStyle = 'rgba(2, 3, 10, 0.75)';
  polygon(c, sechseck(p.x, p.y, p.r));
  c.fill();
  c.strokeStyle = farbe;
  c.lineWidth = 3;
  leuchten(c, farbe, 12, () => {
    polygon(c, sechseck(p.x, p.y, p.r));
    c.stroke();
  });
  c.lineWidth = 1.5;
  c.globalAlpha = 0.8;
  polygon(c, sechseck(p.x, p.y, Math.round(p.r * 0.55)));
  c.stroke();
  c.restore();
}

/** Alle Objekte der Welt; tick nur für das Pulsieren der Felder. */
export function zeichneObjekte(c: CanvasRenderingContext2D, o: Objekte, tick: number): void {
  for (const f of o.felder) zeichneFeld(c, f, tick);
  for (const p of o.portale) zeichnePortal(c, p);
  for (const b of o.bumper) zeichneBumper(c, b);
}

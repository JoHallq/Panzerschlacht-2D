import type { Aussehen } from '../profil/profil';
import { RUMPF_FARBEN } from './aussehen';
import type { BossArt } from '../sim/bossTypen';
import { BOSS_STILE } from './bossFormen';
import { ROHR_FORMEN, RUMPF_FORMEN, type P, type RohrForm } from './panzerFormen';

/** Was die Darstellung für einen Panzer braucht. Pixel und Bogenmaß, die Simulation liefert es später. */
export interface PanzerAnsicht {
  /** Mitte der Kette am Boden. */
  x: number;
  y: number;
  /** Neigung des Rumpfs in Bogenmaß, positiv = im Uhrzeigersinn (rechts tiefer). */
  neigung: number;
  /** Rohrwinkel in der Welt, Bogenmaß: 0 = rechts, PI/2 = oben. */
  rohrWinkel: number;
  seite: 'self' | 'team' | 'enemy';
  /** 1 = Turm schaut nach rechts, -1 = nach links. */
  blick: 1 | -1;
  /** Aussehen aus der Garage; ohne = Standard. Nur Anzeige. */
  aussehen?: Aussehen;
  /** Boss-Panzer: eigene Formen, größer gezeichnet (render/bossFormen.ts). */
  boss?: BossArt;
  /** Vereist (Boss „frost“): bläulich getönt. */
  frost?: boolean;
}

export const PANZER_FARBEN = {
  self: '#3f7fc4',
  team: '#6cc4e8',
  enemy: '#c8453a',
} as const;

const KONTUR = '#15131f';
/** Der Rumpf in der Vorlage ist 41 breit, gewünscht sind etwa 29. */
const MASSSTAB = 0.7;
const ROHR_LAENGE = 15;
/** Drehpunkt des Rohrs relativ zur Kettenmitte, in Vorlagen-Einheiten. */
// in der Turmmitte: so springt beim Umdrehen des Turms (über 90°) weder Rohr noch Zielkreis
const ROHR_X = 0;
const ROHR_Y = -18;

function pfad(c: CanvasRenderingContext2D, pts: P[]): void {
  c.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? c.moveTo(x, y) : c.lineTo(x, y)));
  c.closePath();
}

/** Drehpunkt des Rohrs auf dem Turm in Weltkoordinaten (Mitte der Zielanzeige). */
export function rohrDrehpunkt(t: PanzerAnsicht): { x: number; y: number } {
  const px = ROHR_X * t.blick * MASSSTAB;
  const py = ROHR_Y * MASSSTAB;
  const cos = Math.cos(t.neigung);
  const sin = Math.sin(t.neigung);
  return { x: t.x + px * cos - py * sin, y: t.y + px * sin + py * cos };
}

/** Wo das Rohr endet (Mündung) in Weltkoordinaten. */
export function muendung(t: PanzerAnsicht): { x: number; y: number } {
  const { x: wx, y: wy } = rohrDrehpunkt(t);
  return {
    x: wx + Math.cos(t.rohrWinkel) * ROHR_LAENGE,
    y: wy - Math.sin(t.rohrWinkel) * ROHR_LAENGE,
  };
}

/** Index in eine Liste, ungültige Werte fallen auf den Standard (0) zurück. */
function wahl<T>(liste: readonly T[], i: number | undefined): T {
  return liste[i ?? 0] ?? liste[0]!;
}

/** Rohr im Rohr-Koordinatensystem: Teile in Rumpffarbe, bei eigener Farbe die Spitze in Teamfarbe. */
function zeichneRohr(
  c: CanvasRenderingContext2D,
  r: RohrForm,
  farbe: string,
  spitze?: string,
): void {
  c.fillStyle = farbe;
  c.strokeStyle = KONTUR;
  c.lineWidth = 1.2;
  c.lineJoin = 'miter';
  for (const [x, y, l, d] of r.teile) {
    c.beginPath();
    c.rect(x, y, l, d);
    c.fill();
    c.stroke();
  }
  if (!spitze) return;
  const ende = Math.max(...r.teile.map(([x, , l]) => x + l));
  c.fillStyle = spitze;
  for (const [x, y, l, d] of r.teile) {
    if (x + l < ende - 0.01) continue;
    c.fillRect(ende - r.spitze, y + 0.6, r.spitze - 0.6, d - 1.2);
  }
}

/**
 * Zeichnet einen Panzer als flache, eckige Polygone. Kein Leuchten. Mit eigener Rumpffarbe aus der
 * Garage zeigt ein Streifen an der Kette und die Rohrspitze weiter die Seite (Team) an.
 */
export function zeichnePanzer(c: CanvasRenderingContext2D, t: PanzerAnsicht): void {
  const f = t.blick;
  const seite = PANZER_FARBEN[t.seite];
  const boss = t.boss ? BOSS_STILE[t.boss] : undefined;
  const eigen = boss ? boss.farbe : wahl(RUMPF_FARBEN, t.aussehen?.farbe);
  const farbe = eigen ?? seite;
  const markierung = eigen ? seite : undefined;
  const form = boss ? boss.rumpf : wahl(RUMPF_FORMEN, t.aussehen?.rumpf);
  const groesse = boss?.groesse ?? 1;
  const cos = Math.cos(t.neigung);
  const sin = Math.sin(t.neigung);

  // Rohr zuerst, in Weltwinkel, vom Drehpunkt auf dem geneigten Turm
  const px = ROHR_X * f * MASSSTAB;
  const py = ROHR_Y * MASSSTAB;
  c.save();
  c.translate(t.x + px * cos - py * sin, t.y + px * sin + py * cos);
  c.rotate(-t.rohrWinkel);
  c.scale(groesse, groesse);
  zeichneRohr(c, boss ? boss.rohr : wahl(ROHR_FORMEN, t.aussehen?.rohr), farbe, markierung);
  c.restore();

  // Rumpf und Turm, geneigt
  c.save();
  c.translate(t.x, t.y);
  c.rotate(t.neigung);
  c.scale(MASSSTAB * groesse, MASSSTAB * groesse);
  c.lineJoin = 'miter';
  c.strokeStyle = KONTUR;
  c.fillStyle = farbe;
  c.lineWidth = 1.8;
  const spiegeln = (pts: P[]): P[] => pts.map(([x, y]) => [x * f, y]);
  pfad(c, spiegeln(form.turm));
  c.fill();
  if (boss) {
    // Platte oben auf dem Turm in der zweiten Farbe
    c.fillStyle = boss.akzent;
    pfad(c, spiegeln(form.turm.map(([x, y]) => [x * 0.7, y * 0.5 - 6] as P)));
    c.fill();
    c.fillStyle = farbe;
  }
  pfad(c, spiegeln(form.turm));
  c.stroke();
  pfad(c, spiegeln(form.rumpf));
  c.fill();
  if (markierung) {
    c.fillStyle = markierung;
    pfad(
      c,
      spiegeln([
        [-16, 0.5],
        [16, 0.5],
        [16, 3],
        [-16, 3],
      ]),
    );
    c.fill();
  }
  pfad(c, spiegeln(form.rumpf));
  c.stroke();
  if (t.frost) {
    // vereist: bläuliche Tönung über Turm und Rumpf
    c.fillStyle = 'rgba(170, 215, 255, 0.65)';
    pfad(c, spiegeln(form.turm));
    c.fill();
    pfad(c, spiegeln(form.rumpf));
    c.fill();
  }

  // dezente helle Linien: Kettenschürze und Rumpfkante
  c.strokeStyle = '#ffffff';
  c.globalAlpha = 0.35;
  c.lineWidth = 1.2;
  c.beginPath();
  for (const linie of form.linien) {
    linie.forEach(([x, y], i) => (i === 0 ? c.moveTo(x * f, y) : c.lineTo(x * f, y)));
  }
  c.stroke();
  c.restore();
}

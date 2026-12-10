/**
 * Bildschirm „Eigenes Match“ (Game Creator): Layout (reine Funktion) und Zeichnen.
 * Links die Einstellungen als Zeilen mit „‹ Wert ›“, rechts du und die Bots, unten SPIELEN / ZURÜCK.
 * Alles in Welteinheiten (1600 × 900). Das Layout kennt nur die Einstellungen, nicht den Canvas.
 */
import { CREATOR_TEXTE as T } from '../i18n/creator';
import { MAPS, mapCode } from '../sim/maps';
import { MAX_TANKS } from '../sim/setup';
import {
  LEBEN_BASIS,
  hatRundenlimit,
  istFfa,
  mapWahl,
  problem,
  type Einstellungen,
} from '../ui/einstellungen';
import { type Knopf, abdunkeln, abgeschraegt, leuchtText, sperrung, zeichneKnopf } from './menu';
import { NEON } from './neon';
import type { Feld } from './panel';
import { PANZER_FARBEN } from './tank';

const SCHRIFT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
const ZEILE_H = 44;
const ZEILE_SCHRITT = 50;
const OBEN = 180;
/** Höhe, die die Einstellungszeilen links höchstens brauchen (bis zum Hinweis über den Knöpfen). */
const UNTEN_LINKS = 570;
const LINKS = 80;
const RECHTS = 840;
const PFEIL_B = 48;

/** Eine Einstellungszeile links: Beschriftung und aktueller Wert (zwischen ‹ und ›). */
export interface WertZeile {
  /** Feldname, auch Teil der Knopf-ids („modus:-“, „modus:+“). */
  feld: string;
  label: string;
  wert: string;
  /** Ausgegraut (ohne Knöpfe), z. B. Startplätze im Alle-gegen-alle. */
  aus: boolean;
  y: number;
  /** Linke Kante der Beschriftung; die Zeilen der Karten-Objekte stehen rechts. */
  x: number;
  /** Fläche für den Wertetext zwischen den Pfeilen. */
  wertFeld: Feld;
  /** Höhe der Zeile; bei vielen Zeilen kleiner als ZEILE_H. */
  h: number;
}

export interface BotZeile {
  index: number;
  y: number;
  label: string;
  /** Teamname, null im Alle-gegen-alle (Wähler ist dann nicht da). */
  team: string | null;
  teamFarbe: string;
  teamFeld: Feld;
  stufe: string;
  stufeFeld: Feld;
}

export interface CreatorLayout {
  knoepfe: Knopf[];
  zeilen: WertZeile[];
  du: { y: number; team: string | null };
  bots: BotZeile[];
  /** Hinweistext, wenn sich das Match nicht starten lässt. */
  hinweis: string | null;
  /** Hinweis ohne Fehler (Training: keine XP und Münzen). */
  info: string | null;
  spielenAktiv: boolean;
}

function pfeile(
  feld: string,
  x: number,
  y: number,
  wertB: number,
  b = PFEIL_B,
  h = ZEILE_H,
): Knopf[] {
  const f = (id: string, px: number, text: string): Knopf => ({
    id,
    feld: { x: px, y, b, h },
    text,
  });
  return [f(`${feld}:-`, x, '‹'), f(`${feld}:+`, x + b + wertB + 8, '›')];
}

/** Felder ohne ‹ ›: Der Map-Code wird getippt oder nur angezeigt. */
const OHNE_PFEILE = ['mapcode'];

/** Anzeigename der Map-Auswahl für die Zeile MAP. */
function mapText(e: Einstellungen): string {
  if (e.mapArt === 'karte') return T.mapNamen[MAPS[e.mapIndex]!.id]!;
  return T.mapArten[e.mapArt];
}

/** Text der Zeile MAP-CODE: eingegebener Code, Code der gewählten Map oder der zuletzt gespielten. */
function codeText(e: Einstellungen): string {
  if (e.mapArt === 'code') return e.mapCode ? `${e.mapCode}▌` : T.codeEingeben;
  if (e.mapArt === 'karte' || e.mapArt === 'seed') return mapCode(mapWahl(e, 1));
  return e.letzterCode ? `${T.zuletzt} ${e.letzterCode}` : '—';
}

function wertTexte(e: Einstellungen): [string, string, string, boolean?][] {
  const ffa = istFfa(e);
  const jug = e.spielart === 'juggernaut';
  // Training: gegen Dummys, Aufteilung, Zugsystem, Limit, Leben und Waffen stehen fest
  const tr = e.spielart === 'training';
  const seedAn = e.mapArt === 'karte' || e.mapArt === 'seed';
  const modus = tr ? T.gegenDummys : jug ? T.einerGegenAlle : T.modus[e.modus];
  return [
    ['spielart', T.felder.spielart, T.spielart[e.spielart]],
    ['modus', T.felder.modus, modus, jug || tr],
    ['zugsystem', T.felder.zugsystem, T.zugsystem[jug || tr ? 'einzeln' : e.zugsystem], jug || tr],
    ['zugzeit', T.felder.zugzeit, `${e.zugzeit} ${T.sekunden}`],
    ['rundenlimit', T.felder.rundenlimit, hatRundenlimit(e) ? String(e.runden) : T.aus, tr],
    ['leben', T.felder.leben, tr ? T.unendlich : `×${e.leben} · ${LEBEN_BASIS * e.leben}`, tr],
    ['startplaetze', T.felder.startplaetze, ffa ? '—' : T.anordnung[e.anordnung], ffa],
    ['map', T.felder.map, mapText(e)],
    ['seed', T.felder.seed, seedAn ? String(e.seed) : '—', !seedAn],
    ['mapcode', T.felder.mapcode, codeText(e)],
    ['wind', T.felder.wind, e.wind ? String(e.windMax) : T.aus],
    ['waffen', T.felder.waffen, T.waffenPools[tr ? 'alle' : e.waffen], tr],
    ['items', T.felder.items, e.items ? T.itemsWerte.an : T.itemsWerte.aus],
  ];
}

/** Zeilen der Karten-Objekte (2.9, 2.10, 2.13), im rechten Teil unter den Teilnehmern. */
function objektTexte(e: Einstellungen): [string, string, string, boolean?][] {
  const an = (b: boolean): string => (b ? T.an : T.aus);
  return [
    ['bumper', T.felder.bumper, an(e.bumper)],
    ['felder', T.felder.felder, an(e.felder)],
    ['portale', T.felder.portale, an(e.portale)],
  ];
}

/** Obere Kante der ersten Objekt-Zeile; darüber ist Platz für bis zu 7 Bots. */
const OBJEKT_OBEN = 600;
const OBJEKT_SCHRITT = 46;

export function creatorLayout(e: Einstellungen): CreatorLayout {
  const knoepfe: Knopf[] = [];
  const wertB = 260;
  const texte = wertTexte(e);
  // bei vielen Einstellungen rücken die Zeilen links enger zusammen, damit sie über den Knöpfen unten enden
  const schritt = Math.min(ZEILE_SCHRITT, Math.floor(UNTEN_LINKS / texte.length));
  const hoeheLinks = Math.min(ZEILE_H, schritt - 6);
  const alle = [
    ...texte.map((z, i) => ({ z, i, links: true })),
    ...objektTexte(e).map((z, i) => ({ z, i, links: false })),
  ];
  const zeilen: WertZeile[] = alle.map(({ z: [feld, label, wert, aus], i, links }) => {
    const y = links ? OBEN + i * schritt : OBJEKT_OBEN + i * OBJEKT_SCHRITT;
    const hoehe = links ? hoeheLinks : ZEILE_H;
    const lx = links ? LINKS : RECHTS;
    const x = lx + (links ? 220 : 170);
    if (!aus && !OHNE_PFEILE.includes(feld)) {
      knoepfe.push(...pfeile(feld, x, y, wertB, PFEIL_B, hoehe));
    }
    if (feld === 'seed' && !aus) {
      const f: Feld = { x: x + 2 * PFEIL_B + wertB + 24, y, b: 100, h: hoehe };
      knoepfe.push({ id: 'map:wuerfeln', feld: f, text: T.wuerfeln });
    }
    return {
      feld,
      label,
      wert,
      aus: !!aus,
      y,
      x: lx,
      wertFeld: { x: x + PFEIL_B + 4, y, b: wertB, h: hoehe },
      h: hoehe,
    };
  });

  const ffa = istFfa(e);
  const tr = e.spielart === 'training';
  const bots: BotZeile[] = e.bots.map((b, i) => {
    const y = OBEN + (i + 1) * ZEILE_SCHRITT;
    const tx = RECHTS + 110;
    const sx = tx + 2 * 40 + 100 + 24;
    if (!ffa) knoepfe.push(...pfeile(`bot:${i}:team`, tx, y, 100, 40));
    if (!tr) knoepfe.push(...pfeile(`bot:${i}:stufe`, sx, y, 130, 40));
    if (e.bots.length > 1) {
      const f: Feld = { x: sx + 2 * 40 + 130 + 24, y, b: 56, h: ZEILE_H };
      knoepfe.push({ id: `bot:${i}:weg`, feld: f, text: T.entfernen });
    }
    return {
      index: i,
      y,
      label: `${tr ? T.dummy : T.bot} ${i + 1}`,
      team: ffa ? null : T.teamNamen[b.team]!,
      teamFarbe: !ffa && b.team === 0 ? PANZER_FARBEN.team : PANZER_FARBEN.enemy,
      teamFeld: { x: tx + 44, y, b: 100, h: ZEILE_H },
      stufe: tr ? '—' : T.stufen[b.stufe],
      stufeFeld: { x: sx + 44, y, b: 130, h: ZEILE_H },
    };
  });
  if (e.bots.length < MAX_TANKS - 1) {
    const y = OBEN + (e.bots.length + 1) * ZEILE_SCHRITT;
    knoepfe.push({ id: 'bot+', feld: { x: RECHTS, y, b: 200, h: ZEILE_H }, text: T.botPlus });
  }

  const grund = problem(e);
  knoepfe.push(
    {
      id: 'zurueck',
      feld: { x: 480, y: 780, b: 240, h: 70 },
      text: T.zurueck,
      taste: T.tasteEsc,
    },
    {
      id: 'spielen',
      feld: { x: 760, y: 780, b: 360, h: 70 },
      text: T.spielen,
      taste: T.tasteEnter,
    },
  );
  return {
    knoepfe,
    zeilen,
    du: { y: OBEN, team: ffa ? null : T.teamNamen[0] },
    bots,
    hinweis: grund ? T.hinweise[grund] : null,
    info: tr ? T.trainingInfo : null,
    spielenAktiv: grund === null,
  };
}

// ---------- Zeichnen ----------

function text(
  c: CanvasRenderingContext2D,
  t: string,
  x: number,
  y: number,
  groesse: number,
  farbe: string,
  ausrichtung: CanvasTextAlign = 'left',
  alpha = 1,
): void {
  c.save();
  c.font = `800 ${groesse}px ${SCHRIFT}`;
  sperrung(c, Math.round(groesse / 8));
  c.textAlign = ausrichtung;
  c.textBaseline = 'middle';
  c.fillStyle = farbe;
  c.globalAlpha = alpha;
  c.fillText(t, x, y);
  c.restore();
}

function mitte(f: Feld): number {
  return f.x + f.b / 2;
}

/** Ausgegrauter Knopf (SPIELEN ohne gültiges Match). */
function zeichneGedimmt(c: CanvasRenderingContext2D, k: Knopf): void {
  c.save();
  c.fillStyle = 'rgba(2, 3, 10, 0.7)';
  abgeschraegt(c, k.feld, 10);
  c.fill();
  c.strokeStyle = '#6a7085';
  c.lineWidth = 1.2;
  c.stroke();
  c.restore();
  text(c, k.text, mitte(k.feld), k.feld.y + k.feld.h / 2 + 1, 28, '#6a7085', 'center');
}

function zeichneRahmen(c: CanvasRenderingContext2D, f: Feld, alpha: number): void {
  c.save();
  c.strokeStyle = NEON.cyan;
  c.globalAlpha = alpha;
  c.lineWidth = 1;
  c.strokeRect(f.x, f.y, f.b, f.h);
  c.restore();
}

export function zeichneCreator(
  c: CanvasRenderingContext2D,
  l: CreatorLayout,
  hover: string | null,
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
  text(c, T.kopfEinstellungen, LINKS, 150, 13, NEON.cyan, 'left', 0.85);
  text(c, T.kopfTeilnehmer, RECHTS, 150, 13, NEON.cyan, 'left', 0.85);
  text(c, T.kopfObjekte, RECHTS, 584, 13, NEON.violett, 'left', 0.85);

  for (const z of l.zeilen) {
    const my = z.y + z.h / 2;
    text(c, z.label, z.x, my, 16, '#dfe6f5', 'left', z.aus ? 0.35 : 0.9);
    zeichneRahmen(c, z.wertFeld, z.aus ? 0.12 : 0.3);
    text(
      c,
      z.wert,
      mitte(z.wertFeld),
      my,
      z.wert.length > 24 ? 12 : z.wert.length > 17 ? 14 : 18,
      z.aus ? '#6a7085' : '#ffffff',
      'center',
    );
  }

  // du
  const duY = l.du.y + ZEILE_H / 2;
  c.save();
  c.fillStyle = PANZER_FARBEN.self;
  c.fillRect(RECHTS, l.du.y + 8, 30, ZEILE_H - 16);
  c.restore();
  text(c, T.du, RECHTS + 44, duY, 16, PANZER_FARBEN.self);
  if (l.du.team) text(c, l.du.team, RECHTS + 154, duY, 16, PANZER_FARBEN.team, 'center');

  for (const b of l.bots) {
    const my = b.y + ZEILE_H / 2;
    c.save();
    c.fillStyle = b.teamFarbe;
    c.fillRect(RECHTS, b.y + 8, 30, ZEILE_H - 16);
    c.restore();
    text(c, b.label, RECHTS + 44, my, 16, '#dfe6f5', 'left', 0.9);
    if (b.team) text(c, b.team, mitte(b.teamFeld), my, 14, b.teamFarbe, 'center');
    text(c, b.stufe, mitte(b.stufeFeld), my, 14, '#ffffff', 'center');
  }

  if (l.hinweis) text(c, l.hinweis, 800, 752, 18, NEON.pink, 'center');
  else if (l.info) text(c, l.info, 800, 752, 18, NEON.cyan, 'center');

  for (const k of l.knoepfe) {
    if (k.id === 'spielen' && !l.spielenAktiv) {
      zeichneGedimmt(c, k);
      continue;
    }
    const gross = k.id === 'spielen' || k.id === 'zurueck';
    zeichneKnopf(c, k, {
      hover: hover === k.id,
      voll: k.id === 'spielen',
      groesse: gross ? 28 : k.text.length > 1 ? 15 : 24,
    });
  }
}

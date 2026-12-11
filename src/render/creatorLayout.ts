/**
 * Bildschirm „Eigenes Match“ (Game Creator), Layout als reine Funktion.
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
import type { Knopf } from './menu';
import type { Feld } from './panelLayout';
import { PANZER_FARBEN } from './tank';

export const SCHRIFT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const ZEILE_H = 44;
const ZEILE_SCHRITT = 50;
const OBEN = 180;
/** Höhe, die die Einstellungszeilen links höchstens brauchen (bis zum Hinweis über den Knöpfen). */
const UNTEN_LINKS = 570;
export const LINKS = 80;
export const RECHTS = 840;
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
    ['kisten', T.felder.kisten, e.kisten ? T.an : T.aus],
    ['techtree', T.felder.techtree, e.techtree && !tr ? T.an : T.aus, tr],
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

/**
 * Die Einstellungszeilen (links) und die Karten-Objekte (rechts unten) mit ihren ‹ › Knöpfen.
 * Mit lesen (Gast in der Lobby) gibt es nur die Zeilen, keine Knöpfe. Auch die Lobby nutzt das.
 */
export function einstellungsZeilen(
  e: Einstellungen,
  lesen = false,
): { zeilen: WertZeile[]; knoepfe: Knopf[] } {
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
    if (!lesen && !aus && !OHNE_PFEILE.includes(feld)) {
      knoepfe.push(...pfeile(feld, x, y, wertB, PFEIL_B, hoehe));
    }
    if (!lesen && feld === 'seed' && !aus) {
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

  return { zeilen, knoepfe };
}

export function creatorLayout(e: Einstellungen): CreatorLayout {
  const { zeilen, knoepfe } = einstellungsZeilen(e);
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

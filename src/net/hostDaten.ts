/**
 * Prüfung der Daten, die ein Gast vom Host bekommt (Lobby, Startdaten, Spielstand). Was ein richtiger
 * Host schickt, kommt unverändert heraus, sonst rechneten Host und Gast verschiedene Matches.
 */
import { BOT_LEVELS } from '../bot/bot';
import { TEXTE } from '../i18n/de';
import { bereinigeAussehen, istStandardAussehen } from '../render/aussehen';
import { SEED_MAX } from '../sim/maps';
import type { MatchSave } from '../sim/save';
import { pruefeTechtree } from '../sim/techtree';
import type { Match } from '../sim/turn';
import { TICKS_PER_SECOND } from '../sim/world';
import { pruefePool } from '../sim/vorrat';
import { MAX_TEAMS, type Einstellungen } from '../ui/einstellungen';
import { MAX_PLAETZE, lobbyProblem, onlineEinstellungen } from './lobbyGemeinsam';
import { bereinigeName } from './name';
import type { AbbruchGrund, LobbyZustand, Platz, StartDaten } from './protokoll';

const GRUENDE: readonly AbbruchGrund[] = [
  'version',
  'voll',
  'laeuft',
  'pruefsumme',
  'eingabe',
  'getrennt',
  'host-weg',
];
const PEER_MAX = 100;
/** So viele Werte darf ein Spielstand höchstens enthalten, und so tief darf er geschachtelt sein. */
const STAND_WERTE = 2_000_000;
const STAND_TIEFE = 12;

type Roh = Partial<Record<string, unknown>>;

function istObjekt(x: unknown): x is Roh {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

function ganz(x: unknown, von: number, bis: number): x is number {
  return typeof x === 'number' && Number.isInteger(x) && x >= von && x <= bis;
}

/** Bekannter Abbruchgrund; alles andere zählt als unmögliche Eingabe. */
export function pruefeGrund(g: unknown): AbbruchGrund {
  return GRUENDE.find((x) => x === g) ?? 'eingabe';
}

function pruefePlatz(roh: unknown, i: number): Platz | null {
  if (!istObjekt(roh) || roh.tankId !== i || !ganz(roh.team, 0, MAX_TEAMS - 1)) return null;
  if (roh.art === 'bot') {
    const stufe = BOT_LEVELS.find((s) => s === roh.stufe) ?? 'mittel';
    return { tankId: i, team: roh.team, art: 'bot', name: TEXTE.bot(i), stufe };
  }
  const { peer, name } = roh;
  if (roh.art !== 'mensch' || typeof name !== 'string') return null;
  if (typeof peer !== 'string' || !peer || peer.length > PEER_MAX) return null;
  const p: Platz = { tankId: i, team: roh.team, art: 'mensch', peer, name: bereinigeName(name) };
  const aussehen = bereinigeAussehen(roh.aussehen);
  if (!istStandardAussehen(aussehen)) p.aussehen = aussehen;
  const techtree = pruefeTechtree(roh.techtree);
  if (techtree) p.techtree = techtree;
  const pool = pruefePool(roh.pool);
  if (pool) p.pool = pool;
  return p;
}

function pruefePlaetze(roh: unknown): Platz[] | null {
  if (!Array.isArray(roh) || roh.length < 1 || roh.length > MAX_PLAETZE) return null;
  const plaetze: Platz[] = [];
  const peers = new Set<string>();
  for (const [i, r] of roh.entries()) {
    const p = pruefePlatz(r, i);
    if (!p || (p.peer !== undefined && peers.has(p.peer))) return null;
    if (p.peer !== undefined) peers.add(p.peer);
    plaetze.push(p);
  }
  return plaetze;
}

function pruefeEinstellungen(roh: unknown): Einstellungen | null {
  return istObjekt(roh) ? onlineEinstellungen(roh as unknown as Einstellungen) : null;
}

/** Lobby-Zustand vom Host; null = unbrauchbar. */
export function pruefeLobby(roh: unknown): LobbyZustand | null {
  if (!istObjekt(roh) || typeof roh.code !== 'string' || !Array.isArray(roh.bereit)) return null;
  const einstellungen = pruefeEinstellungen(roh.einstellungen);
  const plaetze = pruefePlaetze(roh.plaetze);
  if (!einstellungen || !plaetze) return null;
  const da = new Set(plaetze.map((p) => p.peer));
  const bereit = [...new Set(roh.bereit as unknown[])].filter(
    (b): b is string => typeof b === 'string' && da.has(b),
  );
  const code = roh.code.replace(/[^A-Za-z0-9]/g, '').slice(0, 12);
  return { code, einstellungen, plaetze, bereit };
}

/** Startdaten vom Host; null = daraus lässt sich kein Match für ich bauen. */
export function pruefeStart(roh: unknown, ich: string): StartDaten | null {
  if (!istObjekt(roh) || !ganz(roh.wurf, 1, SEED_MAX)) return null;
  const einstellungen = pruefeEinstellungen(roh.einstellungen);
  const plaetze = pruefePlaetze(roh.plaetze);
  if (!einstellungen || !plaetze?.some((p) => p.peer === ich)) return null;
  if (lobbyProblem({ code: '', einstellungen, plaetze, bereit: [] })) return null;
  return { einstellungen, wurf: roh.wurf, plaetze };
}

/** Nur endliche Zahlen, begrenzte Größe und Tiefe? */
function massvoll(wurzel: unknown): boolean {
  let werte = 0;
  const geh = (x: unknown, tiefe: number): boolean => {
    if (++werte > STAND_WERTE || tiefe > STAND_TIEFE) return false;
    if (typeof x === 'number') return Number.isFinite(x);
    if (typeof x !== 'object' || x === null) return true;
    return Object.values(x).every((v) => geh(v, tiefe + 1));
  };
  return geh(wurzel, 0);
}

/** Passt der Spielstand vom Host zum laufenden Match (gleiche Regeln, Panzer und Map-Größe)? */
export function standPasst(roh: unknown, m: Match): roh is MatchSave {
  if (!massvoll(roh) || !istObjekt(roh) || !istObjekt(roh.match) || !istObjekt(roh.world))
    return false;
  const r = roh.match;
  const { terrain, tanks } = roh.world;
  const t = m.world.terrain;
  return (
    r.turnSeconds === m.turnTicks / TICKS_PER_SECOND &&
    r.windMax === m.windMax &&
    r.turnMode === m.turnMode &&
    r.roundLimit === m.roundLimit &&
    r.modus === m.modus &&
    r.waffen === m.waffen &&
    istObjekt(terrain) &&
    terrain.width === t.width &&
    terrain.height === t.height &&
    Array.isArray(terrain.mask) &&
    terrain.mask.every((x, i) => ganz(x, i % 2, i % 2 ? t.width * t.height : 255)) &&
    Array.isArray(tanks) &&
    tanks.length === m.world.tanks.length &&
    tanks.every((x, i) => istObjekt(x) && x.id === m.world.tanks[i]!.id)
  );
}

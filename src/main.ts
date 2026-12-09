import { TEXTE } from './i18n/de';
import { Statistik } from './app/statistik';
import { BOT_LEVELS, BotPlayer, type BotLevel } from './bot/bot';
import { FP_ONE } from './sim/fixed';
import { SUB_ONE, wallTop } from './sim/projectile';
import { FUEL_MAX, type Tank } from './sim/tank';
import { WORLD_H, WORLD_W } from './sim/terrain';
import { Match } from './sim/turn';
import { WEAPONS } from './sim/weapons';
import { EXPLOSION_TICKS, WALL_FLASH_TICKS, type Input } from './sim/world';
import {
  imZielkreis,
  normWinkel,
  zeichneZielanzeige,
  zielAusPunkt,
  type Zielwerte,
} from './render/aim';
import { Hintergrund } from './render/background';
import { zeichneAnzeige, zeichneBotStufe, zeichneTreibstoff, zeichneZug } from './render/hud';
import {
  PAUSE_KNOPF,
  ergebnisKnoepfe,
  ergebnisLayout,
  homeKnoepfe,
  homeLayout,
  knopfTreffer,
  pauseKnoepfe,
  pauseLayout,
  zeichneErgebnis,
  zeichneHome,
  zeichnePause,
  zeichnePauseKnopf,
  type Knopf,
} from './render/menu';
import { NEON } from './render/neon';
import {
  zeichneExplosion,
  zeichneGeschoss,
  zeichneLeben,
  zeichneSpur,
  zeichneWandblitz,
} from './render/shot';
import { Stage } from './render/stage';
import { PANZER_FARBEN, zeichnePanzer, type PanzerAnsicht } from './render/tank';
import { TerrainLayer } from './render/terrainLayer';
import { panelLayout, panelTreffer, zeichnePanel } from './render/panel';

// Schritt 1.11: Home → Match (mit Pause) → Ergebnis. Du bist Blau, Rot ist der Bot.
const canvas = document.querySelector<HTMLCanvasElement>('#spiel');
if (!canvas) throw new Error('Canvas #spiel fehlt');

const stage = new Stage(canvas, WORLD_W, WORLD_H);
const hintergrund = new Hintergrund(WORLD_W, WORLD_H);
const gelaendeBild = new TerrainLayer(WORLD_W, WORLD_H);

type Bildschirm = 'home' | 'match' | 'pause' | 'ergebnis';
let bildschirm: Bildschirm = 'home';

// ---------- Bot-Stufe, im Browser gemerkt ----------

const STUFE_SCHLUESSEL = 'panzerschlacht.botStufe';
function gemerkteStufe(): BotLevel {
  try {
    const s = localStorage.getItem(STUFE_SCHLUESSEL);
    if (s && (BOT_LEVELS as readonly string[]).includes(s)) return s as BotLevel;
  } catch {
    // ohne Speicher (z. B. privater Modus) eben mit Standard
  }
  return 'mittel';
}
let stufe: BotLevel = gemerkteStufe();
function stufeSetzen(s: BotLevel): void {
  stufe = s;
  try {
    localStorage.setItem(STUFE_SCHLUESSEL, s);
  } catch {
    // nicht schlimm
  }
}

// ---------- Match ----------

const STARTSPALTEN = [Math.round(WORLD_W * 0.08), Math.round(WORLD_W * 0.92)];
function neuesMatch(seed: number): Match {
  // Übungsmatch gegen den Bot: ohne Wind (Wunsch des Nutzers); Wind gibt es später per Game Creator
  const m = Match.create(
    seed,
    [
      { team: 0, col: STARTSPALTEN[0]! },
      { team: 1, col: STARTSPALTEN[1]! },
    ],
    { windMax: 0 },
  );
  // Rohre zeigen von Anfang an so, wie der Zielkreis voreingestellt ist
  for (const t of m.world.tanks) t.angle = Math.round(startZiel(t.id).winkel * 10);
  return m;
}
function startZiel(id: number): Zielwerte {
  return id === 0 ? { winkel: 52, kraft: 70 } : { winkel: 128, kraft: 70 };
}
function zufallsSeed(): number {
  return Math.floor(Math.random() * 0x7fffffff);
}

/** Auf dem Home-Bildschirm liegt schon die Map des nächsten Matches im Hintergrund. */
let match = neuesMatch(zufallsSeed());
let statistik = new Statistik(match);
let aufgegeben = false;

/** Rot spielt der Bot. */
const BOT_ID = 1;
let bot = new BotPlayer(BOT_ID, stufe);

/** Zielwerte je Panzer: jeder behält seine Einstellung bis zum nächsten eigenen Zug. */
const ziele = new Map<number, Zielwerte>();
function zielVon(id: number): Zielwerte {
  let z = ziele.get(id);
  if (!z) {
    z = startZiel(id);
    ziele.set(id, z);
  }
  return z;
}
const blicke = new Map<number, 1 | -1>();
/** Gewählte Waffe je Panzer. */
const waffen = new Map<number, number>();
/** Zielstellung beim letzten eigenen Schuss, für den grauen Kegel. */
const letzteZiele = new Map<number, Zielwerte>();

const gedrueckt = new Set<string>();
/** Schuss für den nächsten Tick vorgemerkt. */
let feuern = false;
let zielenAktiv = false;

function matchVorbereiten(m: Match): void {
  match = m;
  statistik = new Statistik(m);
  aufgegeben = false;
  bot = new BotPlayer(BOT_ID, stufe);
  ziele.clear();
  blicke.clear();
  waffen.clear();
  letzteZiele.clear();
  gedrueckt.clear();
  feuern = false;
  zielenAktiv = false;
}

/** Vom Home-Bildschirm: die Map im Hintergrund wird gespielt. */
function starten(): void {
  matchVorbereiten(match);
  bildschirm = 'match';
}
function nochmal(): void {
  matchVorbereiten(neuesMatch(zufallsSeed()));
  bildschirm = 'match';
}
function zumMenue(): void {
  matchVorbereiten(neuesMatch(zufallsSeed()));
  bildschirm = 'home';
}
function pausieren(): void {
  if (bildschirm !== 'match') return;
  gedrueckt.clear();
  feuern = false;
  zielenAktiv = false;
  bildschirm = 'pause';
}
function aufgeben(): void {
  aufgegeben = true;
  bildschirm = 'ergebnis';
}

// ---------- Darstellung der Panzer ----------

/** Seite für die Farbe: Team 0 ist blau, Team 1 rot. */
function seiteVon(t: Tank): PanzerAnsicht['seite'] {
  return t.team === 0 ? 'self' : 'enemy';
}

/** Darstellung eines Panzers aus dem Simulationszustand. */
function ansicht(t: Tank): PanzerAnsicht {
  const winkel = t.angle / 10;
  // Turm schaut zur Seite, in die das Rohr zeigt; genau senkrecht bleibt er, wie er war
  let blick = blicke.get(t.id) ?? (t.team === 0 ? 1 : -1);
  if (winkel > 90 && winkel < 270) blick = -1;
  else if (winkel < 90 || winkel > 270) blick = 1;
  blicke.set(t.id, blick);
  return {
    x: t.x / FP_ONE,
    y: t.y / FP_ONE,
    // Simulation: positiv = steigt nach rechts; Anzeige: positiv = im Uhrzeigersinn
    neigung: (-t.tilt / 10) * (Math.PI / 180),
    rohrWinkel: (winkel * Math.PI) / 180,
    seite: seiteVon(t),
    blick,
  };
}

/** Ist der Mensch am Zug und darf zielen? */
function ichDran(): boolean {
  return bildschirm === 'match' && match.phase === 'plan' && match.current !== BOT_ID;
}

function eingaben(): Input[] {
  // der Bot bekommt jeden Tick den Zustand, auch wenn er nicht dran ist (dann setzt er sich zurück)
  const botEingabe = bot.input(match);
  if (botEingabe) {
    // seine Zielwerte anzeigen wie die eines Spielers
    const z = zielVon(BOT_ID);
    z.winkel = botEingabe.angle / 10;
    z.kraft = botEingabe.power;
    if (botEingabe.weaponId !== undefined) waffen.set(BOT_ID, botEingabe.weaponId);
    if (botEingabe.confirm) letzteZiele.set(BOT_ID, { ...z });
    return [botEingabe];
  }
  if (!ichDran()) return [];
  const move = (gedrueckt.has('d') ? 1 : 0) - (gedrueckt.has('a') ? 1 : 0);
  const confirm = feuern;
  feuern = false;
  const z = zielVon(match.current);
  if (confirm) letzteZiele.set(match.current, { ...z });
  return [
    {
      tankId: match.current,
      move,
      angle: Math.round(z.winkel * 10),
      power: z.kraft,
      weaponId: waffen.get(match.current) ?? 0,
      confirm,
    },
  ];
}

// ---------- Layouts ----------

const WAFFEN_NAMEN = WEAPONS.map((w) => w.name);
const PANEL = panelLayout(WORLD_W, TEXTE.items.length, WEAPONS.length);
const HOME = homeLayout(
  BOT_LEVELS,
  BOT_LEVELS.map((l) => TEXTE.botStufen[l]),
);
const PAUSE = pauseLayout();
const ERGEBNIS = ergebnisLayout();

/** Knöpfe des aktuellen Bildschirms. */
function knoepfe(): Knopf[] {
  switch (bildschirm) {
    case 'home':
      return homeKnoepfe(HOME);
    case 'pause':
      return pauseKnoepfe(PAUSE);
    case 'ergebnis':
      return ergebnisKnoepfe(ERGEBNIS);
    case 'match':
      return [PAUSE_KNOPF];
  }
}
/** Knopf unter der Maus (für das Hervorheben). */
let hover: string | null = null;

// ---------- Takt und Zeichnen ----------

// Fester Takt mit 60 Ticks pro Sekunde, unabhängig von der Bildrate.
const TICK_MS = 1000 / 60;
let letzteZeit = performance.now();
let rest = 0;

/** Läuft die Simulation gerade? Im Ergebnis nur noch, um Explosionen ausklingen zu lassen. */
function laeuft(): boolean {
  return bildschirm === 'match' || (bildschirm === 'ergebnis' && match.phase === 'over');
}

function takt(jetzt: number): void {
  rest += Math.min(250, jetzt - letzteZeit);
  letzteZeit = jetzt;
  if (!laeuft()) {
    rest = 0;
    return;
  }
  while (rest >= TICK_MS) {
    match.step(bildschirm === 'match' ? eingaben() : []);
    statistik.beobachte(match);
    rest -= TICK_MS;
    if (bildschirm === 'match' && match.phase === 'over') bildschirm = 'ergebnis';
  }
}

function zeichneSzene(c: CanvasRenderingContext2D, dran: Tank, dranAnsicht: PanzerAnsicht): void {
  const welt = match.world;
  hintergrund.draw(c, stage.pxScale);
  gelaendeBild.draw(c, welt.terrain, stage.pxScale);

  // Spur des letzten eigenen Schusses vom Panzer am Zug (bleibt, bis er erneut schießt)
  if (bildschirm !== 'home') {
    for (const spur of welt.trails.get(dran.id) ?? []) {
      const p = welt.projectiles.find((q) => q.trail === spur);
      zeichneSpur(c, spur, p && p.wait === 0 ? { x: p.x / SUB_ONE, y: p.y / SUB_ONE } : undefined);
    }
  }
  for (const t of welt.tanks) {
    if (t.exploded) continue;
    const a = t.id === dran.id ? dranAnsicht : ansicht(t);
    c.save();
    if (t.hp <= 0) c.globalAlpha = 0.3;
    zeichnePanzer(c, a);
    c.restore();
    if (t.hp > 0) zeichneLeben(c, a.x, a.y - 34, t.hp / t.maxHp, PANZER_FARBEN[a.seite]);
  }
  for (const p of welt.projectiles) {
    if (p.wait === 0) zeichneGeschoss(c, p.x / SUB_ONE, p.y / SUB_ONE);
  }
  for (const f of welt.wallFlashes) {
    zeichneWandblitz(
      c,
      f.side < 0 ? 3 : WORLD_W - 3,
      f.y,
      wallTop(welt.terrain, f.side),
      (welt.tick - f.tick) / WALL_FLASH_TICKS,
    );
  }
  for (const e of welt.explosions) {
    zeichneExplosion(c, e.x, e.y, e.r, (welt.tick - e.tick) / EXPLOSION_TICKS);
  }
}

function zeichneMatchAnzeigen(
  c: CanvasRenderingContext2D,
  dran: Tank,
  dranAnsicht: PanzerAnsicht,
): void {
  if (match.phase === 'plan') {
    zeichneZielanzeige(c, dranAnsicht, zielVon(dran.id), letzteZiele.get(dran.id));
  }
  zeichnePanel(c, PANEL, {
    leben: dran.hp,
    maxLeben: dran.maxHp,
    ruestung: dran.armor,
    maxRuestung: dran.maxArmor,
    farbe: PANZER_FARBEN[seiteVon(dran)],
    // Items kommen in Etappe 2, bis dahin hat niemand welche
    itemNamen: TEXTE.items,
    itemAnzahl: TEXTE.items.map(() => 0),
    waffenNamen: WAFFEN_NAMEN,
    waffe: waffen.get(dran.id) ?? 0,
    aktiv: ichDran(),
    texte: {
      leben: TEXTE.leben,
      ruestung: TEXTE.ruestung,
      feuer: TEXTE.feuer,
      feuerTaste: TEXTE.feuerTaste,
    },
  });
  zeichneAnzeige(c, match.round, match.world.wind);
  zeichneTreibstoff(c, dran.fuel / FUEL_MAX);
  zeichneZug(
    c,
    WORLD_W,
    TEXTE.istDran(TEXTE.teams[dran.team] ?? ''),
    PANZER_FARBEN[seiteVon(dran)],
    match.phase === 'plan' ? match.secondsLeft() : undefined,
  );
  zeichneBotStufe(c, PAUSE_KNOPF.feld.x - 16, TEXTE.botStufe(TEXTE.botStufen[stufe]));
  zeichnePauseKnopf(c, bildschirm === 'match' && hover === PAUSE_KNOPF.id);
}

function zeichneErgebnisBildschirm(c: CanvasRenderingContext2D): void {
  const sieger = aufgegeben ? 1 : match.winner;
  const ich = statistik.von(0);
  const er = statistik.von(BOT_ID);
  let titel: string = TEXTE.unentschieden;
  let farbe: string = NEON.gelb;
  if (aufgegeben) {
    titel = TEXTE.aufgegeben;
    farbe = NEON.pink;
  } else if (sieger === 0) {
    titel = TEXTE.sieg;
    farbe = NEON.cyan;
  } else if (sieger === 1) {
    titel = TEXTE.niederlage;
    farbe = NEON.pink;
  }
  const wer = sieger < 0 ? TEXTE.unentschieden : TEXTE.gewinnt(TEXTE.teams[sieger] ?? '');
  zeichneErgebnis(
    c,
    ERGEBNIS,
    {
      titel,
      farbe,
      zeile: `${wer} · ${TEXTE.ergebnisZeile(match.round, TEXTE.botStufen[stufe])}`,
      tabelle: [
        [TEXTE.zeilen.schuesse, ich.schuesse, er.schuesse],
        [TEXTE.zeilen.treffer, ich.treffer, er.treffer],
        [TEXTE.zeilen.ausgeteilt, ich.ausgeteilt, er.ausgeteilt],
        [TEXTE.zeilen.eingesteckt, ich.eingesteckt, er.eingesteckt],
      ],
      farbeDu: PANZER_FARBEN.team,
      farbeBot: PANZER_FARBEN.enemy,
    },
    hover,
  );
}

function zeichnen(jetzt: number): void {
  takt(jetzt);
  const dran = match.currentTank();
  const dranAnsicht = ansicht(dran);
  stage.beginne();
  const c = stage.ctx;
  zeichneSzene(c, dran, dranAnsicht);
  switch (bildschirm) {
    case 'home':
      zeichneHome(c, HOME, stufe, hover);
      break;
    case 'match':
      zeichneMatchAnzeigen(c, dran, dranAnsicht);
      break;
    case 'pause':
      zeichneMatchAnzeigen(c, dran, dranAnsicht);
      zeichnePause(c, PAUSE, hover);
      break;
    case 'ergebnis':
      zeichneErgebnisBildschirm(c);
      break;
  }
  stage.beende();
  requestAnimationFrame(zeichnen);
}

// ---------- Maus ----------

function knopfGeklickt(id: string): void {
  if (id === 'spielen') starten();
  else if (id.startsWith('stufe:')) stufeSetzen(id.slice(6) as BotLevel);
  else if (id === 'weiter') bildschirm = 'match';
  else if (id === 'aufgeben') aufgeben();
  else if (id === 'nochmal') nochmal();
  else if (id === 'menue') zumMenue();
  else if (id === 'pause') pausieren();
  hover = null;
}

function zielenMitMaus(e: MouseEvent): void {
  if (!ichDran()) return;
  const w = stage.zuWelt(e.clientX, e.clientY);
  Object.assign(zielVon(match.current), zielAusPunkt(ansicht(match.currentTank()), w.x, w.y));
}
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('mousedown', (e) => {
  if (e.button !== 0) return;
  const w = stage.zuWelt(e.clientX, e.clientY);
  const k = knopfTreffer(knoepfe(), w.x, w.y);
  if (k) {
    knopfGeklickt(k.id);
    return;
  }
  if (bildschirm !== 'match') return;
  const p = panelTreffer(PANEL, w.x, w.y);
  if (p) {
    if (!ichDran()) return;
    if (p.art === 'waffe') waffen.set(match.current, p.index);
    else if (p.art === 'feuer') feuern = true;
    return;
  }
  if (ichDran() && imZielkreis(ansicht(match.currentTank()), w.x, w.y)) {
    zielenAktiv = true;
    zielenMitMaus(e);
  }
});
window.addEventListener('mousemove', (e) => {
  if (zielenAktiv) zielenMitMaus(e);
  const w = stage.zuWelt(e.clientX, e.clientY);
  hover = knopfTreffer(knoepfe(), w.x, w.y)?.id ?? null;
  canvas.style.cursor = hover ? 'pointer' : '';
});
window.addEventListener('mouseup', () => {
  zielenAktiv = false;
});

// ---------- Tastatur ----------

/** Tasten im Match: A/D fahren, ←/→ Winkel (mit Umschalt fein), ↑/↓ Kraft, 1–5 Waffe, Leertaste schießen. */
const STEUERUNG = [
  'a',
  'd',
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  ' ',
  '1',
  '2',
  '3',
  '4',
  '5',
];

function tasteImMatch(e: KeyboardEvent, taste: string): boolean {
  if (taste === 'Escape') {
    pausieren();
    return true;
  }
  if (!STEUERUNG.includes(taste)) return false;
  if (!ichDran()) return true;
  const z = zielVon(match.current);
  const schritt = e.shiftKey ? 0.1 : 1;
  switch (taste) {
    case 'a':
    case 'd':
      gedrueckt.add(taste);
      break;
    case 'ArrowLeft':
      z.winkel = normWinkel(z.winkel + schritt);
      break;
    case 'ArrowRight':
      z.winkel = normWinkel(z.winkel - schritt);
      break;
    case 'ArrowUp':
      z.kraft = Math.min(100, z.kraft + 1);
      break;
    case 'ArrowDown':
      z.kraft = Math.max(0, z.kraft - 1);
      break;
    case ' ':
      if (!e.repeat) feuern = true;
      break;
    default:
      if (Number(taste) <= WEAPONS.length) waffen.set(match.current, Number(taste) - 1);
  }
  return true;
}

function stufeVerschieben(richtung: number): void {
  const i = BOT_LEVELS.indexOf(stufe) + richtung;
  stufeSetzen(BOT_LEVELS[Math.max(0, Math.min(BOT_LEVELS.length - 1, i))]!);
}

window.addEventListener('keydown', (e) => {
  const taste = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  let benutzt = false;
  switch (bildschirm) {
    case 'home':
      benutzt = true;
      if (taste === 'Enter' || taste === ' ') {
        if (!e.repeat) starten();
      } else if (taste === 'ArrowLeft') stufeVerschieben(-1);
      else if (taste === 'ArrowRight') stufeVerschieben(1);
      else benutzt = false;
      break;
    case 'match':
      benutzt = tasteImMatch(e, taste);
      break;
    case 'pause':
      benutzt = true;
      if (taste === 'Escape' || taste === 'Enter') bildschirm = 'match';
      else benutzt = false;
      break;
    case 'ergebnis':
      benutzt = true;
      if (taste === 'Enter') {
        if (!e.repeat) nochmal();
      } else if (taste === 'Escape') zumMenue();
      else benutzt = false;
      break;
  }
  if (benutzt) e.preventDefault();
});
window.addEventListener('keyup', (e) => {
  gedrueckt.delete(e.key.toLowerCase());
});
// Fenster verlassen: im Match automatisch pausieren
window.addEventListener('blur', () => {
  gedrueckt.clear();
  pausieren();
});

requestAnimationFrame(zeichnen);

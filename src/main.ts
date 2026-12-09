import { TEXTE } from './i18n/de';
import { BOT_LEVELS, BotPlayer } from './bot/bot';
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
import {
  zeichneAnzeige,
  zeichneBotStufe,
  zeichneErgebnis,
  zeichneTreibstoff,
  zeichneZug,
} from './render/hud';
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

// Demo für Schritt 1.9: Blau (du) gegen Rot (Bot). B wechselt die Bot-Stufe.
const canvas = document.querySelector<HTMLCanvasElement>('#spiel');
if (!canvas) throw new Error('Canvas #spiel fehlt');

const stage = new Stage(canvas, WORLD_W, WORLD_H);
const hintergrund = new Hintergrund(WORLD_W, WORLD_H);
const gelaendeBild = new TerrainLayer(WORLD_W, WORLD_H);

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
let match = neuesMatch(12345);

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

/** Darf gerade gezielt werden? Dann gehört die Eingabe dem Panzer am Zug. */
function amZielen(): boolean {
  return match.phase === 'plan';
}

// Tastatur: A/D fahren, ←/→ Winkel (mit Umschalt fein), ↑/↓ Kraft, Leertaste schießen,
// Enter neues Match nach dem Ende, R neue Map.
const gedrueckt = new Set<string>();
/** Schuss für den nächsten Tick vorgemerkt. */
let feuern = false;

/** Rot spielt der Bot. */
const BOT_ID = 1;
let bot = new BotPlayer(BOT_ID, 'mittel');

/** Ist der Mensch am Zug und darf zielen? */
function ichDran(): boolean {
  return amZielen() && match.current !== BOT_ID;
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

const WAFFEN_NAMEN = WEAPONS.map((w) => w.name);
const PANEL = panelLayout(WORLD_W, TEXTE.items.length, WEAPONS.length);

// Fester Takt mit 60 Ticks pro Sekunde, unabhängig von der Bildrate.
const TICK_MS = 1000 / 60;
let letzteZeit = performance.now();
let rest = 0;

function zeichnen(jetzt: number): void {
  rest += Math.min(250, jetzt - letzteZeit);
  letzteZeit = jetzt;
  while (rest >= TICK_MS) {
    match.step(eingaben());
    rest -= TICK_MS;
  }

  const welt = match.world;
  const dran = match.currentTank();
  const dranAnsicht = ansicht(dran);
  stage.beginne();
  const c = stage.ctx;
  hintergrund.draw(c, stage.pxScale);
  gelaendeBild.draw(c, welt.terrain, stage.pxScale);

  // Spur des letzten eigenen Schusses vom Panzer am Zug (bleibt, bis er erneut schießt)
  for (const spur of welt.trails.get(dran.id) ?? []) {
    const p = welt.projectiles.find((q) => q.trail === spur);
    zeichneSpur(c, spur, p && p.wait === 0 ? { x: p.x / SUB_ONE, y: p.y / SUB_ONE } : undefined);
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
  if (amZielen()) {
    zeichneZielanzeige(c, dranAnsicht, zielVon(dran.id), letzteZiele.get(dran.id));
  }
  if (match.phase !== 'over') {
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
  }

  zeichneAnzeige(c, match.round, welt.wind);
  zeichneBotStufe(c, WORLD_W, TEXTE.botStufe(TEXTE.botStufen[bot.level]));
  zeichneTreibstoff(c, dran.fuel / FUEL_MAX);
  if (match.phase === 'over') {
    const sieger = match.winner;
    zeichneErgebnis(
      c,
      WORLD_W,
      WORLD_H,
      sieger < 0 ? TEXTE.unentschieden : TEXTE.gewinnt(TEXTE.teams[sieger] ?? ''),
      sieger === 1 ? PANZER_FARBEN.enemy : PANZER_FARBEN.self,
      TEXTE.neuesMatch,
    );
  } else {
    zeichneZug(
      c,
      WORLD_W,
      TEXTE.istDran(TEXTE.teams[dran.team] ?? ''),
      PANZER_FARBEN[seiteVon(dran)],
      match.phase === 'plan' ? match.secondsLeft() : undefined,
    );
  }
  stage.beende();
  requestAnimationFrame(zeichnen);
}

// Maus: im Zielkreis ziehen = zielen.
let zielenAktiv = false;
function zielenMitMaus(e: MouseEvent): void {
  if (!ichDran()) return;
  const w = stage.zuWelt(e.clientX, e.clientY);
  Object.assign(zielVon(match.current), zielAusPunkt(ansicht(match.currentTank()), w.x, w.y));
}
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('mousedown', (e) => {
  const w = stage.zuWelt(e.clientX, e.clientY);
  const knopf = panelTreffer(PANEL, w.x, w.y);
  if (knopf) {
    if (e.button !== 0 || !ichDran()) return;
    if (knopf.art === 'waffe') waffen.set(match.current, knopf.index);
    else if (knopf.art === 'feuer') feuern = true;
    return;
  }
  if (e.button === 0 && ichDran() && imZielkreis(ansicht(match.currentTank()), w.x, w.y)) {
    zielenAktiv = true;
    zielenMitMaus(e);
  }
});
window.addEventListener('mousemove', (e) => {
  if (zielenAktiv) zielenMitMaus(e);
});
window.addEventListener('mouseup', () => {
  zielenAktiv = false;
});

function neuesSpiel(): void {
  bot = new BotPlayer(BOT_ID, bot.level);
  match = neuesMatch(Math.floor(Math.random() * 0x7fffffff));
  ziele.clear();
  blicke.clear();
  waffen.clear();
  letzteZiele.clear();
  feuern = false;
}

window.addEventListener('keydown', (e) => {
  const taste = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  const schritt = e.shiftKey ? 0.1 : 1;
  // Zielen, Fahren, Waffe und Schuss nur, wenn du dran bist
  const steuerung = [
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
  if (steuerung.includes(taste) && !ichDran()) {
    e.preventDefault();
    return;
  }
  const z = zielVon(match.current);
  switch (taste) {
    case 'b':
      bot.level = BOT_LEVELS[(BOT_LEVELS.indexOf(bot.level) + 1) % BOT_LEVELS.length]!;
      break;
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
    case '1':
    case '2':
    case '3':
    case '4':
    case '5':
      if (Number(taste) <= WEAPONS.length) waffen.set(match.current, Number(taste) - 1);
      break;
    case ' ':
      if (!e.repeat) feuern = true;
      break;
    case 'Enter':
      if (match.phase === 'over') neuesSpiel();
      break;
    case 'r':
      neuesSpiel();
      break;
    default:
      return;
  }
  e.preventDefault();
});
window.addEventListener('keyup', (e) => {
  gedrueckt.delete(e.key.toLowerCase());
});
window.addEventListener('blur', () => gedrueckt.clear());

requestAnimationFrame(zeichnen);

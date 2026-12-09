import { FP_ONE } from './sim/fixed';
import { SUB_ONE } from './sim/projectile';
import { FUEL_MAX, refuel, type Tank } from './sim/tank';
import { WORLD_H, WORLD_W } from './sim/terrain';
import { EXPLOSION_TICKS, World, type Input } from './sim/world';
import {
  imZielkreis,
  normWinkel,
  zeichneZielanzeige,
  zielAusPunkt,
  type Zielwerte,
} from './render/aim';
import { Hintergrund } from './render/background';
import { zeichneAnzeige, zeichneTreibstoff } from './render/hud';
import { zeichneExplosion, zeichneGeschoss, zeichneLeben, zeichneSpur } from './render/shot';
import { Stage } from './render/stage';
import { PANZER_FARBEN, zeichnePanzer, type PanzerAnsicht } from './render/tank';
import { TerrainLayer } from './render/terrainLayer';

// Demo für Schritt 1.6: fahren mit A/D, zielen, schießen mit Leertaste. Der Zugablauf kommt in 1.7.
const canvas = document.querySelector<HTMLCanvasElement>('#spiel');
if (!canvas) throw new Error('Canvas #spiel fehlt');

const stage = new Stage(canvas, WORLD_W, WORLD_H);
const hintergrund = new Hintergrund(WORLD_W, WORLD_H);
const gelaendeBild = new TerrainLayer(WORLD_W, WORLD_H);

const STARTSPALTEN = [Math.round(WORLD_W * 0.08), Math.round(WORLD_W * 0.92)];
function neueWelt(seed: number): World {
  return World.create(seed, [
    { team: 0, col: STARTSPALTEN[0]! },
    { team: 1, col: STARTSPALTEN[1]! },
  ]);
}
let welt = neueWelt(12345);

const ICH = 0;
const ziel: Zielwerte = { winkel: 52, kraft: 70 };
const zielRot: Zielwerte = { winkel: 128, kraft: 70 };
const blicke = new Map<number, 1 | -1>();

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
    seite: t.id === ICH ? 'self' : 'enemy',
    blick,
  };
}

// Tastatur: A/D fahren, ←/→ Winkel (mit Umschalt fein), ↑/↓ Kraft, Leertaste schießen,
// Enter tanken, R neue Map.
const gedrueckt = new Set<string>();
/** Schuss für den nächsten Tick vorgemerkt. */
let feuern = false;

function eingaben(): Input[] {
  const move = (gedrueckt.has('d') ? 1 : 0) - (gedrueckt.has('a') ? 1 : 0);
  const confirm = feuern;
  feuern = false;
  return [
    { tankId: ICH, move, angle: Math.round(ziel.winkel * 10), power: ziel.kraft, confirm },
    { tankId: 1, move: 0, angle: Math.round(zielRot.winkel * 10), power: zielRot.kraft },
  ];
}

// Fester Takt mit 60 Ticks pro Sekunde, unabhängig von der Bildrate.
const TICK_MS = 1000 / 60;
let letzteZeit = performance.now();
let rest = 0;

function zeichnen(jetzt: number): void {
  rest += Math.min(250, jetzt - letzteZeit);
  letzteZeit = jetzt;
  while (rest >= TICK_MS) {
    welt.step(eingaben());
    rest -= TICK_MS;
  }

  const ich = welt.tank(ICH)!;
  const ichAnsicht = ansicht(ich);
  stage.beginne();
  const c = stage.ctx;
  hintergrund.draw(c, stage.pxScale);
  gelaendeBild.draw(c, welt.terrain, stage.pxScale);
  const eigenesGeschoss = welt.projectiles.find((p) => p.owner === ICH);
  const spur = welt.trails.get(ICH);
  if (spur) {
    zeichneSpur(
      c,
      spur,
      eigenesGeschoss && { x: eigenesGeschoss.x / SUB_ONE, y: eigenesGeschoss.y / SUB_ONE },
    );
  }
  for (const t of welt.tanks) {
    const a = t.id === ICH ? ichAnsicht : ansicht(t);
    c.save();
    // zerstörte Panzer bleiben blass stehen, bis 1.7 sie explodieren lässt
    if (t.hp <= 0) c.globalAlpha = 0.3;
    zeichnePanzer(c, a);
    c.restore();
    if (t.hp > 0) zeichneLeben(c, a.x, a.y - 34, t.hp / t.maxHp, PANZER_FARBEN[a.seite]);
  }
  for (const p of welt.projectiles) zeichneGeschoss(c, p.x / SUB_ONE, p.y / SUB_ONE);
  for (const e of welt.explosions) {
    zeichneExplosion(c, e.x, e.y, e.r, (welt.tick - e.tick) / EXPLOSION_TICKS);
  }
  if (ich.hp > 0) zeichneZielanzeige(c, ichAnsicht, ziel);
  zeichneAnzeige(c, 1, welt.wind);
  zeichneTreibstoff(c, ich.fuel / FUEL_MAX);
  stage.beende();
  requestAnimationFrame(zeichnen);
}

// Maus: im Zielkreis ziehen = zielen.
let zielenAktiv = false;
function zielenMitMaus(e: MouseEvent): void {
  const w = stage.zuWelt(e.clientX, e.clientY);
  Object.assign(ziel, zielAusPunkt(ansicht(welt.tank(ICH)!), w.x, w.y));
}
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('mousedown', (e) => {
  const w = stage.zuWelt(e.clientX, e.clientY);
  if (e.button === 0 && imZielkreis(ansicht(welt.tank(ICH)!), w.x, w.y)) {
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

window.addEventListener('keydown', (e) => {
  const taste = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  const schritt = e.shiftKey ? 0.1 : 1;
  switch (taste) {
    case 'a':
    case 'd':
      gedrueckt.add(taste);
      break;
    case 'ArrowLeft':
      ziel.winkel = normWinkel(ziel.winkel + schritt);
      break;
    case 'ArrowRight':
      ziel.winkel = normWinkel(ziel.winkel - schritt);
      break;
    case 'ArrowUp':
      ziel.kraft = Math.min(100, ziel.kraft + 1);
      break;
    case 'ArrowDown':
      ziel.kraft = Math.max(0, ziel.kraft - 1);
      break;
    case ' ':
      if (!e.repeat) feuern = true;
      break;
    case 'Enter':
      for (const t of welt.tanks) refuel(t);
      break;
    case 'r':
      welt = neueWelt(Math.floor(Math.random() * 0x7fffffff));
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

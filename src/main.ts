import { Terrain, WORLD_H, WORLD_W } from './sim/terrain';
import {
  imZielkreis,
  normWinkel,
  zeichneZielanzeige,
  zielAusPunkt,
  type Zielwerte,
} from './render/aim';
import { Hintergrund } from './render/background';
import { zeichneAnzeige } from './render/hud';
import { Stage } from './render/stage';
import { hangNeigung, zeichnePanzer, type PanzerAnsicht } from './render/tank';
import { TerrainLayer } from './render/terrainLayer';

// Demo bis Schritt 1.5: Gelände mit Nachrutschen, zwei Panzer, Zielanzeige. Die Simulation kommt später.
const canvas = document.querySelector<HTMLCanvasElement>('#spiel');
if (!canvas) throw new Error('Canvas #spiel fehlt');

const stage = new Stage(canvas, WORLD_W, WORLD_H);
const hintergrund = new Hintergrund(WORLD_W, WORLD_H);
const gelaendeBild = new TerrainLayer(WORLD_W, WORLD_H);

let terrain = Terrain.generate(12345);

const blau: PanzerAnsicht = {
  x: Math.round(WORLD_W * 0.08),
  y: 0,
  neigung: 0,
  rohrWinkel: 0,
  seite: 'self',
  blick: 1,
};
const rot: PanzerAnsicht = {
  x: Math.round(WORLD_W * 0.92),
  y: 0,
  neigung: 0,
  rohrWinkel: 0,
  seite: 'enemy',
  blick: -1,
};
const panzer = [blau, rot];

const ziel: Zielwerte = { winkel: 52, kraft: 70 };
const zielRot: Zielwerte = { winkel: 128, kraft: 70 };

function rohreAusrichten(): void {
  blau.rohrWinkel = (ziel.winkel * Math.PI) / 180;
  // Turm schaut zur Seite, in die das Rohr zeigt; genau senkrecht bleibt er, wie er ist
  if (ziel.winkel > 90 && ziel.winkel < 270) blau.blick = -1;
  else if (ziel.winkel < 90 || ziel.winkel > 270) blau.blick = 1;
  rot.rohrWinkel = (zielRot.winkel * Math.PI) / 180;
}

/** Panzer auf die aktuelle Oberfläche setzen (echtes Fallen kommt in Schritt 1.5). */
function panzerAufBoden(): void {
  for (const p of panzer) {
    const y = terrain.surfaceY(p.x);
    if (y < terrain.height) p.y = y;
    p.neigung = hangNeigung(terrain, p.x);
  }
}
rohreAusrichten();
panzerAufBoden();

// Fester Takt mit 60 Ticks pro Sekunde, unabhängig von der Bildrate.
const TICK_MS = 1000 / 60;
let letzteZeit = performance.now();
let rest = 0;

function tick(): void {
  if (terrain.settle()) panzerAufBoden();
}

function zeichnen(jetzt: number): void {
  rest += Math.min(250, jetzt - letzteZeit);
  letzteZeit = jetzt;
  while (rest >= TICK_MS) {
    tick();
    rest -= TICK_MS;
  }

  stage.beginne();
  const c = stage.ctx;
  hintergrund.draw(c, stage.pxScale);
  gelaendeBild.draw(c, terrain, stage.pxScale);
  for (const p of panzer) zeichnePanzer(c, p);
  zeichneZielanzeige(c, blau, ziel);
  zeichneAnzeige(c, 1, 12);
  stage.beende();
  requestAnimationFrame(zeichnen);
}

// Maus: im Zielkreis ziehen = zielen, sonst Linksklick Krater, Rechtsklick Erde.
let zielenAktiv = false;
function zielenMitMaus(e: MouseEvent): void {
  const w = stage.zuWelt(e.clientX, e.clientY);
  Object.assign(ziel, zielAusPunkt(blau, w.x, w.y));
  rohreAusrichten();
}
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('mousedown', (e) => {
  const w = stage.zuWelt(e.clientX, e.clientY);
  if (e.button === 0 && imZielkreis(blau, w.x, w.y)) {
    zielenAktiv = true;
    zielenMitMaus(e);
    return;
  }
  const x = Math.round(w.x);
  const y = Math.round(w.y);
  if (e.button === 0) terrain.carve(x, y, 40);
  else if (e.button === 2) terrain.fill(x, y, 30);
  else return;
  panzerAufBoden();
});
window.addEventListener('mousemove', (e) => {
  if (zielenAktiv) zielenMitMaus(e);
});
window.addEventListener('mouseup', () => {
  zielenAktiv = false;
});

// Tastatur: ←/→ Winkel (mit Umschalt fein), ↑/↓ Kraft, R neue Map.
window.addEventListener('keydown', (e) => {
  const schritt = e.shiftKey ? 0.1 : 1;
  switch (e.key) {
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
    case 'r':
    case 'R':
      terrain = Terrain.generate(Math.floor(Math.random() * 0x7fffffff));
      panzerAufBoden();
      return;
    default:
      return;
  }
  e.preventDefault();
  rohreAusrichten();
});

requestAnimationFrame(zeichnen);

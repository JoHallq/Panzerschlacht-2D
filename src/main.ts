import { Terrain, WORLD_H, WORLD_W } from './sim/terrain';
import { Hintergrund } from './render/background';
import { zeichneAnzeige, zeichneFlugbahnVorschau } from './render/hud';
import { Stage } from './render/stage';
import { hangNeigung, zeichnePanzer, type PanzerAnsicht } from './render/tank';
import { TerrainLayer } from './render/terrainLayer';

// Demo für Schritt 1.4: Gelände, zwei Panzer, Krater per Klick. Die Simulation kommt später.
const canvas = document.querySelector<HTMLCanvasElement>('#spiel');
if (!canvas) throw new Error('Canvas #spiel fehlt');

const stage = new Stage(canvas, WORLD_W, WORLD_H);
const hintergrund = new Hintergrund(WORLD_W, WORLD_H);
const gelaendeBild = new TerrainLayer(WORLD_W, WORLD_H);

let terrain = Terrain.generate(12345);

const grad = Math.PI / 180;
const blau: PanzerAnsicht = {
  x: Math.round(WORLD_W * 0.15),
  y: 0,
  neigung: 0,
  rohrWinkel: 52 * grad,
  seite: 'self',
  blick: 1,
};
const rot: PanzerAnsicht = {
  x: Math.round(WORLD_W * 0.85),
  y: 0,
  neigung: 0,
  rohrWinkel: Math.PI - 52 * grad,
  seite: 'enemy',
  blick: -1,
};
const panzer = [blau, rot];

/** Panzer auf die aktuelle Oberfläche setzen (Fallen kommt erst in Schritt 1.5). */
function panzerAufBoden(): void {
  for (const p of panzer) {
    const y = terrain.surfaceY(p.x);
    if (y < terrain.height) p.y = y;
    p.neigung = hangNeigung(terrain, p.x);
  }
}
panzerAufBoden();

function zeichnen(): void {
  stage.beginne();
  const c = stage.ctx;
  hintergrund.draw(c, stage.pxScale);
  gelaendeBild.draw(c, terrain, stage.pxScale);
  for (const p of panzer) zeichnePanzer(c, p);
  zeichneFlugbahnVorschau(c, blau);
  zeichneAnzeige(c, 1, 12);
  stage.beende();
  requestAnimationFrame(zeichnen);
}

canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('mousedown', (e) => {
  const w = stage.zuWelt(e.clientX, e.clientY);
  const x = Math.round(w.x);
  const y = Math.round(w.y);
  if (e.button === 0) terrain.carve(x, y, 40);
  else if (e.button === 2) terrain.fill(x, y, 30);
  else return;
  panzerAufBoden();
});
window.addEventListener('keydown', (e) => {
  if (e.key === 'r' || e.key === 'R') {
    terrain = Terrain.generate(Math.floor(Math.random() * 0x7fffffff));
    panzerAufBoden();
  }
});

requestAnimationFrame(zeichnen);

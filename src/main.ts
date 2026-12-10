import { loopbackFabrik } from './net/fabrik';
import { WORLD_H, WORLD_W } from './sim/terrain';
import { Stage } from './render/stage';
import { App } from './ui/app';
import { Eingabe } from './ui/eingabe';
import { MatchAnsicht } from './ui/matchAnsicht';

// Start: Canvas holen, App und Ansicht erzeugen, Ereignisse anmelden, Takt starten.
const canvas = document.querySelector<HTMLCanvasElement>('#spiel');
if (!canvas) throw new Error('Canvas #spiel fehlt');

const stage = new Stage(canvas, WORLD_W, WORLD_H);
const app = new App();
// Zum Ausprobieren ohne Netz: ?netz=loopback, Test-Gäste treten dem eigenen Match bei (Welle 2: PeerJS)
if (new URLSearchParams(location.search).get('netz') === 'loopback') {
  app.fabrik = loopbackFabrik({ testGaeste: ['ANNA'] });
}
const ansicht = new MatchAnsicht(stage);
new Eingabe(canvas, stage, app).anmelden();

function bild(jetzt: number): void {
  app.takt(jetzt);
  ansicht.zeichne(app);
  requestAnimationFrame(bild);
}
requestAnimationFrame(bild);

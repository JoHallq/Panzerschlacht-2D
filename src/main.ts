import { loopbackMitSpielGast } from './ui/loopbackTest';
import { uebernehmeAltenNamen } from './net/name';
import { peerFabrik } from './net/peerFabrik';
import { WORLD_H, WORLD_W } from './sim/terrain';
import { neuesBild } from './render/neon';
import { Stage } from './render/stage';
import { App } from './ui/app';
import { Eingabe } from './ui/eingabe';
import { MatchAnsicht } from './ui/matchAnsicht';

// Start: Canvas holen, App und Ansicht erzeugen, Ereignisse anmelden, Takt starten.
const canvas = document.querySelector<HTMLCanvasElement>('#spiel');
if (!canvas) throw new Error('Canvas #spiel fehlt');

const stage = new Stage(canvas, WORLD_W, WORLD_H);
uebernehmeAltenNamen(); // Name aus dem Online-Menü ins Profil (4.1)
const app = new App();
// Standard: echtes Netz über PeerJS. Zum Ausprobieren ohne Netz: ?netz=loopback (Test-Gast ANNA)
app.fabrik =
  new URLSearchParams(location.search).get('netz') === 'loopback'
    ? loopbackMitSpielGast()
    : peerFabrik;
const ansicht = new MatchAnsicht(stage);
new Eingabe(canvas, stage, app).anmelden();

function bild(jetzt: number): void {
  app.takt(jetzt);
  neuesBild();
  ansicht.zeichne(app);
  requestAnimationFrame(bild);
}
requestAnimationFrame(bild);

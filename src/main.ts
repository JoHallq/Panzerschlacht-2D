import { loopbackMitSpielGast } from './ui/loopbackTest';
import { uebernehmeAltenNamen } from './net/name';
import { peerFabrik } from './net/peerFabrik';
import { WORLD_H, WORLD_W } from './sim/terrain';
import { Ereignisse } from './app/ereignisse';
import { klang } from './audio/klang';
import { neuesBild } from './render/neon';
import { zeichneDrehen } from './render/touch';
import { ladeSchrift } from './render/stil';
import { Stage } from './render/stage';
import { App } from './ui/app';
import { Eingabe } from './ui/eingabe';
import { istHochformat } from './ui/hochformat';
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
// Was im Match passiert, für Sound und Effekte: beide bekommen dieselbe Liste
const ereignisse = new Ereignisse();
const eingabe = new Eingabe(canvas, stage, app);
eingabe.anmelden();
klang.anmelden();

function bild(jetzt: number): void {
  // Hochformat: ein Offline-Match pausiert (pausieren() wirkt nur im Match), online läuft es weiter
  const hochkant = istHochformat();
  if (hochkant && app.art !== 'online') app.pausieren();
  app.takt(jetzt);
  eingabe.takt(jetzt);
  app.neuesImMatch = ereignisse.neue(app.match, app.zahlen);
  klang.takt(app);
  neuesBild();
  if (hochkant) zeichneDrehen(stage);
  else ansicht.zeichne(app, eingabe.zeiger);
  requestAnimationFrame(bild);
}
// auch ohne die Schrift starten (dann mit der Systemschrift)
void ladeSchrift()
  .catch(() => undefined)
  .then(() => requestAnimationFrame(bild));

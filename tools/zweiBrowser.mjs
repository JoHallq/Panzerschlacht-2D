/**
 * Zwei echte Browser über das echte PeerJS: Seite 1 eröffnet ein Match und liest den Code ab,
 * Seite 2 tritt bei, beide drücken sich durch die Lobby, der Host startet, beide machen Fotos.
 * Es braucht Internet (PeerJS-Vermittler und STUN). Gehört NICHT in vitest.
 *
 * Aufruf (vorher `npm run build`):
 *   node tools/zweiBrowser.mjs [Ausgabeordner] [Sekunden-im-Match]
 *
 * Die Seiten laufen in getrennten Browser-Kontexten (eigener localStorage) und werden mit
 * `?netz=peer&testhook` geöffnet:
 *   netz=peer   echtes PeerJS (peerFabrik ist ohnehin der Standard in main.ts)
 *   testhook    LobbyScreen legt die Lobby als `globalThis.__panzerLobby` ab (Code lesen, Zustand prüfen)
 * Steuerung wie in tools/screenshot.mjs über Mausklicks und Tasten (Fenster 1600 × 900).
 *
 * EINSTELLUNGEN (Umgebung): JSON mit Einstellungen des Game Creators für den Host, z. B. eine
 * eigene Map: {"mapArt":"code","mapCode":"EIG-…","umgebung":"nacht","lavaAb":3}
 *
 * Ausgabe: lobby-host, lobby-gast, match-host, match-gast (PNG, halbe Größe). Exit-Code 1 bei
 * einem Fehler, mit Text, woran es hing.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const EDGE_WINDOWS = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const EDGE =
  process.env.BROWSER ??
  (process.platform === 'win32' ? EDGE_WINDOWS : '/opt/pw-browsers/chromium');
const PORT_VORSCHAU = 4174;
const PORT_EDGE = 9341;
// ZUSATZ=relais erzwingt den Weg über TURN (dafür muss der Build TURN-Zugangsdaten haben, .env.local)
const ZUSATZ = process.env.ZUSATZ ? `&${process.env.ZUSATZ}` : '';
const URL_SPIEL = `http://localhost:${PORT_VORSCHAU}/Panzerschlacht-2D/?netz=peer&testhook${ZUSATZ}`;
const BREITE = 1600;
const HOEHE = 900;

const [ausgabeArg, matchSek = '8'] = process.argv.slice(2);
const ausgabe = resolve(ausgabeArg ?? join(tmpdir(), 'panzerschlacht-zwei-browser'));
mkdirSync(ausgabe, { recursive: true });
if (!existsSync('dist/index.html')) {
  console.error('dist/ fehlt: vorher npm run build');
  process.exit(2);
}

const schlafe = (ms) => new Promise((r) => setTimeout(r, ms));
const profil = mkdtempSync(join(tmpdir(), 'panzerschlacht-edge2-'));
const vorschau = spawn(
  process.execPath,
  ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT_VORSCHAU), '--strictPort'],
  { stdio: 'ignore' },
);
const edge = spawn(
  EDGE,
  [
    '--headless=new',
    ...(process.platform === 'win32' ? [] : ['--no-sandbox']),
    `--remote-debugging-port=${PORT_EDGE}`,
    `--user-data-dir=${profil}`,
    `--window-size=${BREITE},${HOEHE}`,
    'about:blank',
  ],
  { stdio: 'ignore' },
);

let ws;
let naechsteId = 0;
const offen = new Map();
function sende(method, params = {}, sessionId) {
  return new Promise((res, rej) => {
    const id = ++naechsteId;
    offen.set(id, { res, rej });
    ws.send(JSON.stringify({ id, method, params, sessionId }));
  });
}
async function warteAuf(url, versuche = 80) {
  for (let i = 0; i < versuche; i++) {
    try {
      const r = await fetch(url);
      if (r.ok) return r;
    } catch {
      // noch nicht bereit
    }
    await schlafe(250);
  }
  throw new Error(`nicht erreichbar: ${url}`);
}

const TASTEN = {
  ' ': ['Space', 32],
  Enter: ['Enter', 13],
  Escape: ['Escape', 27],
  Backspace: ['Backspace', 8],
};
function tastenDaten(key) {
  if (TASTEN[key]) return { key, code: TASTEN[key][0], windowsVirtualKeyCode: TASTEN[key][1] };
  const gross = key.toUpperCase();
  const code = /[0-9]/.test(key) ? `Digit${key}` : `Key${gross}`;
  return { key, code, windowsVirtualKeyCode: gross.charCodeAt(0) };
}

/** Eine Seite (Tab in eigenem Kontext) mit Klick, Taste, Auswerten und Foto. */
async function neueSeite(name) {
  const { browserContextId } = await sende('Target.createBrowserContext');
  const { targetId } = await sende('Target.createTarget', { url: 'about:blank', browserContextId });
  const { sessionId: s } = await sende('Target.attachToTarget', { targetId, flatten: true });
  await sende(
    'Emulation.setDeviceMetricsOverride',
    { width: BREITE, height: HOEHE, deviceScaleFactor: 1, mobile: false },
    s,
  );
  await sende('Runtime.enable', {}, s);
  const seite = {
    name,
    konsole: [],
    async taste(key) {
      const d = tastenDaten(key);
      const text = d.key.length === 1 ? d.key : undefined;
      await sende('Input.dispatchKeyEvent', { type: 'keyDown', ...d, text }, s);
      await sende('Input.dispatchKeyEvent', { type: 'keyUp', ...d }, s);
    },
    async klick(px, py) {
      await sende('Input.dispatchMouseEvent', { type: 'mouseMoved', x: px, y: py }, s);
      const k = { x: px, y: py, button: 'left', clickCount: 1 };
      await sende('Input.dispatchMouseEvent', { type: 'mousePressed', ...k }, s);
      await sende('Input.dispatchMouseEvent', { type: 'mouseReleased', ...k }, s);
    },
    async auswerten(ausdruck) {
      const r = await sende('Runtime.evaluate', { expression: ausdruck, returnByValue: true }, s);
      return r.result?.value;
    },
    async foto(dateiname) {
      const r = await sende(
        'Page.captureScreenshot',
        { format: 'png', clip: { x: 0, y: 0, width: BREITE, height: HOEHE, scale: 0.5 } },
        s,
      );
      const datei = join(ausgabe, `${dateiname}.png`);
      writeFileSync(datei, Buffer.from(r.data, 'base64'));
      fotos.push(datei);
    },
    async warteBis(ausdruck, ms, was) {
      const ende = Date.now() + ms;
      while (Date.now() < ende) {
        if (await seite.auswerten(ausdruck)) return;
        await schlafe(250);
      }
      throw new Error(`${name}: Zeitüberschreitung bei „${was}“`);
    },
    async oeffnen() {
      await sende('Page.navigate', { url: URL_SPIEL }, s);
      await schlafe(2000);
    },
  };
  return seite;
}

const fotos = [];
let fehler;
try {
  await warteAuf(`http://localhost:${PORT_VORSCHAU}/Panzerschlacht-2D/`);
  const info = await (await warteAuf(`http://127.0.0.1:${PORT_EDGE}/json/version`)).json();
  ws = new WebSocket(info.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  ws.addEventListener('message', (m) => {
    const d = JSON.parse(m.data);
    const p = d.id && offen.get(d.id);
    if (!p) return;
    offen.delete(d.id);
    if (d.error) p.rej(new Error(`${d.error.message}`));
    else p.res(d.result);
  });

  const host = await neueSeite('Host');
  const gast = await neueSeite('Gast');
  await host.oeffnen();
  if (process.env.EINSTELLUNGEN) {
    const roh = JSON.stringify(process.env.EINSTELLUNGEN);
    await host.auswerten(`localStorage.setItem('panzerschlacht.creator', ${roh})`);
    await host.oeffnen();
  }
  await gast.oeffnen();

  // Seite 1: Name eintippen, Match eröffnen, Code ablesen
  await host.taste('o');
  for (let i = 0; i < 7; i++) await host.taste('Backspace');
  for (const z of 'otto') await host.taste(z);
  await host.klick(800, 375); // MATCH ERÖFFNEN
  await host.warteBis('!!globalThis.__panzerLobby?.zustand?.code', 30000, 'Code (Eröffnen)');
  const code = await host.auswerten('globalThis.__panzerLobby.zustand.code');
  console.log(`Code: ${code}`);
  await host.foto('lobby-host-0');

  // Seite 2: Name, Code eintippen, beitreten
  await gast.taste('o');
  for (let i = 0; i < 7; i++) await gast.taste('Backspace');
  for (const z of 'anna') await gast.taste(z);
  await gast.klick(800, 495); // BEITRETEN
  for (const z of code.toLowerCase()) await gast.taste(z);
  await gast.taste('Enter');
  await gast.warteBis(
    '!!globalThis.__panzerLobby?.meinPlatz?.()',
    30000,
    'Platz in der Lobby (Beitreten)',
  );
  await host.warteBis(
    "globalThis.__panzerLobby.zustand.plaetze.some((p) => p.art === 'mensch' && p.peer !== globalThis.__panzerLobby.ich)",
    15000,
    'Gast in der Host-Lobby',
  );
  await schlafe(500);
  const namen = await host.auswerten(
    "globalThis.__panzerLobby.zustand.plaetze.filter((p) => p.art === 'mensch').map((p) => p.name).join(',')",
  );
  console.log(`Plätze in der Host-Lobby: ${namen}`);
  await host.foto('lobby-host');
  await gast.foto('lobby-gast');

  // Bereit und Start
  await gast.taste('Enter');
  await host.warteBis('globalThis.__panzerLobby.startProblem() === null', 15000, 'Gast bereit');
  await host.taste('Enter'); // STARTEN
  await schlafe(Number(matchSek) * 1000);
  await host.foto('match-host');
  await gast.foto('match-gast');
} catch (e) {
  fehler = e;
  console.error('Fehler:', e.message);
} finally {
  // immer aufräumen, sonst bleiben Edge-Prozesse und der Vorschau-Server hängen
  try {
    if (ws?.readyState === 1) await Promise.race([sende('Browser.close'), schlafe(2000)]);
  } catch {
    // Browser war schon zu
  }
  edge.kill();
  vorschau.kill();
  await schlafe(500);
  try {
    rmSync(profil, { recursive: true, force: true });
  } catch {
    // Edge hält das Profil manchmal noch kurz fest; es liegt im Temp-Ordner
  }
}
console.log(fotos.join('\n'));
process.exit(fehler ? 1 : 0);

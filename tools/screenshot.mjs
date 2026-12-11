/**
 * Optische Prüfung: startet `vite preview` und Edge headless, spielt einen Ablauf aus Klicks,
 * Tasten und Wartezeiten ab, speichert Bildschirmfotos und räumt danach alles wieder auf.
 *
 * Aufruf (vorher `npm run build`):
 *   node tools/screenshot.mjs <ablauf.json | JSON-Text> [Ausgabeordner]
 *
 * Der Ablauf ist eine Liste von Schritten. Das Fenster ist 1600 × 900, genau wie das Spielfeld:
 * Seiten-Koordinaten sind also Welt-Koordinaten (Knöpfe aus src/render/menu.ts und panel.ts passen).
 *   { "warte": 500 }                       Millisekunden warten
 *   { "taste": "Enter" }                   Taste drücken und loslassen (" " = Leertaste, "a", "Escape", "ArrowLeft" …)
 *   { "halte": "d", "ms": 800 }            Taste gedrückt halten (Fahren)
 *   { "klick": [800, 360] }                Linksklick
 *   { "ziehe": [130, 480, 300, 300] }      Maus von (x1, y1) nach (x2, y2) ziehen (Zielen)
 *   { "maus": [800, 360] }                 Maus bewegen (Hover)
 *   { "bild": "home" }                     Foto als home.png, verkleinert auf die Hälfte
 *   { "bild": "detail", "massstab": 1, "ausschnitt": [0, 780, 800, 120] }   Ausschnitt in voller Größe
 *   { "neuladen": true }                   Seite neu laden
 *   { "adresse": "?netz=loopback" }        Seite mit Abfrage-Text neu laden (Online mit Test-Gast)
 *   { "wiederhole": 5, "schritte": [ … ] } Schritte mehrmals
 *   { "speicherLeeren": true }             localStorage leeren und neu laden
 *   { "speicherSetzen": ["schluessel", "text"] }  localStorage-Eintrag setzen und neu laden (z. B. ein Profil)
 *
 * Kontext sparen: Fotos sind standardmäßig halb so groß (800 × 450), das kostet ein Viertel der
 * Tokens. Für Details lieber einen Ausschnitt in voller Größe als das ganze Bild.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const EDGE_WINDOWS = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
// Unter Linux (Cloud-Sessions) Chromium; BROWSER überschreibt beides
const EDGE =
  process.env.BROWSER ??
  (process.platform === 'win32' ? EDGE_WINDOWS : '/opt/pw-browsers/chromium');
// Ports per Umgebung änderbar (PORT_VORSCHAU, PORT_EDGE), damit parallele Agents sich nicht stören
const PORT_VORSCHAU = Number(process.env.PORT_VORSCHAU ?? 4173);
const PORT_EDGE = Number(process.env.PORT_EDGE ?? 9339);
const URL_SPIEL = `http://localhost:${PORT_VORSCHAU}/Panzerschlacht-2D/`;
const BREITE = 1600;
const HOEHE = 900;

const [arg, ausgabeArg] = process.argv.slice(2);
if (!arg) {
  console.error('Aufruf: node tools/screenshot.mjs <ablauf.json | JSON-Text> [Ausgabeordner]');
  process.exit(2);
}
const ablauf = JSON.parse(
  arg.trim().startsWith('[') ? arg : readFileSync(arg, 'utf8').replace(/^\uFEFF/, ''),
);
const ausgabe = resolve(ausgabeArg ?? join(tmpdir(), 'panzerschlacht-bilder'));
mkdirSync(ausgabe, { recursive: true });
if (!existsSync('dist/index.html')) {
  console.error('dist/ fehlt: vorher npm run build');
  process.exit(2);
}

const schlafe = (ms) => new Promise((r) => setTimeout(r, ms));
const profil = mkdtempSync(join(tmpdir(), 'panzerschlacht-edge-'));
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
  ArrowLeft: ['ArrowLeft', 37],
  ArrowUp: ['ArrowUp', 38],
  ArrowRight: ['ArrowRight', 39],
  ArrowDown: ['ArrowDown', 40],
};
function tastenDaten(key) {
  if (TASTEN[key]) return { key, code: TASTEN[key][0], windowsVirtualKeyCode: TASTEN[key][1] };
  const gross = key.toUpperCase();
  const code = /[0-9]/.test(key) ? `Digit${key}` : `Key${gross}`;
  return { key, code, windowsVirtualKeyCode: gross.charCodeAt(0) };
}

let s;
const fotos = [];
async function schritt(x) {
  if (x.warte !== undefined) await schlafe(x.warte);
  else if (x.taste !== undefined || x.halte !== undefined) {
    const d = tastenDaten(x.taste ?? x.halte);
    const text = d.key.length === 1 ? d.key : undefined;
    await sende('Input.dispatchKeyEvent', { type: 'keyDown', ...d, text }, s);
    if (x.halte !== undefined) await schlafe(x.ms ?? 500);
    await sende('Input.dispatchKeyEvent', { type: 'keyUp', ...d }, s);
  } else if (x.maus) {
    await sende('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x.maus[0], y: x.maus[1] }, s);
  } else if (x.klick) {
    const [px, py] = x.klick;
    await sende('Input.dispatchMouseEvent', { type: 'mouseMoved', x: px, y: py }, s);
    const k = { x: px, y: py, button: 'left', clickCount: 1 };
    await sende('Input.dispatchMouseEvent', { type: 'mousePressed', ...k }, s);
    await sende('Input.dispatchMouseEvent', { type: 'mouseReleased', ...k }, s);
  } else if (x.ziehe) {
    const [x1, y1, x2, y2] = x.ziehe;
    await sende('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x1, y: y1 }, s);
    await sende(
      'Input.dispatchMouseEvent',
      { type: 'mousePressed', x: x1, y: y1, button: 'left', clickCount: 1 },
      s,
    );
    for (let i = 1; i <= 10; i++) {
      const mx = x1 + ((x2 - x1) * i) / 10;
      const my = y1 + ((y2 - y1) * i) / 10;
      await sende(
        'Input.dispatchMouseEvent',
        { type: 'mouseMoved', x: mx, y: my, button: 'left', buttons: 1 },
        s,
      );
    }
    await sende(
      'Input.dispatchMouseEvent',
      { type: 'mouseReleased', x: x2, y: y2, button: 'left', clickCount: 1 },
      s,
    );
  } else if (x.bild) {
    const [ax, ay, ab, ah] = x.ausschnitt ?? [0, 0, BREITE, HOEHE];
    const scale = x.massstab ?? 0.5;
    const r = await sende(
      'Page.captureScreenshot',
      { format: 'png', clip: { x: ax, y: ay, width: ab, height: ah, scale } },
      s,
    );
    const datei = join(ausgabe, `${x.bild}.png`);
    writeFileSync(datei, Buffer.from(r.data, 'base64'));
    fotos.push(datei);
  } else if (x.adresse !== undefined) {
    await sende('Page.navigate', { url: URL_SPIEL + x.adresse }, s);
    await schlafe(2000);
  } else if (x.neuladen) {
    await sende('Page.reload', {}, s);
    await schlafe(1500);
  } else if (x.speicherLeeren) {
    await sende('Runtime.evaluate', { expression: 'localStorage.clear()' }, s);
    await sende('Page.reload', {}, s);
    await schlafe(1500);
  } else if (x.speicherSetzen) {
    const [k, v] = x.speicherSetzen;
    await sende(
      'Runtime.evaluate',
      { expression: `localStorage.setItem(${JSON.stringify(k)}, ${JSON.stringify(v)})` },
      s,
    );
    await sende('Page.reload', {}, s);
    await schlafe(1500);
  } else if (x.wiederhole) {
    for (let i = 0; i < x.wiederhole; i++) for (const y of x.schritte) await schritt(y);
  } else {
    throw new Error(`unbekannter Schritt: ${JSON.stringify(x)}`);
  }
}

let fehler;
try {
  await warteAuf(URL_SPIEL);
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
  const { targetId } = await sende('Target.createTarget', { url: 'about:blank' });
  ({ sessionId: s } = await sende('Target.attachToTarget', { targetId, flatten: true }));
  await sende(
    'Emulation.setDeviceMetricsOverride',
    { width: BREITE, height: HOEHE, deviceScaleFactor: 1, mobile: false },
    s,
  );
  await sende('Page.navigate', { url: URL_SPIEL }, s);
  await schlafe(2000);
  for (const x of ablauf) await schritt(x);
} catch (e) {
  fehler = e;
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
if (fehler) {
  console.error('Fehler:', fehler.message);
  process.exit(1);
}
console.log(fotos.join('\n'));
process.exit(0);

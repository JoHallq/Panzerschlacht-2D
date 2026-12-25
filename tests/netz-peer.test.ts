import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  beitreten,
  hosten,
  NetzFehler,
  neuerCode,
  PEER_PRAEFIX,
  type Zeiten,
} from '../src/net/peer';
import { NETZ_VERSION, type NetzNachricht } from '../src/net/protokoll';
import { LoopbackHub, type Transport } from '../src/net/transport';
import { erlaube, FakePeer, kappe, netz, netzZuruecksetzen } from './netz-fake';

vi.mock('peerjs', async () => {
  const m = await import('./netz-fake');
  return { Peer: m.FakePeer };
});

const Z: Zeiten = { handschlagMs: 150, wiederMs: 500, pauseMs: 10 };
const warte = (ms: number): Promise<void> => new Promise((ok) => setTimeout(ok, ms));
const chat = (nr: number): NetzNachricht => ({ art: 'chat', text: `${nr}` });

beforeEach(netzZuruecksetzen);
afterEach(() => vi.restoreAllMocks());

/** Gemeinsame Sicht auf einen Aufbau mit Host und zwei Gästen, egal ob Loopback oder PeerJS. */
interface Aufbau {
  host: Transport;
  gaeste: [Transport, Transport];
  trenne(i: number): void;
  verbinde(i: number): void;
  fluss(): Promise<void>;
  ende(): void;
}

function loopback(): Promise<Aufbau> {
  const hub = new LoopbackHub();
  const host = hub.teilnehmer('h');
  const gaeste: [Transport, Transport] = [hub.teilnehmer('a'), hub.teilnehmer('b')];
  return Promise.resolve({
    host,
    gaeste,
    trenne: (i) => hub.trennen(gaeste[i]!.ich),
    verbinde: (i) => hub.verbinden(gaeste[i]!.ich),
    fluss: () => {
      for (let i = 0; i < 5; i++) hub.takt();
      return Promise.resolve();
    },
    ende: () => undefined,
  });
}

async function ueberPeerJs(): Promise<Aufbau> {
  const { transport: host, code } = await hosten('HOST', Z);
  const a = await beitreten(code, 'A', Z);
  const b = await beitreten(code, 'B', Z);
  const gaeste: [Transport, Transport] = [a, b];
  const auf: Aufbau = {
    host,
    gaeste,
    trenne: (i) => kappe(gaeste[i]!.ich),
    verbinde: (i) => erlaube(gaeste[i]!.ich),
    fluss: () => warte(80),
    ende: () => [host, a, b].forEach((t) => t.schliessen()),
  };
  await auf.fluss();
  return auf;
}

/** Zeichnet Nachrichten und Verbindungsmeldungen eines Transports auf. */
function schreibe(t: Transport): { chats: [string, number][]; verb: [string, boolean][] } {
  const r = { chats: [] as [string, number][], verb: [] as [string, boolean][] };
  t.beiNachricht((von, n) => {
    if (n.art === 'chat') r.chats.push([von, Number(n.text)]);
  });
  t.beiVerbindung((p, v) => r.verb.push([p, v]));
  return r;
}

describe.each([
  ['LoopbackHub', loopback],
  ['PeerJS (Fake)', ueberPeerJs],
])('Transport-Verhalten: %s', (_name, bau) => {
  it('kennt Host und Gäste in peers()', async () => {
    const t = await bau();
    const [a, b] = t.gaeste;
    expect(t.host.peers().sort()).toEqual([a.ich, b.ich].sort());
    expect(a.host).toBe(t.host.ich);
    expect(a.peers().sort()).toEqual([t.host.ich, b.ich].sort());
    expect(b.peers().sort()).toEqual([t.host.ich, a.ich].sort());
    t.ende();
  });

  it('Gast an alle: Host und anderer Gast bekommen es mit von = Gast, in Reihenfolge', async () => {
    const t = await bau();
    const [a, b] = t.gaeste;
    const beiHost = schreibe(t.host);
    const beiB = schreibe(b);
    const beiA = schreibe(a);
    for (let i = 1; i <= 5; i++) a.sende('alle', chat(i));
    await t.fluss();
    const erwartet = [1, 2, 3, 4, 5].map((i) => [a.ich, i]);
    expect(beiHost.chats).toEqual(erwartet);
    expect(beiB.chats).toEqual(erwartet);
    expect(beiA.chats).toEqual([]);
    t.ende();
  });

  it('Gast an einzelnen Gast: nur der bekommt es, von stimmt; Host an alle und einzeln', async () => {
    const t = await bau();
    const [a, b] = t.gaeste;
    const beiHost = schreibe(t.host);
    const beiA = schreibe(a);
    const beiB = schreibe(b);
    a.sende(b.ich, chat(1));
    t.host.sende(a.ich, chat(2));
    t.host.sende('alle', chat(3));
    b.sende(t.host.ich, chat(4));
    await t.fluss();
    // zwischen verschiedenen Absendern ist die Reihenfolge nicht festgelegt
    expect([...beiB.chats].sort()).toEqual(
      [
        [a.ich, 1],
        [t.host.ich, 3],
      ].sort(),
    );
    expect([...beiA.chats].sort()).toEqual(
      [
        [t.host.ich, 2],
        [t.host.ich, 3],
      ].sort(),
    );
    expect(beiHost.chats).toEqual([[b.ich, 4]]);
    t.ende();
  });

  it('meldet Wegfallen und Wiederkommen eines Gastes an Host und Gäste', async () => {
    const t = await bau();
    const [a, b] = t.gaeste;
    const beiHost = schreibe(t.host);
    const beiB = schreibe(b);
    t.trenne(0);
    await t.fluss();
    expect(beiHost.verb).toEqual([[a.ich, false]]);
    expect(beiB.verb).toEqual([[a.ich, false]]);
    expect(t.host.peers()).toEqual([b.ich]);
    expect(b.peers()).toEqual([t.host.ich]);
    t.verbinde(0);
    await warte(100);
    await t.fluss();
    expect(beiHost.verb).toEqual([
      [a.ich, false],
      [a.ich, true],
    ]);
    expect(beiB.verb).toEqual([
      [a.ich, false],
      [a.ich, true],
    ]);
    expect(t.host.peers().sort()).toEqual([a.ich, b.ich].sort());
    // und es kommen wieder Nachrichten an
    const beiA = schreibe(a);
    t.host.sende('alle', chat(9));
    await t.fluss();
    expect(beiA.chats).toEqual([[t.host.ich, 9]]);
    t.ende();
  });
});

describe('PeerJS-Transport', () => {
  it('neuerCode: fünf erlaubte Zeichen', () => {
    for (let i = 0; i < 50; i++)
      expect(neuerCode()).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{5}$/);
  });

  it('hosten: ist der Code vergeben, kommt ein neuer', async () => {
    new FakePeer(`${PEER_PRAEFIX}AAAAA`); // belegt
    await warte(5);
    let ruf = 0;
    vi.spyOn(crypto, 'getRandomValues').mockImplementation(((a: Uint8Array) => {
      a.fill(ruf++ === 0 ? 0 : 1);
      return a;
    }) as never);
    const { code, transport } = await hosten('H', Z);
    expect(code).toBe('BBBBB');
    expect(transport.ich).toBe(`${PEER_PRAEFIX}BBBBB`);
    expect(transport.host).toBe(transport.ich);
    transport.schliessen();
  });

  it('hosten: nach 5 vergebenen Codes Fehler', async () => {
    new FakePeer(`${PEER_PRAEFIX}AAAAA`);
    await warte(5);
    vi.spyOn(crypto, 'getRandomValues').mockImplementation(((a: Uint8Array) => a.fill(0)) as never);
    await expect(hosten('H', Z)).rejects.toMatchObject({ grund: 'host-weg' });
  });

  it('Handschlag: Namen kommen als hallo an, beiVerbindung erst danach', async () => {
    const { transport: host, code } = await hosten('HOSTNAME', Z);
    const ereignisse: string[] = [];
    host.beiNachricht(
      (_von, n) => n.art === 'hallo' && ereignisse.push(`hallo ${n.name} ${n.version}`),
    );
    host.beiVerbindung((_p, v) => ereignisse.push(`verb ${v}`));
    const gast = await beitreten(code.toLowerCase(), 'GAST', Z);
    const beiGast: string[] = [];
    gast.beiNachricht(
      (von, n) => n.art === 'hallo' && beiGast.push(`${von === host.ich} ${n.name}`),
    );
    await warte(30);
    expect(ereignisse).toEqual([`hallo GAST ${NETZ_VERSION}`, 'verb true']);
    expect(beiGast).toEqual(['true HOSTNAME']);
    host.schliessen();
    gast.schliessen();
  });

  it('Handschlag: falsche Version wird vom Host abgelehnt und getrennt', async () => {
    const { transport: host, code } = await hosten('H', Z);
    const verb: boolean[] = [];
    host.beiVerbindung((_p, v) => verb.push(v));
    const fremd = new FakePeer();
    await warte(5);
    const conn = fremd.connect(PEER_PRAEFIX + code);
    const antworten: unknown[] = [];
    let zu = false;
    conn.on('data', ((d: unknown) => antworten.push(d)) as never);
    conn.on('close', (() => (zu = true)) as never);
    conn.on('open', (() =>
      conn.send({ t: 'n', n: { art: 'hallo', version: '0.0', name: 'ALT' } })) as never);
    await warte(700);
    expect(antworten).toEqual([
      { t: 'n', von: host.ich, n: { art: 'abgelehnt', grund: 'version' } },
    ]);
    expect(zu).toBe(true);
    expect(verb).toEqual([]);
    expect(host.peers()).toEqual([]);
    host.schliessen();
  });

  it('Annahme-Rückruf des Hosts: voll und läuft lehnen ab, austauschbar, Name kommt an', async () => {
    const { transport: host, code } = await hosten('H', Z);
    const gefragt: string[] = [];
    host.annahme = (_peer, hallo) => (gefragt.push(hallo.name), 'voll');
    const voll = await beitreten(code, 'EINS', Z).catch((e: unknown) => e);
    expect(voll).toBeInstanceOf(NetzFehler);
    expect((voll as NetzFehler).grund).toBe('voll');
    expect((voll as NetzFehler).message).toBe('Das Match ist voll');
    host.annahme = () => 'laeuft';
    const laeuft = await beitreten(code, 'ZWEI', Z).catch((e: unknown) => e);
    expect((laeuft as NetzFehler).grund).toBe('laeuft');
    expect(host.peers()).toEqual([]);
    host.annahme = null;
    const gast = await beitreten(code, 'DREI', Z);
    expect(gefragt).toEqual(['EINS']);
    expect(host.peers()).toEqual([gast.ich]);
    host.schliessen();
    gast.schliessen();
  });

  it('beitreten: Ablehnung des Hosts wird zum NetzFehler mit Grund', async () => {
    const stumm = new FakePeer(`${PEER_PRAEFIX}VOLL2`);
    stumm.on('connection', ((c: {
      on: (a: string, f: () => void) => void;
      send: (d: unknown) => void;
    }) => c.on('data', () => c.send({ t: 'n', n: { art: 'abgelehnt', grund: 'voll' } }))) as never);
    await warte(5);
    const fehler = await beitreten('VOLL2', 'X', Z).catch((e: unknown) => e);
    expect(fehler).toBeInstanceOf(NetzFehler);
    expect((fehler as NetzFehler).grund).toBe('voll');
  });

  it('beitreten: Zeitüberschreitung und unbekannter Code', async () => {
    new FakePeer(`${PEER_PRAEFIX}STUMM`); // nimmt an, antwortet nie
    await warte(5);
    const t0 = Date.now();
    await expect(beitreten('STUMM', 'X', Z)).rejects.toMatchObject({
      grund: 'host-weg',
      typ: 'zeit:kein-angebot',
    });
    expect(Date.now() - t0).toBeGreaterThanOrEqual(Z.handschlagMs - 20);
    await expect(beitreten('ZZZZZ', 'X', Z)).rejects.toMatchObject({
      grund: 'host-weg',
      typ: 'peer-unavailable',
    });
    // nichts bleibt hängen: der gescheiterte Gast hat sich abgemeldet
    expect([...netz.peers.keys()].filter((k) => k.startsWith('gast-'))).toEqual([]);
  });

  it('Fällt der Host weg, meldet der Gast es und gibt nach 30 s (hier kurz) auf', async () => {
    const { transport: host, code } = await hosten('H', Z);
    const gast = await beitreten(code, 'G', Z);
    const verb: [string, boolean][] = [];
    gast.beiVerbindung((p, v) => verb.push([p, v]));
    await warte(20);
    verb.length = 0;
    host.schliessen();
    await warte(Z.wiederMs + 200);
    expect(verb).toEqual([[host.ich, false]]);
    expect(gast.peers()).toEqual([]);
    gast.schliessen();
  });

  it('Flut: der Host trennt den Gast, die anderen bleiben, er kommt nicht wieder herein', async () => {
    const { transport: host, code } = await hosten('H', Z);
    const boese = await beitreten(code, 'B', Z);
    const gut = await beitreten(code, 'G', Z);
    await warte(20);
    const abbrueche: string[] = [];
    host.beiNachricht((von, n) => n.art === 'abbruch' && abbrueche.push(von));
    const beiHost = schreibe(host);
    for (let i = 0; i < 2000; i++) boese.sende('alle', chat(i));
    await warte(200);
    expect(beiHost.chats.length).toBeLessThan(900);
    expect(abbrueche).toEqual([boese.ich]);
    expect(host.peers()).toEqual([gut.ich]);
    gut.sende('alle', chat(7));
    await warte(20);
    expect(beiHost.chats.at(-1)).toEqual([gut.ich, 7]);
    for (const t of [host, boese, gut]) t.schliessen();
  });

  it('weiterleiten: was der Host nicht durchlässt, sieht nur er; kaputte Drahtdaten stören nicht', async () => {
    const { transport: host, code } = await hosten('H', Z);
    const a = await beitreten(code, 'A', Z);
    const b = await beitreten(code, 'B', Z);
    await warte(20);
    const [beiHost, beiB] = [schreibe(host), schreibe(b)];
    host.weiterleiten = (_von, _an, n) => n.art === 'chat' && n.text !== '1';
    const roh = (a as unknown as { conn: { send(d: unknown): void } }).conn;
    for (const d of [null, 5, {}, { t: 'n' }, { t: 'n', n: null }, { t: 'n', n: 'x' }]) roh.send(d);
    a.sende('alle', chat(1));
    a.sende('alle', chat(2));
    await warte(20);
    expect(beiHost.chats.map(([, n]) => n)).toEqual([1, 2]);
    expect(beiB.chats.map(([, n]) => n)).toEqual([2]);
    for (const t of [host, a, b]) t.schliessen();
  });

  it('schliessen räumt auf: der Host sieht den Gast gehen', async () => {
    const { transport: host, code } = await hosten('H', Z);
    const gast = await beitreten(code, 'G', Z);
    const beiHost = schreibe(host);
    await warte(20);
    gast.schliessen();
    await warte(30);
    expect(beiHost.verb).toEqual([[gast.ich, false]]);
    host.schliessen();
    expect(netz.peers.size).toBe(0);
  });
});

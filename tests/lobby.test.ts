import { describe, expect, it } from 'vitest';
import { LobbyGast, LobbyHost, baueMatch, bereinigeName, startProblem } from '../src/net/lobby';
import { loopbackGast, loopbackHost } from '../src/net/loopbackHandschlag';
import { NETZ_VERSION } from '../src/net/protokoll';
import { LoopbackHub } from '../src/net/transport';
import { standardEinstellungen } from '../src/ui/einstellungen';

function aufbau(gaeste: number, bots = 3) {
  const hub = new LoopbackHub();
  const e = standardEinstellungen();
  e.bots = e.bots.slice(0, bots);
  const host = new LobbyHost(loopbackHost(hub.teilnehmer('h'), 'H'), 'ABCDE', e);
  const gast = Array.from(
    { length: gaeste },
    (_, i) => new LobbyGast(loopbackGast(hub.teilnehmer(`g${i + 1}`), '')),
  );
  const takte = (n = 6): void => {
    for (let i = 0; i < n; i++) hub.takt();
  };
  takte();
  return { hub, host, gast, takte };
}

describe('Lobby', () => {
  it('Gäste übernehmen Bot-Plätze und sehen denselben Zustand wie der Host', () => {
    const { host, gast } = aufbau(2);
    const z = host.zustand;
    expect(z.plaetze.map((p) => [p.art, p.peer])).toEqual([
      ['mensch', 'h'],
      ['mensch', 'g1'],
      ['mensch', 'g2'],
      ['bot', undefined],
    ]);
    expect(z.plaetze.map((p) => p.name)).toEqual(['SPIELER 1', 'SPIELER 2', 'SPIELER 3', 'BOT 3']);
    for (const g of gast) expect(g.zustand).toEqual(z);
    expect(gast[1]!.meinPlatz()?.tankId).toBe(2);
    // die Einstellungen führen die Bots aus den Plätzen
    expect(z.einstellungen.bots).toHaveLength(3);
  });

  it('ein neuer Gast bekommt bei vollen Bot-Plätzen einen neuen Platz, bei 8 Panzern ist Schluss', async () => {
    const { host, gast, takte, hub } = aufbau(4);
    expect(host.zustand.plaetze).toHaveLength(5);
    const mehr = Array.from(
      { length: 4 },
      (_, i) => new LobbyGast(loopbackGast(hub.teilnehmer(`x${i}`), '')),
    );
    takte();
    expect(host.zustand.plaetze).toHaveLength(8);
    expect(host.zustand.plaetze.every((p) => p.art === 'mensch')).toBe(true);
    expect(gast.length + mehr.length).toBe(8);
    const zuviel = loopbackGast(hub.teilnehmer('zuviel'), '');
    const fehler = zuviel.handschlag.catch((e: unknown) => e);
    takte();
    expect(await fehler).toMatchObject({ name: 'NetzFehler', grund: 'voll' });
    expect(host.zustand.plaetze).toHaveLength(8);
  });

  it('läuft das Match schon, wird ein neuer Gast abgelehnt; Wiederkehrer sind bei laufendem Match auch zu spät', async () => {
    const { hub, host, gast, takte } = aufbau(1);
    gast[0]!.wunsch({ bereit: true });
    takte();
    expect(host.start(3)).not.toBeNull();
    const spaet = loopbackGast(hub.teilnehmer('spaet'), 'SPÄT');
    const fehler = spaet.handschlag.catch((e: unknown) => e);
    takte();
    expect(await fehler).toMatchObject({ grund: 'laeuft' });
    expect(host.zustand.plaetze.some((p) => p.peer === 'spaet')).toBe(false);
  });

  it('der Annahme-Rückruf lässt sich austauschen (z. B. Wiedereinstieg nach dem Start)', async () => {
    const hub = new LoopbackHub();
    const t = loopbackHost(hub.teilnehmer('h'), 'H');
    t.annahme = (peer, hallo) => (hallo.name === 'NEIN' ? 'voll' : peer === 'x' ? 'laeuft' : null);
    const nein = loopbackGast(hub.teilnehmer('a'), 'NEIN');
    const x = loopbackGast(hub.teilnehmer('x'), 'X');
    const ja = loopbackGast(hub.teilnehmer('b'), 'JA');
    const fehler = [nein, x].map((g) => g.handschlag.catch((e: unknown) => e));
    for (let i = 0; i < 4; i++) hub.takt();
    expect(await fehler[0]).toMatchObject({ grund: 'voll' });
    expect(await fehler[1]).toMatchObject({ grund: 'laeuft' });
    await ja.handschlag;
    expect(t.peers()).toEqual(['b']);
  });

  it('der Name aus dem hallo steht im Platz; „SPIELER“ wird nummeriert', () => {
    const hub = new LoopbackHub();
    const host = new LobbyHost(
      loopbackHost(hub.teilnehmer('h'), 'H'),
      'ABCDE',
      standardEinstellungen(),
      'otto',
    );
    new LobbyGast(loopbackGast(hub.teilnehmer('g1'), 'anna'));
    new LobbyGast(loopbackGast(hub.teilnehmer('g2'), 'SPIELER'));
    for (let i = 0; i < 6; i++) hub.takt();
    expect(host.zustand.plaetze.slice(0, 3).map((p) => p.name)).toEqual([
      'OTTO',
      'ANNA',
      'SPIELER 1',
    ]);
  });

  it('falsche Version wird abgelehnt', () => {
    const { hub, host, takte } = aufbau(0);
    const fremd = hub.teilnehmer('alt');
    const erhalten: string[] = [];
    fremd.beiNachricht((_v, n) => erhalten.push(n.art === 'abgelehnt' ? n.grund : n.art));
    fremd.sende('h', { art: 'hallo', version: '0.0', name: 'X' });
    takte();
    expect(erhalten).toContain('version');
    expect(host.zustand.plaetze.some((p) => p.peer === 'alt')).toBe(false);
    expect(NETZ_VERSION).not.toBe('0.0');
  });

  it('Wünsche: Bereit, Team und Name; Einstellungen ändern setzt Bereit zurück', () => {
    const { host, gast, takte } = aufbau(2);
    gast[0]!.wunsch({ bereit: true, team: 2, name: 'anna lee!' });
    takte();
    expect(host.zustand.bereit).toEqual(['g1']);
    expect(host.zustand.plaetze[1]).toMatchObject({ team: 2, name: 'ANNA LEE' });
    expect(gast[1]!.zustand?.plaetze[1]?.name).toBe('ANNA LEE');
    host.einstellungenSetzen({ ...host.zustand.einstellungen, wind: false });
    expect(host.zustand.bereit).toEqual([]);
    expect(bereinigeName('  a  b ')).toBe('A B');
  });

  it('kaputte Wünsche ändern nichts, das Match startet trotzdem und bleibt bei allen gleich', () => {
    const { host, gast, takte } = aufbau(1);
    const vorher = structuredClone(host.zustand.plaetze[1]!);
    const kaputt: unknown[] = [
      null,
      'text',
      { team: 'abc' },
      { team: {} },
      { team: null },
      { team: Infinity },
      { name: 5 },
      { bereit: 'ja' },
    ];
    for (const w of kaputt) {
      gast[0]!.wunsch(w as Parameters<LobbyGast['wunsch']>[0]);
      expect(() => takte()).not.toThrow();
      expect(host.zustand.plaetze[1]).toEqual(vorher);
      expect(host.zustand.bereit).toEqual([]);
    }
    gast[0]!.wunsch({ team: 1, bereit: true });
    takte();
    const start = host.start(5)!;
    const a = baueMatch(start, 'h').match;
    const b = baueMatch(JSON.parse(JSON.stringify(start)) as typeof start, 'g1').match;
    expect(a.hash()).toBe(b.hash());
  });

  it('Online gibt es kein Training und keine „Alle Waffen“', () => {
    const { host } = aufbau(0);
    host.einstellungenSetzen({
      ...host.zustand.einstellungen,
      spielart: 'training',
      waffen: 'alle',
    });
    expect(host.zustand.einstellungen.spielart).toBe('normal');
    expect(host.zustand.einstellungen.waffen).toBe('eigen');
  });

  it('Start nur, wenn alle Gäste bereit sind; alle bauen dasselbe Match', () => {
    const { host, gast, takte } = aufbau(2);
    expect(host.startProblem()).toBe('nichtBereit');
    expect(host.start(7)).toBeNull();
    gast[0]!.wunsch({ bereit: true });
    takte();
    expect(host.startProblem()).toBe('nichtBereit');
    gast[1]!.wunsch({ bereit: true });
    takte();
    expect(host.startProblem()).toBeNull();
    const daten = host.start(12345)!;
    expect(daten.wurf).toBe(12345);
    takte();
    expect(gast[0]!.startDaten).toEqual(daten);
    expect(gast[1]!.startDaten).toEqual(daten);

    const bei = ['h', 'g1', 'g2'].map((p, i) =>
      baueMatch(i === 0 ? daten : gast[i - 1]!.startDaten!, p),
    );
    expect(new Set(bei.map((b) => b.match.hash())).size).toBe(1);
    expect(bei.map((b) => b.lokal)).toEqual([0, 1, 2]);
    expect(bei[1]!.steuerer.map((s) => s.art)).toEqual(['fern', 'lokal', 'fern', 'bot']);
    expect(bei[0]!.steuerer[3]).toMatchObject({ art: 'bot', stufe: 'mittel' });
    expect(bei[2]!.namen.get(1)).toBe('SPIELER 2');
    expect(bei[0]!.match.world.tanks).toHaveLength(4);
    // später kommt keiner mehr rein
    expect(host.start()).toBeNull();
  });

  it('geht ein Gast, wird sein Platz wieder ein Bot', () => {
    const { host, gast, hub, takte } = aufbau(2);
    gast[0]!.wunsch({ bereit: true });
    takte();
    hub.trennen('g1');
    takte();
    expect(host.zustand.plaetze[1]).toMatchObject({ art: 'bot', stufe: 'mittel', name: 'BOT 1' });
    expect(host.zustand.plaetze[1]!.peer).toBeUndefined();
    expect(host.zustand.bereit).toEqual([]);
    expect(gast[1]!.zustand?.plaetze[1]?.art).toBe('bot');
  });

  it('Host: Bots dazu, Bots weg, Teams; ohne Gegner-Team kein Start', () => {
    const { host } = aufbau(0, 1);
    expect(host.zustand.plaetze).toHaveLength(2);
    host.teamSetzen(1, 0);
    expect(startProblem(host.zustand, 'h')).toBe('keinGegner');
    host.teamSetzen(1, 1);
    host.botDazu();
    expect(host.zustand.plaetze).toHaveLength(3);
    host.stufeSetzen(2, 'schwer');
    expect(host.zustand.einstellungen.bots[1]).toEqual({ team: 1, stufe: 'schwer' });
    host.botWeg(1);
    expect(host.zustand.plaetze.map((p) => p.tankId)).toEqual([0, 1]);
    host.botWeg(1);
    expect(host.zustand.plaetze).toHaveLength(2);
  });
});

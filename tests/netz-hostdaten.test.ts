import { describe, expect, it } from 'vitest';
import { FLUT_JE_SEKUNDE, FLUT_VORRAT, Flutbremse } from '../src/net/flutbremse';
import { pruefeGrund, pruefeLobby, pruefeStart, standPasst } from '../src/net/hostDaten';
import { LobbyGast, LobbyHost, baueMatch } from '../src/net/lobby';
import { loopbackGast, loopbackHost } from '../src/net/loopbackHandschlag';
import type { LobbyZustand, StartDaten } from '../src/net/protokoll';
import { LoopbackHub } from '../src/net/transport';
import { MAPS, mapCode } from '../src/sim/maps';
import { saveMatch } from '../src/sim/save';
import { MIN_POOL } from '../src/sim/vorrat';
import { standardEinstellungen, type Einstellungen } from '../src/ui/einstellungen';

const kopie = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

/** Echte Lobby mit Host und Gast; der Host benutzt alles, was es an Angaben gibt. */
function lobby(anders: Partial<Einstellungen> = {}): {
  host: LobbyHost;
  gast: LobbyGast;
  hub: LoopbackHub;
  sende: (n: unknown) => void;
} {
  const hub = new LoopbackHub();
  const h = loopbackHost(hub.teilnehmer('H'), 'ÄÖ-1');
  const host = new LobbyHost(
    h,
    'ABCDE',
    { ...standardEinstellungen(), ...anders },
    'ÄÖ-1',
    { chassis: 1, ketten: 1, waffe: 1 },
    undefined,
    Array.from({ length: MIN_POOL }, (_, i) => i),
  );
  const gast = new LobbyGast(loopbackGast(hub.teilnehmer('G'), 'SPIELER'));
  for (let i = 0; i < 10; i++) hub.takt();
  return {
    host,
    gast,
    hub,
    sende: (n) => {
      h.sende('G', n as never);
      for (let i = 0; i < 5; i++) hub.takt();
    },
  };
}

function gestartet(anders: Partial<Einstellungen> = {}): {
  daten: StartDaten;
  zustand: LobbyZustand;
} {
  const l = lobby(anders);
  l.gast.wunsch({ bereit: true });
  for (let i = 0; i < 5; i++) l.hub.takt();
  const daten = l.host.start(123)!;
  expect(daten).not.toBeNull();
  return { daten: kopie(daten), zustand: kopie(l.host.zustand) };
}

describe('Daten vom Host', () => {
  it('echte Daten kommen unverändert heraus', () => {
    const faelle: Partial<Einstellungen>[] = [
      {},
      { spielart: 'juggernaut', umgebung: 'nacht', lavaAb: 5, bumper: true, portale: true },
      { modus: 'ffa', mapArt: 'code', mapCode: mapCode({ params: MAPS[2]!.params, seed: 9 }) },
      { spielart: 'training', waffen: 'alle' },
    ];
    for (const f of faelle) {
      const { daten, zustand } = gestartet(f);
      expect(pruefeStart(daten, 'G')).toEqual(daten);
      expect(pruefeLobby(zustand)).toEqual(zustand);
    }
  });

  it('kaputte Startdaten und Lobbys werden abgelehnt', () => {
    const { daten, zustand } = gestartet();
    const start = (f: (d: Record<string, never> & StartDaten) => void): unknown => {
      const d = kopie(daten);
      f(d as never);
      return pruefeStart(d, 'G');
    };
    expect(pruefeStart(null, 'G')).toBeNull();
    expect(pruefeStart(daten, 'X')).toBeNull();
    expect(start((d) => (d.wurf = 0.5))).toBeNull();
    expect(start((d) => (d.plaetze = []))).toBeNull();
    expect(start((d) => (d.plaetze[1]!.team = 'x' as never))).toBeNull();
    expect(start((d) => (d.plaetze[1]!.tankId = 7))).toBeNull();
    expect(start((d) => (d.plaetze[1] = null as never))).toBeNull();
    expect(start((d) => d.plaetze.forEach((p) => (p.team = 0)))).toBeNull();
    expect(start((d) => (d.einstellungen = 5 as never))).toBeNull();
    expect(pruefeLobby({ ...zustand, plaetze: Array(500).fill(zustand.plaetze[0]) })).toBeNull();
    expect(pruefeLobby({ ...zustand, bereit: null })).toBeNull();
    expect(pruefeGrund({})).toBe('eingabe');
    expect(pruefeGrund('voll')).toBe('voll');
  });

  it('der Gast behält die alte Lobby und lehnt einen kaputten Start ab', () => {
    const l = lobby();
    const vorher = l.gast.zustand;
    expect(vorher).not.toBeNull();
    l.sende({ art: 'lobby', lobby: { plaetze: 3 } });
    expect(l.gast.zustand).toBe(vorher);
    let starts = 0;
    l.gast.beiStart(() => starts++);
    l.sende({ art: 'start', start: { wurf: 1, plaetze: [], einstellungen: {} } });
    expect(starts).toBe(0);
    expect(l.gast.abgelehnt).toBe('eingabe');
  });

  it('Spielstand: ein echter passt, fremde Regeln, Größen und Panzer nicht', () => {
    const { match } = baueMatch(gestartet().daten, 'G');
    const stand = kopie(saveMatch(match));
    expect(standPasst(stand, match)).toBe(true);
    const falsch = (f: (s: typeof stand) => void): boolean => {
      const s = kopie(stand);
      f(s);
      return standPasst(s, match);
    };
    expect(standPasst(null, match)).toBe(false);
    expect(falsch((s) => (s.match.windMax = 9999))).toBe(false);
    expect(falsch((s) => (s.world.terrain.width = 1e9))).toBe(false);
    expect(falsch((s) => (s.world.terrain.mask[1] = -5))).toBe(false);
    expect(falsch((s) => s.world.tanks.pop())).toBe(false);
    expect(falsch((s) => (s.world.wind = Infinity))).toBe(false);
  });
});

describe('Flutbremse', () => {
  it('lässt normales Tempo durch, stoppt eine Flut und erholt sich', () => {
    let t = 0;
    const b = new Flutbremse(() => t);
    for (let i = 0; i < 6000; i++, t += 1000 / 70) expect(b.erlaubt()).toBe(true);
    let durch = 0;
    for (let i = 0; i < 5000; i++) if (b.erlaubt()) durch++;
    expect(durch).toBeLessThanOrEqual(FLUT_VORRAT);
    expect(b.erlaubt()).toBe(false);
    t += 1000;
    expect(b.erlaubt()).toBe(true);
    expect(FLUT_JE_SEKUNDE).toBeGreaterThan(140);
  });
});

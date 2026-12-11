import { afterEach, describe, expect, it, vi } from 'vitest';
import { GARAGE_TEXTE } from '../src/i18n/garage';
import { LobbyGast, LobbyHost, baueMatch } from '../src/net/lobby';
import { loopbackGast, loopbackHost } from '../src/net/loopbackHandschlag';
import { LoopbackHub } from '../src/net/transport';
import { setzeProfil } from '../src/profil/aktuell';
import { ladeProfil, neuesProfil } from '../src/profil/profil';
import {
  AUSSEHEN_ANZAHL,
  RUMPF_FARBEN,
  bereinigeAussehen,
  botAussehen,
  istStandardAussehen,
  standardAussehen,
} from '../src/render/aussehen';
import { garageLayout } from '../src/render/garage';
import { Kettenspur } from '../src/render/kettenspur';
import { ROHR_FORMEN, RUMPF_FORMEN } from '../src/render/panzerFormen';
import { zeichnePanzer, type PanzerAnsicht } from '../src/render/tank';
import { Garage } from '../src/ui/garage';
import { standardEinstellungen } from '../src/ui/einstellungen';

afterEach(() => vi.unstubAllGlobals());

function speicher(): Map<string, string> {
  const m = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
  });
  // das gemeinsame Profil der App neu beginnen (sonst bleibt es von einem anderen Test)
  setzeProfil(neuesProfil());
  m.clear();
  return m;
}

describe('Aussehen', () => {
  it('Listen, Namen und Formen passen zusammen', () => {
    expect(GARAGE_TEXTE.farben).toHaveLength(AUSSEHEN_ANZAHL.farbe);
    expect(RUMPF_FARBEN).toHaveLength(AUSSEHEN_ANZAHL.farbe);
    expect(GARAGE_TEXTE.rumpf).toHaveLength(AUSSEHEN_ANZAHL.rumpf);
    expect(RUMPF_FORMEN).toHaveLength(AUSSEHEN_ANZAHL.rumpf);
    expect(GARAGE_TEXTE.rohr).toHaveLength(AUSSEHEN_ANZAHL.rohr);
    expect(ROHR_FORMEN).toHaveLength(AUSSEHEN_ANZAHL.rohr);
    expect(GARAGE_TEXTE.spur).toHaveLength(AUSSEHEN_ANZAHL.spur);
  });

  it('bereinigen begrenzt auf gültige Indizes', () => {
    expect(bereinigeAussehen(null)).toEqual(standardAussehen());
    expect(bereinigeAussehen({ farbe: 3, rumpf: 99, rohr: -1, spur: 1.5 })).toEqual({
      farbe: 3,
      rumpf: 0,
      rohr: 0,
      spur: 0,
    });
    expect(bereinigeAussehen({ farbe: 'x', spur: 3 })).toEqual({ ...standardAussehen(), spur: 3 });
    expect(istStandardAussehen(undefined)).toBe(true);
  });

  it('Bots: erster Panzer Standard, alle in der Teamfarbe, ohne Spur', () => {
    expect(botAussehen(0)).toEqual(standardAussehen());
    for (let id = 0; id < 8; id++) {
      const a = botAussehen(id);
      expect(a.farbe).toBe(0);
      expect(a.spur).toBe(0);
      expect(bereinigeAussehen(a)).toEqual(a);
    }
  });
});

/** Zeichenaufrufe eines Panzers mitschreiben. */
function aufruf(a: PanzerAnsicht): string {
  const log: string[] = [];
  const c = new Proxy(
    {},
    {
      get:
        (_, name: string) =>
        (...args: unknown[]) =>
          void log.push(`${name}(${args.join(',')})`),
      set: (_, name: string, v: unknown) => {
        log.push(`${name}=${String(v)}`);
        return true;
      },
    },
  ) as unknown as CanvasRenderingContext2D;
  zeichnePanzer(c, a);
  return log.join('\n');
}

describe('Panzer zeichnen', () => {
  const basis: PanzerAnsicht = {
    x: 100,
    y: 200,
    neigung: 0.1,
    rohrWinkel: 1,
    seite: 'enemy',
    blick: -1,
  };
  it('Standardaussehen und fehlendes Aussehen zeichnen gleich', () => {
    expect(aufruf({ ...basis, aussehen: standardAussehen() })).toBe(aufruf(basis));
  });
  it('andere Formen und Farben zeichnen anders, ungültige Indizes stürzen nicht ab', () => {
    const std = aufruf(basis);
    for (const f of ['farbe', 'rumpf', 'rohr'] as const) {
      expect(aufruf({ ...basis, aussehen: { ...standardAussehen(), [f]: 1 } })).not.toBe(std);
    }
    expect(() =>
      aufruf({ ...basis, aussehen: { farbe: 99, rumpf: 99, rohr: 99, spur: 99 } }),
    ).not.toThrow();
  });
});

describe('Kettenspur', () => {
  const a = (x: number, y: number, spur = 1): PanzerAnsicht => ({
    x,
    y,
    neigung: 0,
    rohrWinkel: 0,
    seite: 'self',
    blick: 1,
    aussehen: { ...standardAussehen(), spur },
  });
  function marken(k: Kettenspur, t: number): number {
    let n = 0;
    const c = new Proxy({}, { get: () => () => void 0, set: () => true });
    const zaehler = new Proxy(c, {
      get: (_, name) => (name === 'arc' || name === 'lineTo' ? () => void n++ : () => void 0),
      set: () => true,
    });
    k.zeichne(zaehler as unknown as CanvasRenderingContext2D, t);
    return n;
  }
  it('Fahren setzt Marken, Stehen und Fallen nicht, sie verblassen', () => {
    const k = new Kettenspur();
    k.aufnehmen(0, a(100, 300), 0);
    expect(marken(k, 0)).toBe(0);
    for (let i = 1; i <= 5; i++) k.aufnehmen(0, a(100 + i * 6, 300), i * 16);
    expect(marken(k, 100)).toBeGreaterThanOrEqual(5);
    // senkrecht fallen: keine neuen Marken
    k.aufnehmen(0, a(130, 340), 200);
    k.aufnehmen(0, a(131, 380), 216);
    expect(marken(k, 300)).toBe(marken(k, 300));
    expect(marken(k, 100000)).toBe(0);
  });
  it('ohne Spur (0) keine Marken', () => {
    const k = new Kettenspur();
    for (let i = 0; i < 6; i++) k.aufnehmen(0, a(100 + i * 6, 300, 0), i * 16);
    expect(marken(k, 50)).toBe(0);
  });
});

describe('Garage', () => {
  it('Durchschalten reihum, Pfeiltasten, Speichern ins Profil', () => {
    const m = speicher();
    const g = new Garage();
    expect(g.aussehen).toEqual(standardAussehen());
    g.taste('ArrowRight');
    expect(g.aussehen.farbe).toBe(1);
    g.taste('ArrowLeft');
    g.taste('ArrowLeft');
    expect(g.aussehen.farbe).toBe(AUSSEHEN_ANZAHL.farbe - 1);
    g.taste('ArrowDown');
    g.taste('ArrowRight');
    expect(g.aussehen.rumpf).toBe(1);
    g.taste('ArrowUp');
    g.taste('ArrowUp');
    g.taste('ArrowRight');
    expect(g.aussehen.spur).toBe(1);
    expect(m.size).toBe(1);
    expect(ladeProfil().aussehen).toEqual(g.aussehen);
    expect(new Garage().aussehen).toEqual(g.aussehen);
    expect(g.taste('Escape')).toBe('zurueck');
  });

  it('Mausknöpfe schalten die richtige Zeile und gibt es für alle vier', () => {
    speicher();
    const g = new Garage();
    const ids = g.knoepfe().map((k) => k.id);
    expect(ids).toEqual([
      'farbe:-',
      'farbe:+',
      'rumpf:-',
      'rumpf:+',
      'rohr:-',
      'rohr:+',
      'spur:-',
      'spur:+',
      'zurueck',
    ]);
    g.klick('rohr:+');
    g.klick('rohr:+');
    g.klick('spur:-');
    expect(g.aussehen).toEqual({ farbe: 0, rumpf: 0, rohr: 2, spur: AUSSEHEN_ANZAHL.spur - 1 });
    expect(g.klick('zurueck')).toBe('zurueck');
    expect(garageLayout(g.aussehen).zeilen.map((z) => z.wert)).toEqual([
      GARAGE_TEXTE.farben[0],
      GARAGE_TEXTE.rumpf[0],
      GARAGE_TEXTE.rohr[2],
      GARAGE_TEXTE.spur[3],
    ]);
  });

  it('kaputtes gespeichertes Aussehen wird begrenzt', () => {
    expect(new Garage({ farbe: 50, rumpf: 2, rohr: 0, spur: 0 }).aussehen.farbe).toBe(0);
  });
});

describe('Aussehen online', () => {
  function aufbau(a1?: object) {
    const hub = new LoopbackHub();
    const e = standardEinstellungen();
    e.bots = e.bots.slice(0, 2);
    const host = new LobbyHost(loopbackHost(hub.teilnehmer('h'), 'H'), 'ABCDE', e, 'H', undefined, {
      farbe: 4,
      rumpf: 1,
      rohr: 0,
      spur: 2,
    });
    const gast = new LobbyGast(
      loopbackGast(hub.teilnehmer('g1'), ''),
      undefined,
      a1 ? (a1 as never) : standardAussehen(),
    );
    for (let i = 0; i < 8; i++) hub.takt();
    const takte = (): void => {
      for (let i = 0; i < 6; i++) hub.takt();
    };
    return { host, gast, takte };
  }

  it('Der Gast schickt sein Aussehen, der Host übernimmt es und begrenzt es', () => {
    const { host, gast, takte } = aufbau({ farbe: 2, rumpf: 3, rohr: 1, spur: 3 });
    expect(host.zustand.plaetze[0]!.aussehen).toEqual({ farbe: 4, rumpf: 1, rohr: 0, spur: 2 });
    expect(host.zustand.plaetze[1]!.aussehen).toEqual({ farbe: 2, rumpf: 3, rohr: 1, spur: 3 });
    expect(host.zustand.plaetze[2]!.aussehen).toBeUndefined();
    expect(gast.zustand).toEqual(host.zustand);
    // ein böser Gast mit ungültigen Werten
    gast.wunsch({ aussehen: { farbe: 99, rumpf: 2, rohr: -3, spur: 1 } });
    takte();
    expect(host.zustand.plaetze[1]!.aussehen).toEqual({ farbe: 0, rumpf: 2, rohr: 0, spur: 1 });
  });

  it('Standardaussehen bleibt ohne Eintrag im Platz', () => {
    const { host } = aufbau();
    expect(host.zustand.plaetze[1]!.aussehen).toBeUndefined();
  });

  it('baueMatch: Menschen mit ihrem Aussehen, Bots nach id, ungültiges begrenzt', () => {
    const { host, gast, takte } = aufbau({ farbe: 2, rumpf: 3, rohr: 1, spur: 3 });
    gast.wunsch({ bereit: true });
    takte();
    host.zustand.plaetze[1]!.aussehen = { farbe: 77, rumpf: 3, rohr: 1, spur: 3 };
    const start = host.start(5)!;
    const o = baueMatch(start, 'h');
    expect(o.aussehen.get(0)).toEqual({ farbe: 4, rumpf: 1, rohr: 0, spur: 2 });
    expect(o.aussehen.get(1)).toEqual({ farbe: 0, rumpf: 3, rohr: 1, spur: 3 });
    expect(o.aussehen.get(2)).toEqual(botAussehen(2));
    // das Aussehen ändert das Match nicht
    const ohne = structuredClone(start);
    for (const p of ohne.plaetze) delete p.aussehen;
    expect(baueMatch(ohne, 'h').match.world.tanks.map((t) => [t.x, t.y])).toEqual(
      o.match.world.tanks.map((t) => [t.x, t.y]),
    );
  });
});

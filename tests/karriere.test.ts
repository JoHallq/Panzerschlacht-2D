import { describe, expect, it } from 'vitest';
import {
  GEBIETE,
  MISSIONEN,
  MISSIONEN_JE_GEBIET,
  MUENZEN_JE_STERN,
  STERNE_FUER_GEBIET,
  missionenImGebiet,
  type Mission,
} from '../src/karriere/missionen';
import {
  gebietOffen,
  laufAusMatch,
  missionOffen,
  muenzenFuer,
  naechsteMission,
  sterneBerechnen,
  sterneImGebiet,
  verbucheMission,
  type MissionsLauf,
} from '../src/karriere/sterne';
import { Tutorial, WIND_DAUER, type TutorialStand } from '../src/karriere/tutorial';
import { bereinigeProfil, neuesProfil } from '../src/profil/profil';
import { matchAus, bereinigen } from '../src/ui/einstellungen';
import { KARRIERE_TEXTE } from '../src/i18n/karriere';
import { codeZuProfil, profilZuCode } from '../src/profil/code';

const lauf = (o: Partial<MissionsLauf> = {}): MissionsLauf => ({
  gewonnen: true,
  lebenAnteil: 1,
  runden: 99,
  ...o,
});
const normal = MISSIONEN.find((m) => m.einstellungen.spielart === 'normal')!;
const punkte = MISSIONEN.find((m) => m.einstellungen.spielart === 'punkte')!;

describe('Karriere: Missionsdaten', () => {
  it('5 Gebiete mit je 6 Missionen (5 + Boss), ids eindeutig, erste Mission ist das Tutorial', () => {
    expect(GEBIETE).toHaveLength(5);
    for (let g = 0; g < 5; g++) expect(missionenImGebiet(g)).toHaveLength(MISSIONEN_JE_GEBIET);
    expect(new Set(MISSIONEN.map((m) => m.id)).size).toBe(MISSIONEN.length);
    expect(MISSIONEN.filter((m) => m.tutorial).map((m) => m.id)).toEqual([MISSIONEN[0]!.id]);
    for (const m of MISSIONEN) {
      expect(m.name.length).toBeGreaterThan(0);
      expect(m.text.length).toBeGreaterThan(20);
      expect(m.id).toMatch(/^[a-z0-9-]{1,32}$/);
    }
  });

  it('Einstellungen sind bereinigt, spielbar und die Ziele sinnvoll', () => {
    for (const m of MISSIONEN) {
      const e = m.einstellungen;
      expect(bereinigen(structuredClone(e)), m.id).toEqual(e);
      expect(e.mapArt).toBe('karte');
      expect(e.bots.length).toBeGreaterThan(0);
      // mindestens ein Gegner (Bot in einem anderen Team als der Mensch)
      const gegner = e.modus === 'ffa' ? e.bots.length : e.bots.filter((b) => b.team !== 0).length;
      expect(gegner, m.id).toBeGreaterThan(0);
      // das Ziel für 3 Sterne liegt im Rundenlimit
      expect(m.runden3, m.id).toBeGreaterThanOrEqual(3);
      expect(m.runden3, m.id).toBeLessThanOrEqual(e.runden);
      expect(e.rundenLimit || e.spielart !== 'normal', m.id).toBe(true);
    }
  });

  it('jede Mission lässt sich als Match starten und ein paar Sekunden spielen', () => {
    for (const m of MISSIONEN) {
      const match = matchAus(m.einstellungen, 1);
      expect(match.world.tanks.length).toBe(m.einstellungen.bots.length + 1);
      for (let i = 0; i < 120; i++) match.step([]);
    }
  });

  it('Tutorial: 1 gegen 1 gegen einen leichten Bot ohne Wind', () => {
    const e = MISSIONEN[0]!.einstellungen;
    expect(e.bots).toEqual([{ team: 1, stufe: 'leicht' }]);
    expect(e.wind).toBe(false);
  });

  it('Gebiete werden schwerer: Münzen steigen, die mittlere Bot-Stufe auch', () => {
    const faktoren = GEBIETE.map((g) => g.muenzenFaktor10);
    expect([...faktoren].sort((a, b) => a - b)).toEqual(faktoren);
    const stufen = ['leicht', 'mittel', 'schwer', 'unmoeglich'];
    const mittel = (g: number): number => {
      const bots = missionenImGebiet(g).flatMap((m) => m.einstellungen.bots);
      return bots.reduce((s, b) => s + stufen.indexOf(b.stufe), 0) / bots.length;
    };
    expect(mittel(0)).toBeLessThan(mittel(1));
    expect(mittel(1)).toBeLessThan(mittel(2));
  });

  it('alle Texte der Karte existieren', () => {
    expect(KARRIERE_TEXTE.gesperrt(8)).toBe('8 ★ NÖTIG');
  });
});

describe('Karriere: Sterne', () => {
  it('verloren 0, gewonnen 1, mit halben Leben 2, schnell 3', () => {
    expect(sterneBerechnen(normal, lauf({ gewonnen: false, runden: 1 }))).toBe(0);
    expect(sterneBerechnen(normal, lauf({ lebenAnteil: 0.49 }))).toBe(1);
    expect(sterneBerechnen(normal, lauf({ lebenAnteil: 0.5 }))).toBe(2);
    expect(sterneBerechnen(normal, lauf({ lebenAnteil: 0.1, runden: normal.runden3 }))).toBe(3);
    expect(sterneBerechnen(normal, lauf({ lebenAnteil: 1, runden: normal.runden3 + 1 }))).toBe(2);
  });

  it('Punkte-Modus: der Vorsprung zählt statt Leben und Runden', () => {
    const p = (eigene: number, beste: number): MissionsLauf =>
      lauf({ runden: 1, punkte: { eigene, beste } });
    expect(sterneBerechnen(punkte, p(100, 100))).toBe(1);
    expect(sterneBerechnen(punkte, p(150, 100))).toBe(2);
    expect(sterneBerechnen(punkte, p(200, 100))).toBe(3);
    expect(sterneBerechnen(punkte, p(10, 0))).toBe(3);
  });

  it('Lauf aus dem Match: aufgegeben und laufendes Match zählen nicht als gewonnen', () => {
    const match = matchAus(normal.einstellungen, 1);
    expect(laufAusMatch(match, 0, false).gewonnen).toBe(false);
    expect(laufAusMatch(match, 0, true).gewonnen).toBe(false);
    expect(laufAusMatch(match, 0, false).lebenAnteil).toBe(1);
  });
});

describe('Karriere: Münzen und Profil', () => {
  it('Münzen nur beim ersten Erreichen eines Sterns', () => {
    const p = neuesProfil();
    const m = MISSIONEN[0]!;
    const a = verbucheMission(p, m, lauf({ lebenAnteil: 0.2 }));
    expect(a).toMatchObject({ sterne: 1, vorher: 0, muenzen: MUENZEN_JE_STERN[0] });
    expect(p.karriere[m.id]).toBe(1);
    // gleich oft wiederholt: nichts mehr
    expect(verbucheMission(p, m, lauf({ lebenAnteil: 0.2 })).muenzen).toBe(0);
    // schlechter gespielt: nichts, bester Wert bleibt
    expect(verbucheMission(p, m, lauf({ gewonnen: false })).muenzen).toBe(0);
    expect(p.karriere[m.id]).toBe(1);
    // jetzt 3 Sterne: nur Stern 2 und 3 neu
    const b = verbucheMission(p, m, lauf({ runden: 1 }));
    expect(b.muenzen).toBe(MUENZEN_JE_STERN[1] + MUENZEN_JE_STERN[2]);
    expect(p.karriere[m.id]).toBe(3);
    expect(p.muenzen).toBe(MUENZEN_JE_STERN[0] + b.muenzen);
  });

  it('Münzen steigen mit dem Gebiet', () => {
    const eis = missionenImGebiet(1)[0]!;
    const vulkan = missionenImGebiet(2)[0]!;
    expect(muenzenFuer(missionenImGebiet(0)[0]!, 0, 3)).toBe(100);
    expect(muenzenFuer(eis, 0, 1)).toBe(30);
    expect(muenzenFuer(vulkan, 0, 3)).toBe(200);
  });

  it('Profil-Feld karriere wird bereinigt und überlebt den Export-Code', () => {
    expect(neuesProfil().karriere).toEqual({});
    const p = bereinigeProfil({
      karriere: {
        'wueste-1': 3,
        'eis-2': 9,
        'Böse Id': 2,
        'vulkan-1': -1,
        x: 'a',
        'wueste-2': 2.5,
      },
    });
    expect(p.karriere).toEqual({ 'wueste-1': 3 });
    expect(bereinigeProfil({ karriere: [1, 2] }).karriere).toEqual({});
    expect(bereinigeProfil({ karriere: 'x' }).karriere).toEqual({});
    p.karriere['eis-1'] = 2;
    expect(codeZuProfil(profilZuCode(p))?.karriere).toEqual({ 'wueste-1': 3, 'eis-1': 2 });
  });
});

describe('Karriere: Freischaltung', () => {
  const sterne = (p: ReturnType<typeof neuesProfil>, g: number, je: number[]): void => {
    missionenImGebiet(g).forEach((m, i) => (p.karriere[m.id] = je[i] ?? 0));
  };

  it('am Anfang nur die erste Mission des ersten Gebiets', () => {
    const p = neuesProfil();
    expect(MISSIONEN.filter((m) => missionOffen(p, m)).map((m) => m.id)).toEqual([
      MISSIONEN[0]!.id,
    ]);
    expect(naechsteMission(p).id).toBe(MISSIONEN[0]!.id);
  });

  it('jede weitere Mission nach mindestens 1 Stern in der vorigen', () => {
    const p = neuesProfil();
    const w = missionenImGebiet(0);
    p.karriere[w[0]!.id] = 1;
    expect(missionOffen(p, w[1]!)).toBe(true);
    expect(missionOffen(p, w[2]!)).toBe(false);
    // eine spätere Mission mit Sternen öffnet die frühere Lücke nicht
    p.karriere[w[3]!.id] = 3;
    expect(missionOffen(p, w[2]!)).toBe(false);
    expect(naechsteMission(p).id).toBe(w[1]!.id);
  });

  it('ein Gebiet öffnet sich mit 8 Sternen im vorigen', () => {
    const p = neuesProfil();
    expect(gebietOffen(p, 0)).toBe(true);
    expect(gebietOffen(p, 1)).toBe(false);
    sterne(p, 0, [3, 3, 1]);
    expect(sterneImGebiet(p, 0)).toBe(STERNE_FUER_GEBIET - 1);
    expect(gebietOffen(p, 1)).toBe(false);
    sterne(p, 0, [3, 3, 2]);
    expect(gebietOffen(p, 1)).toBe(true);
    expect(gebietOffen(p, 2)).toBe(false);
    const eis = missionenImGebiet(1);
    expect(missionOffen(p, eis[0]!)).toBe(true);
    expect(missionOffen(p, eis[1]!)).toBe(false);
  });

  it('alles auf 3 Sternen: die nächste Mission ist die letzte', () => {
    const p = neuesProfil();
    for (const m of MISSIONEN as readonly Mission[]) p.karriere[m.id] = 3;
    expect(naechsteMission(p).id).toBe(MISSIONEN[MISSIONEN.length - 1]!.id);
  });
});

describe('Karriere: Tutorial', () => {
  const stand = (o: Partial<TutorialStand> = {}): TutorialStand => ({
    winkel: 52,
    kraft: 70,
    x: 200,
    waffe: 0,
    schuesse: 0,
    tick: 0,
    ichDran: true,
    ...o,
  });

  it('läuft die Schritte der Reihe nach durch, wenn der Spieler sie macht', () => {
    const t = new Tutorial();
    expect(t.schritt()).toBe('zielen');
    t.aktualisiere(stand());
    expect(t.schritt()).toBe('zielen');
    t.aktualisiere(stand({ winkel: 53 }));
    expect(t.schritt()).toBe('zielen');
    t.aktualisiere(stand({ winkel: 60 }));
    expect(t.schritt()).toBe('kraft');
    // Kraft zählt ab dem Zeitpunkt, an dem der Schritt dran ist
    t.aktualisiere(stand({ winkel: 60, kraft: 70 }));
    t.aktualisiere(stand({ winkel: 60, kraft: 80 }));
    expect(t.schritt()).toBe('feuer');
    t.aktualisiere(stand({ winkel: 60, kraft: 80, schuesse: 1 }));
    expect(t.schritt()).toBe('waffe');
    t.aktualisiere(stand({ schuesse: 1 }));
    t.aktualisiere(stand({ schuesse: 1, waffe: 3 }));
    expect(t.schritt()).toBe('fahren');
    t.aktualisiere(stand({ schuesse: 1, waffe: 3 }));
    t.aktualisiere(stand({ schuesse: 1, waffe: 3, x: 230 }));
    expect(t.schritt()).toBe('wind');
    t.aktualisiere(stand({ schuesse: 1, waffe: 3, x: 230, tick: 100 }));
    expect(t.schritt()).toBe('wind');
    t.aktualisiere(stand({ schuesse: 1, waffe: 3, x: 230, tick: 100 + WIND_DAUER }));
    expect(t.schritt()).toBeNull();
    expect(t.erledigt()).toBe(6);
  });

  it('Eingabe außerhalb des eigenen Zugs zählt nicht; Schießen davor überspringt Feuer', () => {
    const t = new Tutorial();
    t.aktualisiere(stand());
    t.aktualisiere(stand({ winkel: 90, ichDran: false }));
    expect(t.schritt()).toBe('zielen');
    // der Spieler schießt einfach drauflos: Zielen und Kraft zählen, Feuer ist schon gemacht
    t.aktualisiere(stand({ winkel: 90 }));
    t.aktualisiere(stand({ winkel: 90, kraft: 40, schuesse: 1 }));
    expect(t.schritt()).toBe('waffe');
  });

  it('der Wind-Hinweis verschwindet auch mit dem nächsten Schuss', () => {
    const t = new Tutorial();
    t.aktualisiere(stand());
    t.aktualisiere(stand({ winkel: 80 }));
    t.aktualisiere(stand({ winkel: 80 }));
    t.aktualisiere(stand({ winkel: 80, kraft: 40, schuesse: 1 }));
    t.aktualisiere(stand({ winkel: 80, kraft: 40, schuesse: 1 }));
    t.aktualisiere(stand({ winkel: 80, kraft: 40, schuesse: 1, waffe: 2 }));
    t.aktualisiere(stand({ winkel: 80, kraft: 40, schuesse: 1, waffe: 2 }));
    t.aktualisiere(stand({ winkel: 80, kraft: 40, schuesse: 1, waffe: 2, x: 300 }));
    expect(t.schritt()).toBe('wind');
    t.aktualisiere(stand({ winkel: 80, kraft: 40, schuesse: 1, waffe: 2, x: 300 }));
    t.aktualisiere(stand({ winkel: 80, kraft: 40, schuesse: 2, waffe: 2, x: 300 }));
    expect(t.schritt()).toBeNull();
  });
});

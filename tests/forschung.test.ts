import { describe, expect, it } from 'vitest';
import { berechneFortschritt, verbuche, xpProzent } from '../src/app/fortschritt';
import { Statistik } from '../src/app/statistik';
import { LobbyGast, LobbyHost } from '../src/net/lobby';
import { baueMatch } from '../src/net/lobbyMatch';
import { loopbackGast, loopbackHost } from '../src/net/loopbackHandschlag';
import { LoopbackHub } from '../src/net/transport';
import {
  MAX_RAUS,
  anzahlRaus,
  ausgeschlossenGehabt,
  begrenzeRaus,
  darfAusschliessen,
  eigenerPool,
  familienXp,
  istFrei,
  kaufStatus,
  kaufe,
  schalteAusschluss,
  schalteFrei,
  staerkeProzent,
  waffenFamilien,
  xpSchwelle,
} from '../src/profil/forschung';
import { neuesProfil } from '../src/profil/profil';
import { Rng } from '../src/sim/rng';
import { SAVE_VERSION, loadMatch, saveMatch } from '../src/sim/save';
import { Match } from '../src/sim/turn';
import { pruefePool, ziehe } from '../src/sim/vorrat';
import { WEAPONS, waffeNamens } from '../src/sim/weapons';
import { ForschungScreen } from '../src/ui/forschung';
import { matchAus, standardEinstellungen } from '../src/ui/einstellungen';

const fam = (name: string) => waffenFamilien().find((f) => f.name === name)!;

describe('Forschung: Freischalten', () => {
  it('28 Familien; Stufe I ist immer frei, die höheren nicht', () => {
    expect(waffenFamilien()).toHaveLength(28);
    const p = neuesProfil();
    for (const f of waffenFamilien()) {
      expect(istFrei(p, f.ids[0]!)).toBe(true);
      for (const id of f.ids.slice(1)) expect(istFrei(p, id)).toBe(false);
    }
    // die Stufen einer Familie liegen nicht immer hintereinander (Adlerauge)
    expect(fam('Adlerauge').ids).toEqual([25, 51, 52]);
  });

  it('Stärke-Faktor aus dem Schaden der Stufe I, begrenzt auf 50 bis 200 %', () => {
    expect(staerkeProzent(fam('Erbsenpistole'))).toBe(100);
    expect(staerkeProzent(fam('Funke'))).toBe(50);
    expect(staerkeProzent(fam('Ananas'))).toBe(170);
    for (const f of waffenFamilien()) {
      expect(staerkeProzent(f)).toBeGreaterThanOrEqual(50);
      expect(staerkeProzent(f)).toBeLessThanOrEqual(200);
    }
    // Schwellen 250 / 800 / 1500 mal Faktor
    const f = fam('Erbsenpistole');
    expect([2, 3, 4].map((s) => xpSchwelle(f, s))).toEqual([250, 800, 1500]);
    expect(xpSchwelle(fam('Funke'), 2)).toBe(125);
  });

  it('automatisch mit Familien-XP, der Reihe nach; XP der Stufen zählen zusammen', () => {
    const p = neuesProfil();
    const f = fam('Erbsenpistole');
    p.waffenXp[f.ids[0]!] = 200;
    expect(schalteFrei(p)).toEqual([]);
    p.waffenXp[f.ids[2]!] = 60; // andere Stufe derselben Familie: Summe 260
    expect(familienXp(p, f)).toBe(260);
    expect(schalteFrei(p)).toEqual([f.ids[1]]);
    expect(istFrei(p, f.ids[1]!)).toBe(true);
    expect(istFrei(p, f.ids[2]!)).toBe(false);
    // viel XP auf einmal: alle Stufen nacheinander
    p.waffenXp[f.ids[0]!] = 5000;
    expect(schalteFrei(p)).toEqual([f.ids[2]]);
    expect(schalteFrei(p)).toEqual([]);
  });

  it('Kaufen: nur die nächste Stufe, nur mit genug Münzen', () => {
    const p = neuesProfil();
    const f = fam('Dreierpack');
    expect(kaufStatus(p, f.ids[1]!)).toBe('muenzen');
    expect(kaufStatus(p, f.ids[2]!)).toBe('reihenfolge');
    expect(kaufStatus(p, f.ids[0]!)).toBe('frei');
    p.muenzen = 99;
    expect(kaufe(p, f.ids[1]!)).toBe(false);
    expect(p.muenzen).toBe(99);
    p.muenzen = 350;
    expect(kaufe(p, f.ids[2]!)).toBe(false); // III vor II geht nicht
    expect(kaufe(p, f.ids[1]!)).toBe(true);
    expect(p.muenzen).toBe(250);
    expect(kaufe(p, f.ids[1]!)).toBe(false); // schon frei
    expect(kaufe(p, f.ids[2]!)).toBe(true);
    expect(p.muenzen).toBe(50);
    expect(kaufe(p, f.ids[3]!)).toBe(false); // IV kostet 300
    expect(p.freigeschaltet).toEqual([f.ids[1], f.ids[2]]);
  });

  it('nach dem Match: neue Stufen stehen im Ergebnis', () => {
    const m = Match.create(
      5,
      [
        { team: 0, col: 130 },
        { team: 1, col: 1470 },
      ],
      { windMax: 0 },
    );
    const s = new Statistik(m);
    const w = m.world;
    const id = fam('Erbsenpistole').ids[0]!;
    w.hurt(w.tanks[1]!, 190, { shooter: 0, weapon: id });
    const p = neuesProfil();
    p.waffenXp[id] = 100;
    const e = berechneFortschritt(s, m.modus, 0, p);
    expect(e.neu).toEqual([]);
    verbuche(p, e);
    expect(p.waffenXp[id]).toBe(290);
    expect(e.neu).toEqual([fam('Erbsenpistole').ids[1]]);
    expect(p.freigeschaltet).toEqual(e.neu);
  });
});

describe('Forschung: Ausschließen und Pool', () => {
  it('nur 5 Familien dürfen komplett raus, sonst bleibt je eine Stufe', () => {
    const p = neuesProfil();
    const ids = eigenerPool(p);
    expect(ids).toHaveLength(28);
    for (const id of ids.slice(0, MAX_RAUS)) expect(schalteAusschluss(p, id)).toBe(true);
    expect(anzahlRaus(p)).toBe(5);
    expect(eigenerPool(p)).toHaveLength(23);
    expect(darfAusschliessen(p, ids[5]!)).toBe(false);
    expect(schalteAusschluss(p, ids[5]!)).toBe(false);
    // mit einer zweiten freien Stufe darf eine von beiden raus, die letzte nicht
    const f = waffenFamilien().find((x) => x.ids.includes(ids[5]!))!;
    p.freigeschaltet.push(f.ids[1]!);
    expect(schalteAusschluss(p, f.ids[0]!)).toBe(true);
    expect(schalteAusschluss(p, f.ids[1]!)).toBe(false);
    expect(anzahlRaus(p)).toBe(5);
    // wieder aufnehmen geht immer und macht einen Platz frei
    expect(schalteAusschluss(p, ids[0]!)).toBe(true);
    expect(schalteAusschluss(p, f.ids[1]!)).toBe(true);
    expect(anzahlRaus(p)).toBe(5);
  });

  it('alte Stände mit zu vielen Ausschlüssen: die höchste freie Stufe kommt zurück', () => {
    const p = neuesProfil();
    const familien = waffenFamilien().slice(0, 7);
    p.freigeschaltet.push(familien[6]!.ids[1]!);
    p.ausgeschlossen = [...familien.map((f) => f.ids[0]!), familien[6]!.ids[1]!];
    expect(anzahlRaus(p)).toBe(7);
    expect(begrenzeRaus(p)).toBe(true);
    expect(anzahlRaus(p)).toBe(5);
    expect(p.ausgeschlossen).toContain(familien[6]!.ids[0]);
    expect(p.ausgeschlossen).not.toContain(familien[6]!.ids[1]);
    expect(p.ausgeschlossen).not.toContain(familien[5]!.ids[0]);
    expect(begrenzeRaus(p)).toBe(false);
  });

  it('gesperrte Waffen lassen sich nicht ausschließen und zählen im XP-Abzug nicht', () => {
    const p = neuesProfil();
    const gesperrt = fam('Knallerbse').ids[1]!;
    expect(schalteAusschluss(p, gesperrt)).toBe(false);
    p.ausgeschlossen = [gesperrt, fam('Knallerbse').ids[0]!];
    expect(ausgeschlossenGehabt(p)).toEqual([fam('Knallerbse').ids[0]]);
    expect(xpProzent('normal', ausgeschlossenGehabt(p).length)).toBe(97);
  });

  it('freigeschaltete Waffen kommen in den Pool', () => {
    const p = neuesProfil();
    p.muenzen = 100;
    kaufe(p, fam('Knallerbse').ids[1]!);
    expect(eigenerPool(p)).toContain(fam('Knallerbse').ids[1]);
  });
});

describe('Forschung: Bildschirm', () => {
  it('Kauf mit Rückfrage, Ausschließen per Schalter und Rechtsklick, Meldungen', () => {
    const p = neuesProfil();
    p.muenzen = 150;
    const s = new ForschungScreen(p);
    const f = fam('Knallerbse');
    s.klick(`waffe:${f.ids[2]}`);
    expect(s.meldung).not.toBe('');
    expect(s.frage).toBeNull();
    s.klick(`waffe:${f.ids[1]}`);
    expect(s.frage).toBe(f.ids[1]);
    expect(s.knoepfe().map((k) => k.id)).toEqual(['kaufJa', 'kaufNein']);
    s.klick('kaufNein');
    expect(p.muenzen).toBe(150);
    s.klick(`waffe:${f.ids[1]}`);
    s.klick('kaufJa');
    expect(p.muenzen).toBe(50);
    expect(istFrei(p, f.ids[1]!)).toBe(true);
    // freie Waffe: Klick tut nichts, mit Schalter oder Rechtsklick schließt er aus
    s.klick(`waffe:${f.ids[0]}`);
    expect(p.ausgeschlossen).toEqual([]);
    s.rechtsklick(`waffe:${f.ids[0]}`);
    expect(p.ausgeschlossen).toEqual([f.ids[0]]);
    s.klick('modus');
    s.klick(`waffe:${f.ids[0]}`);
    expect(p.ausgeschlossen).toEqual([]);
    expect(s.ansicht().poolGroesse).toBe(29);
    s.klick('seite:1');
    s.klick('seite:1');
    expect(s.ansicht().familien).toHaveLength(8);
    expect(s.taste('Escape')).toBe('zurueck');
  });

  it('Suche: Tippen filtert nach Familie und Stufe, Esc leert erst die Suche', () => {
    const s = new ForschungScreen(neuesProfil());
    const namen = () => s.ansicht().familien.map((f) => f.name);
    s.klick('seite:1');
    for (const t of 'KNALLER') s.taste(t);
    expect(namen()).toEqual(['Knallerbse']);
    expect(s.ansicht().seite).toBe(0);
    expect(s.knoepfe().map((k) => k.id)).toContain('sucheLeeren');
    s.klick('sucheLeeren');
    expect(namen()).toHaveLength(10);
    // Name einer höheren Stufe findet die Familie
    s.einfuegen('großmaulwurf');
    expect(namen()).toEqual(['Maulwurf']);
    s.taste('x');
    expect(namen()).toEqual([]);
    expect(s.ansicht().seiten).toBe(1);
    s.taste('Backspace');
    expect(namen()).toEqual(['Maulwurf']);
    expect(s.taste('Escape')).toBeNull();
    expect(s.suche).toBe('');
    expect(s.taste('Escape')).toBe('zurueck');
  });

  it('die sechste Familie komplett raus gibt eine Meldung', () => {
    const p = neuesProfil();
    const s = new ForschungScreen(p);
    s.klick('modus');
    for (const f of waffenFamilien().slice(0, 6)) s.klick(`waffe:${f.ids[0]}`);
    expect(p.ausgeschlossen).toHaveLength(5);
    expect(s.ansicht().raus).toBe(5);
    expect(s.meldung).not.toBe('');
  });
});

describe('Pool in der Simulation', () => {
  const POOL = [0, 1, 4, 8, 14, 17, 21, 26, 29, 33];

  it('ziehe ohne Pool ist unverändert, mit Pool nur aus dem Pool und deterministisch', () => {
    const a = new Rng(7);
    const b = new Rng(7);
    expect(Array.from({ length: 50 }, () => ziehe(a))).toEqual(
      Array.from({ length: 50 }, () => ziehe(b, undefined)),
    );
    const r1 = new Rng(3);
    const r2 = new Rng(3);
    const x = Array.from({ length: 300 }, () => ziehe(r1, POOL));
    expect(x).toEqual(Array.from({ length: 300 }, () => ziehe(r2, POOL)));
    expect(x.every((id) => POOL.includes(id))).toBe(true);
    expect(new Set(x).size).toBeGreaterThan(5);
  });

  it('pruefePool: gültig, ohne Doppelte, mindestens 8, aufsteigend', () => {
    expect(pruefePool([5, 1, 3, 2, 4, 6, 7, 8])).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(pruefePool([1, 2, 3])).toBeUndefined();
    expect(pruefePool([1, 1, 2, 3, 4, 5, 6, 7])).toBeUndefined();
    expect(pruefePool([1, 2, 3, 4, 5, 6, 7, WEAPONS.length])).toBeUndefined();
    expect(pruefePool([1, 2, 3, 4, 5, 6, 7, -1])).toBeUndefined();
    expect(pruefePool([1, 2, 3, 4, 5, 6, 7, 1.5])).toBeUndefined();
    expect(pruefePool('x')).toBeUndefined();
    expect(pruefePool(undefined)).toBeUndefined();
  });

  it('matchAus: eigener Pool nur bei Pool „eigen“ und nur für den Menschen', () => {
    const e = standardEinstellungen();
    e.bots = [{ team: 1, stufe: 'mittel' }];
    const m = matchAus(e, 3, undefined, POOL);
    const t = m.world.tanks;
    expect(t[0]!.pool).toEqual(POOL);
    expect(t[1]!.pool).toBeUndefined();
    expect(t[0]!.waffen.length).toBeGreaterThan(0);
    expect(t[0]!.waffen.every((id) => POOL.includes(id))).toBe(true);
    const ganz = matchAus({ ...e, waffen: 'ganz' }, 3, undefined, POOL);
    expect(ganz.world.tanks[0]!.pool).toBeUndefined();
    // ohne Pool dieselben Zufallszahlen wie vorher
    expect(matchAus(e, 3).world.hash()).toBe(matchAus(e, 3, undefined, undefined).world.hash());
  });

  it('der Pool gilt auch beim Nachschub, geht in die Prüfsumme und überlebt Speichern', () => {
    const e = standardEinstellungen();
    e.bots = [{ team: 1, stufe: 'mittel' }];
    e.wind = false;
    const m = matchAus(e, 5, undefined, POOL);
    const ohne = matchAus(e, 5);
    expect(m.world.hash()).not.toBe(ohne.world.hash());
    for (let i = 0; i < 100000 && m.round < 7; i++) m.step([]);
    expect(m.round).toBe(7);
    const mensch = m.world.tanks[0]!;
    expect(mensch.waffen.length).toBeGreaterThan(0);
    expect(mensch.waffen.every((id) => POOL.includes(id))).toBe(true);
    const stand = saveMatch(m);
    expect(stand.version).toBe(SAVE_VERSION);
    const geladen = loadMatch(JSON.parse(JSON.stringify(stand)));
    expect(geladen.world.tanks[0]!.pool).toEqual(POOL);
    expect(geladen.world.hash()).toBe(m.world.hash());
    // beide rechnen gleich weiter (neuer Nachschub aus dem Pool)
    for (let i = 0; i < 100000 && m.round < 13; i++) {
      m.step([]);
      geladen.step([]);
    }
    expect(geladen.world.hash()).toBe(m.world.hash());
    expect(m.world.tanks[0]!.waffen.every((id) => POOL.includes(id))).toBe(true);
    // ein Stand der Vorversion (9) ohne Pool lässt sich laden
    const alt = JSON.parse(JSON.stringify(saveMatch(ohne)));
    alt.version = 9;
    expect(loadMatch(alt).world.tanks[0]!.pool).toBeUndefined();
  });

  it('Kisten ziehen weiter aus allen Waffen', () => {
    const r = new Rng(11);
    const aus = new Set(Array.from({ length: 400 }, () => ziehe(r)));
    expect(aus.size).toBeGreaterThan(40);
    expect(waffeNamens('Knallerbse').id).toBe(0);
  });
});

describe('Pool online', () => {
  const POOL = [0, 1, 4, 8, 14, 17, 21, 26, 29, 33];

  it('Platz.pool geht durch Host, Gast und baueMatch; der Host lehnt Unsinn ab', () => {
    const hub = new LoopbackHub();
    const e = standardEinstellungen();
    e.bots = [{ team: 1, stufe: 'mittel' }];
    const host = new LobbyHost(
      loopbackHost(hub.teilnehmer('h'), 'H'),
      'ABCDE',
      e,
      'H',
      undefined,
      undefined,
      POOL,
    );
    const gast = new LobbyGast(
      loopbackGast(hub.teilnehmer('g'), 'ANNA'),
      undefined,
      undefined,
      [30, 2, 1, 4, 8, 14, 17, 21],
    );
    for (let i = 0; i < 8; i++) hub.takt();
    const plaetze = host.zustand.plaetze;
    expect(plaetze[0]!.pool).toEqual(POOL);
    expect(plaetze[1]!.pool).toEqual([1, 2, 4, 8, 14, 17, 21, 30]);
    expect(gast.zustand?.plaetze[1]!.pool).toEqual(plaetze[1]!.pool);
    // Unsinn: zu klein, Doppelte, ungültige ids
    for (const schlecht of [
      [1, 2, 3],
      [1, 1, 2, 3, 4, 5, 6, 7],
      [1, 2, 3, 4, 5, 6, 7, 9999],
    ]) {
      gast.wunsch({ pool: schlecht });
      for (let i = 0; i < 4; i++) hub.takt();
      expect(host.zustand.plaetze[1]!.pool).toBeUndefined();
    }
    // baueMatch setzt den Pool der Menschen, Bots bekommen keinen
    const start = { einstellungen: e, wurf: 3, plaetze: plaetze.map((p) => ({ ...p })) };
    start.plaetze[1]!.pool = [1, 2, 4, 8, 14, 17, 21, 30];
    const t = baueMatch(start, 'h').match.world.tanks;
    expect(t[0]!.pool).toEqual(POOL);
    expect(t[1]!.pool).toEqual([1, 2, 4, 8, 14, 17, 21, 30]);
    expect(t[0]!.waffen.every((id) => POOL.includes(id))).toBe(true);
    const bot = {
      ...start,
      plaetze: [start.plaetze[0]!, { ...start.plaetze[1]!, art: 'bot' as const, peer: undefined }],
    };
    expect(baueMatch(bot, 'h').match.world.tanks[1]!.pool).toBeUndefined();
    // Pool „ganz“: kein Pool im Match
    const ganz = { ...start, einstellungen: { ...e, waffen: 'ganz' as const } };
    expect(baueMatch(ganz, 'h').match.world.tanks[0]!.pool).toBeUndefined();
  });
});

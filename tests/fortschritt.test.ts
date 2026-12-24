import { describe, expect, it } from 'vitest';
import { berechneFortschritt, verbuche, xpProzent } from '../src/app/fortschritt';
import { Statistik } from '../src/app/statistik';
import { codeZuProfil, profilZuCode } from '../src/profil/code';
import {
  levelAnteil,
  levelVon,
  prestigePunkte,
  xpBisNaechstes,
  xpFuerLevel,
} from '../src/profil/level';
import { neuesProfil } from '../src/profil/profil';
import { Match } from '../src/sim/turn';

describe('Level-Kurve (Tabelle im Design-Dokument)', () => {
  it('Tabellenwerte: XP insgesamt nach dem Aufstieg von Level L', () => {
    const tabelle: [number, number, number][] = [
      [1, 100, 100],
      [3, 100, 300],
      [4, 200, 500],
      [6, 200, 900],
      [7, 300, 1200],
      [10, 400, 2200],
      [25, 900, 11700],
      [50, 1700, 44200],
      [75, 2500, 97500],
    ];
    for (const [level, kosten, gesamt] of tabelle) {
      expect(xpFuerLevel(level + 1)).toBe(gesamt);
      // direkt vor dem Aufstieg fehlt genau ein XP, in der Stufe ist `kosten` zu verdienen
      expect(levelVon(gesamt - 1)).toBe(level);
      expect(levelVon(gesamt)).toBe(level + 1);
      expect(xpFuerLevel(level + 1) - xpFuerLevel(level)).toBe(kosten);
    }
  });

  it('Level 1 bei 0 XP, 75 Prestige-Punkte bei 97.500 XP', () => {
    expect(levelVon(0)).toBe(1);
    expect(prestigePunkte({ xp: 0 })).toBe(0);
    expect(prestigePunkte({ xp: 99 })).toBe(0);
    expect(prestigePunkte({ xp: 100 })).toBe(1);
    expect(prestigePunkte({ xp: 97500 })).toBe(75);
    expect(prestigePunkte({ xp: 5_000_000 })).toBe(75);
    expect(xpBisNaechstes(0)).toBe(100);
    expect(xpBisNaechstes(150)).toBe(50);
    expect(levelAnteil(150)).toBeCloseTo(0.5);
  });
});

describe('Profil-Code', () => {
  it('Rundweg und kaputter Code', () => {
    const p = neuesProfil();
    p.name = 'ÄRGER';
    p.xp = 4321;
    p.muenzen = 17;
    p.waffenXp = { 3: 120, 9: 5 };
    p.ausgeschlossen = [2, 4];
    const code = profilZuCode(p);
    expect(code.startsWith('PS1-')).toBe(true);
    expect(codeZuProfil(code)).toEqual(p);
    expect(codeZuProfil(`  ${code.slice(0, 20)}\n${code.slice(20)} `)).toEqual(p);
    // Tippfehler, abgeschnitten, fremder Text
    const kaputt = code.slice(0, 10) + (code[10] === 'A' ? 'B' : 'A') + code.slice(11);
    expect(codeZuProfil(kaputt)).toBeNull();
    expect(codeZuProfil(code.slice(0, -3))).toBeNull();
    expect(codeZuProfil('hallo')).toBeNull();
    expect(codeZuProfil('')).toBeNull();
    expect(codeZuProfil('PS1-%%%-abc')).toBeNull();
  });
});

const AUFBAU = [
  { team: 0, col: 130 },
  { team: 1, col: 1470 },
];

describe('XP und Münzen', () => {
  it('Schaden in zwei Runden: XP 1:1, Waffen-XP je Waffe, 1 Münze je Runde', () => {
    const m = Match.create(5, AUFBAU, { windMax: 0 });
    const s = new Statistik(m);
    const w = m.world;
    w.hurt(w.tanks[1]!, 30, { shooter: 0, weapon: 2 });
    w.hurt(w.tanks[1]!, 10, { shooter: 0, weapon: 2 });
    w.hurt(w.tanks[1]!, 15, { shooter: 0, weapon: 5 });
    // Schaden an sich selbst und ohne Waffe (Wrack) zählt nicht für Waffen-XP
    w.hurt(w.tanks[0]!, 20, { shooter: 0, weapon: 2 });
    m.round = 2;
    w.hurt(w.tanks[1]!, 5, { shooter: 0, weapon: 5 });
    const p = neuesProfil();
    const e = berechneFortschritt(s, m.modus, 0, p);
    expect(e.xp).toBe(60);
    expect(e.muenzen).toBe(2);
    expect(e.waffen).toEqual([
      { id: 2, xp: 40 },
      { id: 5, xp: 20 },
    ]);
    expect(e.levelVorher).toBe(1);
    expect(e.levelNachher).toBe(1);
    verbuche(p, e);
    expect(p.xp).toBe(60);
    expect(p.muenzen).toBe(2);
    expect(p.waffenXp).toEqual({ 2: 40, 5: 20 });
    // der Gegner hat nichts ausgeteilt
    expect(berechneFortschritt(s, m.modus, 1, p).xp).toBe(0);
  });

  it('Multiplikator: −3 % je ausgeschlossene Waffe, höchstens −50 %', () => {
    expect(xpProzent('normal', 0)).toBe(100);
    expect(xpProzent('normal', 10)).toBe(70);
    expect(xpProzent('normal', 40)).toBe(50);
  });

  it('Training ergibt nichts', () => {
    const m = Match.create(5, AUFBAU, { windMax: 0, modus: 'training' });
    const s = new Statistik(m);
    m.world.hurt(m.world.tanks[1]!, 30, { shooter: 0, weapon: 2 });
    const e = berechneFortschritt(s, m.modus, 0, neuesProfil());
    expect(e).toMatchObject({ xp: 0, muenzen: 0, waffen: [] });
  });
});

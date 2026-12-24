import { describe, expect, it } from 'vitest';
import {
  beruehrtPanzer,
  bodenKontakt,
  kontaktRadius,
  panzerKontakt,
  umfangVorn,
  vollerRadius,
} from '../src/sim/kontakt';
import { SUB_ONE, fire, stepProjectile } from '../src/sim/projectile';
import { tankCol, tankFoot } from '../src/sim/tank';
import { HITBOX_H, HITBOX_HALF_W } from '../src/sim/treffer';
import { WEAPONS, waffeNamens } from '../src/sim/weapons';
import { GROESSEN, TABELLEN_NAMEN, geschossBild } from '../src/sim/weapons/geschosse';
import { BODEN, eben, fallAufPanzer, welt } from './waffen-hilfe';

describe('Tabelle der Geschosse', () => {
  it('jede Waffe hat ein Aussehen, und kein Name in der Tabelle ist vertippt', () => {
    for (const w of WEAPONS) expect(() => geschossBild(w)).not.toThrow();
    const familien = new Set(WEAPONS.map((w) => w.familie));
    const namen = new Set(WEAPONS.map((w) => w.name));
    expect(TABELLEN_NAMEN.familien.filter((n) => !familien.has(n))).toEqual([]);
    expect(TABELLEN_NAMEN.waffen.filter((n) => !namen.has(n))).toEqual([]);
  });

  it('jede Familie sieht anders aus (Form, Farbe und Schweif zusammen)', () => {
    const bilder = new Map<string, string>();
    for (const w of WEAPONS) {
      const b = geschossBild(w);
      if (b.form === 'eigen') continue;
      const schluessel = `${b.form} ${b.farbe} ${JSON.stringify(b.schweif)}`;
      expect(bilder.get(schluessel) ?? w.familie).toBe(w.familie);
      bilder.set(schluessel, w.familie);
    }
  });
});

describe('Kontakt des Kreises', () => {
  it('startet als Punkt und wächst auf die Größe der Waffe', () => {
    const w = welt([200, 800]);
    const p = fire(w.tanks[0]!, waffeNamens('Dicker Brummer'))[0]!;
    expect(kontaktRadius(p)).toBe(0);
    p.age = 100;
    expect(kontaktRadius(p)).toBe(GROESSEN.gross);
    p.st['geschoss.teil'] = 1;
    expect(vollerRadius(p)).toBe(GROESSEN.mittel);
    p.st['geschoss.teil'] = 5;
    expect(vollerRadius(p)).toBe(GROESSEN.winzig);
  });

  it('berührt den Boden mit dem Rand, aber nur in Flugrichtung', () => {
    const t = eben();
    const runter = umfangVorn(8, 0, 1);
    expect(bodenKontakt(t, 300, BODEN - 8, runter)).toEqual({ x: 300, y: BODEN });
    expect(bodenKontakt(t, 300, BODEN - 9, runter)).toBeUndefined();
    expect(bodenKontakt(t, 300, BODEN - 8, umfangVorn(8, 0, -1))).toBeUndefined();
  });

  it('trifft einen Panzer, an dem die Mitte vorbeifliegt', () => {
    const t = welt([200, 800]).tanks[1]!;
    const x = tankCol(t);
    const y = tankFoot(t) - HITBOX_H - 5;
    expect(beruehrtPanzer(t, x, y, 5)).toEqual({ x, y: y + 5 });
    expect(beruehrtPanzer(t, x, y, 4)).toBeUndefined();
    expect(panzerKontakt(t, x, y, 5, 1, 1)).toBeDefined();
    expect(panzerKontakt(t, x, y, 5, 1, -1)).toBeUndefined();
  });

  it('der eigene Panzer wird beim Abschuss in keine Richtung getroffen', () => {
    for (const name of ['Dicker Brummer', 'Schneeball', 'Erbsenpistole']) {
      for (let angle = 0; angle <= 1800; angle += 100) {
        const w = welt([400, 800]);
        const t = { ...w.tanks[0]!, angle, power: 30 };
        const p = fire(t, waffeNamens(name))[0]!;
        for (let i = 0; i < 10; i++) {
          const r = stepProjectile(p, w.terrain, w.tanks, 0);
          expect(r.kind === 'hit' && r.tank).toBe(false);
          if (r.kind !== 'fly') break;
        }
      }
    }
  });

  it('wer durch den Boden fliegt, taucht erst mit der Mitte ein', () => {
    const w = welt([200, 800]);
    const p = fire(w.tanks[0]!, waffeNamens('Riesenwühler'))[0]!;
    Object.assign(p, { x: 500 * SUB_ONE, y: (BODEN - 6) * SUB_ONE, vx: 0, vy: 3 * SUB_ONE });
    p.age = 50;
    stepProjectile(p, w.terrain, w.tanks, 0);
    expect(p.st['wuehlen.unter']).toBe(0);
    stepProjectile(p, w.terrain, w.tanks, 0);
    expect(p.st['wuehlen.unter']).toBe(1);
  });
});

describe('Direkte Treffer lösen die Fähigkeit aus', () => {
  it('Bruchpilot, Stachelbeere, Bananenschale … teilen sich auch am Panzer', () => {
    for (const name of [
      'Bruchpilot',
      'Kettenreaktion',
      'Stachelbeere',
      'Bananenschale',
      'Kakteenhagel',
    ]) {
      const w = welt([200, 800]);
      const t = w.tanks[1]!;
      const p = fire(w.tanks[0]!, waffeNamens(name))[0]!;
      // flach von der Seite, tiefer als die Höhe, in der sie sich sonst teilen
      Object.assign(p, {
        x: (tankCol(t) - HITBOX_HALF_W - 20) * SUB_ONE,
        y: (tankFoot(t) - 8) * SUB_ONE,
        vx: 8 * SUB_ONE,
        vy: -2 * SUB_ONE,
        leftOwner: true,
      });
      p.st['aufteilen.rest'] = 1;
      p.st['leuchtsignal.bombe'] = 1;
      w.projectiles.push(p);
      const vorher = t.hp;
      for (let i = 0; i < 10 && t.hp === vorher; i++) w.step();
      expect(t.hp, name).toBeLessThan(vorher);
      expect(w.projectiles.length, name).toBeGreaterThan(1);
    }
  });

  it('Schneeball: aus der Luft direkt getroffen zählt der volle Schaden', () => {
    expect(fallAufPanzer('Schneeball').schaden).toBe(waffeNamens('Schneeball').damage);
  });
});

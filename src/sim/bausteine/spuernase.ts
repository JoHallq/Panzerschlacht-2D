/**
 * Spürnase: Der Schuss besteht aus mehreren (count) harmlosen Suchprojektilen, die in
 * Winkel und Kraft streuen. Sie
 * explodieren nie und lassen das Gelände heil. Trifft eines davon einen Gegner (anderes Team,
 * World.feinde), fliegt der echte Schuss genau seine Bahn nach: Er startet noch einmal an der
 * Mündung mit denselben Werten und richtet den vollen Schaden der Waffe an (mit Flugweite
 * wie bei jeder Waffe mit damageFar). Die übrigen Suchprojektile werden dabei abgeschaltet,
 * es gibt also höchstens einen echten Schuss. Trifft keines einen Gegner, passiert nichts.
 * Zustand: spuernase.such (1 = Suchprojektil, 0 = echter Schuss), .fertig (1 = abgeschaltet),
 * .x0, .y0, .vx0, .vy0 (Start in 1/4096 Pixel).
 */
import { SUB_ONE, inHitbox, type Projectile } from '../projectile';
import { weapon } from '../weapons';
import type { Baustein } from './typ';

export const spuernase: Baustein = {
  art: 'spuernase',
  abschuss(p) {
    p.st['spuernase.such'] = 1;
    p.st['spuernase.fertig'] = 0;
    p.st['spuernase.x0'] = p.x;
    p.st['spuernase.y0'] = p.y;
    p.st['spuernase.vx0'] = p.vx;
    p.st['spuernase.vy0'] = p.vy;
    p.damage = 0;
    p.damageFar = 0;
  },
  aufschlag(p, _ref, welt, x, y, tank) {
    if (p.st['spuernase.such'] !== 1) return undefined; // der echte Schuss explodiert normal
    const ziel = tank ? welt.tanks.find((t) => t.hp > 0 && inHitbox(t, x, y)) : undefined;
    const eigen = welt.tank(p.owner);
    if (p.st['spuernase.fertig'] !== 1 && ziel && eigen && welt.feinde(eigen, ziel)) {
      // alle Suchprojektile dieses Schusses abschalten, auch das, das gerade trifft
      for (const q of welt.projectiles) {
        if (q.owner === p.owner && q.weapon === p.weapon && q.st['spuernase.such'] === 1) {
          q.st['spuernase.fertig'] = 1;
        }
      }
      p.st['spuernase.fertig'] = 1;
      const w = weapon(p.weapon);
      const echt: Projectile = {
        ...p,
        x: p.st['spuernase.x0']!,
        y: p.st['spuernase.y0']!,
        vx: p.st['spuernase.vx0']!,
        vy: p.st['spuernase.vy0']!,
        wait: 0,
        age: 0,
        leftOwner: false,
        gravity: w.gravity,
        windproof: w.windproof,
        bouncesLeft: w.bounces,
        radius: w.radius,
        damage: w.damage,
        damageFar: w.damageFar ?? w.damage,
        st: { 'spuernase.such': 0 },
        trail: [
          Math.floor(p.st['spuernase.x0']! / SUB_ONE),
          Math.floor(p.st['spuernase.y0']! / SUB_ONE),
        ],
      };
      welt.spawn(echt);
    }
    return false;
  },
};

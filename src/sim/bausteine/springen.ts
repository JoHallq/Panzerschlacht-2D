/**
 * Springen (Hüpfburg): Das Geschoss explodiert bei jedem Aufprall am Boden und springt danach
 * weiter, insgesamt `spruenge` Explosionen. Technisch ersetzt beim Aufschlag ein neues Geschoss
 * das alte (welt.spawn), mit gespiegeltem, gebremstem Tempo. Ein Treffer am Panzer beendet die
 * Hüpferei.
 *
 * Werte: spruenge (Zahl der Explosionen), kickMin, kickMax (Sprunghöhe: Tempo nach oben, 1/4096
 * Pixel pro Tick; hält die Hüpfer lang genug in der Luft, aber unter MAX_FLIGHT).
 * Zustand: springen.rest (Sprünge, die noch kommen).
 */
import { SUB_ONE, surfaceNormal, type Projectile } from '../projectile';
import { zahl } from './hilfe';
import type { Baustein } from './typ';

const REST = 'springen.rest';

export const springen: Baustein = {
  art: 'springen',
  abschuss(p, ref) {
    p.st[REST] = zahl(ref, 'spruenge', 2) - 1;
  },
  aufschlag(p, ref, welt, x, y, tank) {
    const rest = p.st[REST] ?? 0;
    if (tank || rest <= 0) return undefined;
    // Geschwindigkeit an der Bodennormale spiegeln, vx etwas, vy auf die Hälfte bremsen
    const { nx, ny } = surfaceNormal(welt.terrain, x, y);
    const dot = p.vx * nx + p.vy * ny;
    let vx = p.vx;
    let vy = p.vy;
    if (dot < 0) {
      const n2 = nx * nx + ny * ny;
      vx -= Math.trunc((2 * dot * nx) / n2);
      vy -= Math.trunc((2 * dot * ny) / n2);
    } else {
      vy = -Math.abs(vy);
    }
    vx = Math.trunc((vx * 4) / 5);
    vy = Math.trunc(vy / 2);
    vy = Math.max(-zahl(ref, 'kickMax', 16384), Math.min(vy, -zahl(ref, 'kickMin', 6144)));
    const neu: Projectile = {
      ...p,
      x: x * SUB_ONE,
      y: (y - 3) * SUB_ONE,
      vx,
      vy,
      age: 0,
      st: { ...p.st, [REST]: rest - 1 },
      trail: [x, y - 3],
    };
    welt.spawn(neu);
    return undefined;
  },
};

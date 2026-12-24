/**
 * Springen (Hüpfburg): Das Geschoss explodiert bei jedem Aufprall (Boden oder Panzer) und springt danach
 * weiter, insgesamt `spruenge` Explosionen. Technisch ersetzt beim Aufschlag ein neues Geschoss
 * das alte (welt.spawn), mit gespiegeltem, gebremstem Tempo. Vom Panzer springt
 * es über das Dach oder zur getroffenen Seite weg.
 *
 * Werte: spruenge (Zahl der Explosionen), kickMin, kickMax (Sprunghöhe: Tempo nach oben, 1/4096
 * Pixel pro Tick; hält die Hüpfer lang genug in der Luft, aber unter MAX_FLIGHT).
 * Zustand: springen.rest (Sprünge, die noch kommen).
 */
import { SUB_ONE, surfaceNormal, type Projectile } from '../projectile';
import { beruehrtPanzer } from '../kontakt';
import { tankCol, tankFoot } from '../tank';
import { HITBOX_H, HITBOX_HALF_W } from '../treffer';
import type { World } from '../world';
import { zahl } from './hilfe';
import type { Baustein } from './typ';

const REST = 'springen.rest';

/** Wovon das Geschoss abspringt: Startpunkt und Richtung weg von der getroffenen Fläche. */
interface Absprung {
  x: number;
  y: number;
  nx: number;
  ny: number;
}

function vomBoden(welt: World, x: number, y: number): Absprung {
  return { x, y: y - 3, ...surfaceNormal(welt.terrain, x, y) };
}

/** Vom Panzer: zur getroffenen Seite weg oder, wenn dort Boden ist, über das Dach. */
function vomPanzer(welt: World, x: number, y: number): Absprung {
  const t = welt.tanks.find((k) => k.hp > 0 && beruehrtPanzer(k, x, y, 0));
  if (!t) return vomBoden(welt, x, y);
  const dach = tankFoot(t) - HITBOX_H;
  const seite = x < tankCol(t) ? -1 : 1;
  const sx = tankCol(t) + seite * (HITBOX_HALF_W + 1);
  if (y > dach && Math.abs(x - tankCol(t)) === HITBOX_HALF_W && !welt.terrain.isSolid(sx, y)) {
    return { x: sx, y, nx: seite, ny: 0 };
  }
  return { x, y: dach - 1, nx: 0, ny: -1 };
}

export const springen: Baustein = {
  art: 'springen',
  abschuss(p, ref) {
    p.st[REST] = zahl(ref, 'spruenge', 2) - 1;
  },
  aufschlag(p, ref, welt, x, y, tank) {
    const rest = p.st[REST] ?? 0;
    if (rest <= 0) return undefined;
    // Geschwindigkeit an der getroffenen Fläche spiegeln, vx etwas, vy auf die Hälfte bremsen
    const { x: x0, y: y0, nx, ny } = (tank ? vomPanzer : vomBoden)(welt, x, y);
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
      x: x0 * SUB_ONE,
      y: y0 * SUB_ONE,
      vx,
      vy,
      age: 0,
      st: { ...p.st, [REST]: rest - 1 },
      trail: [x0, y0],
    };
    welt.spawn(neu);
    return undefined;
  },
};

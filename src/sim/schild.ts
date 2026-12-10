/**
 * Item Schild (2.11): Ein Geschoss, das einen Panzer mit Schild trifft, prallt ab. Den Schaden
 * schluckt World.hurt; hier geht es nur um das Abprallen. Der Schild endet, wenn der Panzer
 * wieder dran ist (Match.beginTurn).
 */
import { HITBOX_H, HITBOX_HALF_W, type Projectile } from './projectile';
import { tankCol, tankFoot, type Tank } from './tank';

/**
 * Lässt das Geschoss p, das am Pixel (x, y) in die Trefferfläche des Panzers t eingedrungen ist,
 * abprallen: zurück auf den letzten freien Punkt (dx, dy sind der letzte Schritt), Tempo an der
 * getroffenen Fläche spiegeln. Gibt false zurück, wenn es sich ohnehin vom Panzer wegbewegt
 * (dann fliegt es einfach weiter).
 */
export function schildPrallAb(
  p: Projectile,
  t: Tank,
  x: number,
  y: number,
  dx: number,
  dy: number,
): boolean {
  const rx = x - tankCol(t);
  // doppelte Höhe über der Mitte der Trefferfläche, damit alles ganzzahlig bleibt
  const ry = 2 * (y - tankFoot(t)) + HITBOX_H;
  // Seitenfläche oder Ober-/Unterseite: nach dem größeren Anteil an der halben Trefferfläche
  const seitlich = Math.abs(rx) * HITBOX_H > Math.abs(ry) * HITBOX_HALF_W;
  if (seitlich ? p.vx * rx >= 0 : p.vy * ry >= 0) return false;
  if (seitlich) p.vx = -p.vx;
  else p.vy = -p.vy;
  p.x -= dx;
  p.y -= dy;
  return true;
}

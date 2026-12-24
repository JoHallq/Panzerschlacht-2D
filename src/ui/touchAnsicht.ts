/** Was die Touch-Steuerung zusätzlich zeichnet; Layout und Formen stehen in render/touch.ts. */
import { zeichneTouchKnopf, zeichneVollbildKnopf } from '../render/touch';
import type { App } from './app';
import { bildschirmKnoepfe } from './eingabeBildschirme';
import { touchKnoepfe } from './touch';
import { istVollbild } from './vollbild';
import { abstand, type Zeiger } from './zeiger';

/** Vollbild-Knopf auf Touch-Geräten (Start und Pause). */
export function zeichneVollbild(c: CanvasRenderingContext2D, app: App): void {
  const k = bildschirmKnoepfe(app).find((x) => x.id === 'vollbild');
  if (k) zeichneVollbildKnopf(c, k, istVollbild());
}

/** Fahren und Feinverstellung; blasser, wenn darunter ein Panzer steht. */
export function zeichneFingerKnoepfe(c: CanvasRenderingContext2D, app: App, zeiger?: Zeiger): void {
  const panzer = app.match.world.tanks.filter((t) => t.hp > 0).map((t) => app.spieler.ansicht(t));
  for (const k of touchKnoepfe(app)) {
    const verdeckt = panzer.some((a) => abstand(k.feld, a.x, a.y - 10) < 24);
    c.save();
    if (verdeckt) c.globalAlpha = 0.45;
    zeichneTouchKnopf(c, k, zeiger?.haelt(k.id) ?? false);
    c.restore();
  }
}

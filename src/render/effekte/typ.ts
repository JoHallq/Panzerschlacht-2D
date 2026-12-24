import type { Effekt } from '../../sim/bausteine';
import type { Projectile } from '../../sim/projectile';

/** Zeichnet einen Effekt in Welt-Koordinaten (Pixel), im Neon-Stil (render/neon.ts). */
export type EffektZeichner = (c: CanvasRenderingContext2D, e: Effekt, tick: number) => void;
/** Zeichnet ein Geschoss; Position in 1/4096 Pixel (p.x / SUB_ONE). */
export type GeschossZeichner = (c: CanvasRenderingContext2D, p: Projectile, tick: number) => void;

export interface ZeichnerListe {
  /** Nach Baustein-art des Effekts. */
  effekte: Record<string, EffektZeichner>;
  /** Nach Baustein-art: Geschosse von Waffen mit diesem Baustein sehen so aus. */
  geschosse?: Record<string, GeschossZeichner>;
}

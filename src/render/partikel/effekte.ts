/**
 * Grafische Effekte des Matches: nimmt einmal pro Bild die Ereignisse (app.neuesImMatch), bewegt
 * die Partikel nach echter Zeit und zeichnet Himmel, Partikel und Wackeln.
 */
import type { Ereignis } from '../../app/ereignisse';
import { WORLD_H, WORLD_W, type Terrain } from '../../sim/terrain';
import { weapon } from '../../sim/weapons';
import { geschossBild, type Groesse } from '../../sim/weapons/geschosse';
import type { App } from '../../ui/app';
import { RUMPF_FARBEN } from '../aussehen';
import { biomVon, brockenFarben, type Biom } from '../biom';
import { BOSS_STILE } from '../bossFormen';
import { knallVon } from '../knall';
import { PANZER_FARBEN, muendung } from '../tank';
import {
  explosion,
  kistenKreuze,
  muendungsfeuer,
  puff,
  trefferFunken,
  wandFunken,
  zerstoerung,
  type Zufall,
} from './ausstoss';
import { Himmel } from './himmel';
import { Partikelsystem } from './system';
import { Wackeln, WACKELN_MAX } from './wackeln';
import { zeichnePartikel } from './zeichnen';

/** Längster Zeitschritt: nach einem Hänger springen die Partikel nicht. */
export const SCHRITT_MAX = 0.05;
/** Ab diesem Radius wackelt eine Explosion. */
export const WACKEL_RADIUS = 32;
/** Mindestabstand zwischen zwei Blitzen bzw. Rauchstößen desselben Rohrs (Salven), Sekunden. */
const BLITZ_ABSTAND = 0.07;
const RAUCH_ABSTAND = 0.25;
const STUFE: Record<Groesse, number> = { winzig: 0, klein: 0, mittel: 1, gross: 2, riesig: 2 };

/** Brockenfarben, wenn neben dem Krater (oder darin) Boden ist, sonst null. */
function bodenFarben(
  t: Terrain,
  biom: Biom,
  x: number,
  y: number,
  r: number,
): readonly string[] | null {
  // die Explosion hat ihren Krater schon gegraben: knapp außerhalb suchen, vor allem unten
  for (const w of [90, 45, 135, 0, 180]) {
    const bogen = (w * Math.PI) / 180;
    const px = Math.round(x + Math.cos(bogen) * (r + 5));
    const py = Math.round(y + Math.sin(bogen) * (r + 5));
    if (t.isSolid(px, py)) return brockenFarben(biom);
  }
  return t.isSolid(Math.round(x), Math.round(y)) ? brockenFarben(biom) : null;
}

function wenigerBewegung(): boolean {
  return globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

export class Partikeleffekte {
  readonly system = new Partikelsystem();
  readonly wackeln = new Wackeln();
  private readonly himmelBild: Himmel;
  private match: unknown = null;
  private zuletzt: number | null = null;
  /** Eigene Uhr in Sekunden (steht in der Pause). */
  private uhr = 0;
  private blitzZeit = new Map<number, number>();
  private rauchZeit = new Map<number, number>();
  private zeit = 0;
  private ruhig = false;

  constructor(private readonly zufall: Zufall = Math.random) {
    this.himmelBild = new Himmel(WORLD_W, zufall);
  }

  /** Einmal pro Bild: neue Ereignisse übernehmen und alles bis `jetzt` (ms) bewegen. */
  aktualisiere(app: App, jetzt: number): void {
    const dt =
      this.zuletzt === null ? 0 : Math.max(0, Math.min(SCHRITT_MAX, (jetzt - this.zuletzt) / 1000));
    this.zuletzt = jetzt;
    this.ruhig = wenigerBewegung();
    if (!this.ruhig) this.zeit += dt;
    if (app.match !== this.match) {
      this.match = app.match;
      this.system.leeren();
      this.wackeln.leeren();
      this.blitzZeit.clear();
      this.rauchZeit.clear();
    }
    // offline hält die Pause alles an; online läuft das Match weiter
    if (app.bildschirm === 'pause' && !app.online) return;
    this.uhr += dt;
    const t = app.match.world.terrain;
    this.system.schritt(dt, (x, y) => t.isSolid(Math.round(x), Math.round(y)));
    this.wackeln.schritt(dt);
    this.melde(app, app.neuesImMatch);
  }

  private melde(app: App, ereignisse: readonly Ereignis[]): void {
    const { system: s, zufall: z } = this;
    const welt = app.match.world;
    const biom = biomVon(welt.umgebung, app.art === 'karriere' ? app.mission : null);
    // viele Explosionen auf einmal (Sintflut): jede bekommt weniger Partikel
    const viele = ereignisse.reduce((n, e) => n + (e.art === 'explosion' ? 1 : 0), 0);
    const menge = 1 / (1 + Math.max(0, viele - 2) / 4);
    for (const e of ereignisse) {
      if (e.art === 'schuss') this.schuss(app, e);
      else if (e.art === 'teil') puff(s, z, e.x, e.y, geschossBild(weapon(e.weapon)).farbe);
      else if (e.art === 'explosion') {
        const boden = bodenFarben(welt.terrain, biom, e.x, e.y, e.r);
        explosion(s, z, e.x, e.y, e.r, boden, menge, knallVon(e.weapon));
        if (e.r >= WACKEL_RADIUS) this.stoss(Math.min(WACKELN_MAX, 2 + (e.r - WACKEL_RADIUS) / 13));
      } else if (e.art === 'wand') {
        wandFunken(s, z, e.side < 0 ? 4 : WORLD_W - 4, e.y, e.side < 0);
      } else if (e.art === 'schaden' || e.art === 'kiste' || e.art === 'zerstoert') {
        const t = welt.tank(e.tankId);
        if (!t) continue;
        const a = app.spieler.ansicht(t);
        if (e.art === 'schaden') trefferFunken(s, z, a.x, a.y - 10, e.wert, e.krit);
        else if (e.art === 'kiste') kistenKreuze(s, z, a.x, a.y - 14);
        else {
          const eigen = a.boss ? BOSS_STILE[a.boss].farbe : RUMPF_FARBEN[a.aussehen?.farbe ?? 0];
          zerstoerung(s, z, a.x, a.y - 8, eigen ?? PANZER_FARBEN[a.seite]);
          this.stoss(WACKELN_MAX);
        }
      }
    }
  }

  private schuss(app: App, e: Extract<Ereignis, { art: 'schuss' }>): void {
    if (weapon(e.weapon).sofort) {
      // ohne Geschoss kein Mündungsfeuer: die Erde bebt
      this.stoss(WACKELN_MAX);
      return;
    }
    const letzter = this.blitzZeit.get(e.owner);
    if (letzter !== undefined && this.uhr - letzter < BLITZ_ABSTAND) return;
    this.blitzZeit.set(e.owner, this.uhr);
    const qualm = this.rauchZeit.get(e.owner);
    const mitRauch = qualm === undefined || this.uhr - qualm >= RAUCH_ABSTAND;
    if (mitRauch) this.rauchZeit.set(e.owner, this.uhr);
    const bild = geschossBild(weapon(e.weapon));
    const t = app.match.world.tank(e.owner);
    const ort = t ? muendung(app.spieler.ansicht(t)) : e;
    const winkel = Math.atan2(e.vy, e.vx);
    muendungsfeuer(
      this.system,
      this.zufall,
      ort.x,
      ort.y,
      winkel,
      bild.farbe,
      STUFE[bild.groesse],
      mitRauch,
      bild.muendung,
    );
  }

  private stoss(pixel: number): void {
    if (!this.ruhig) this.wackeln.stoss(pixel);
  }

  /** Uhr für Himmel und Nebel in Sekunden; steht still, wenn weniger Bewegung gewünscht ist. */
  get himmelZeit(): number {
    return this.zeit;
  }

  /** Verschiebt die Spielszene; der Aufrufer klammert mit save/restore. */
  wackle(c: CanvasRenderingContext2D): void {
    this.wackeln.anwenden(c, WORLD_W, WORLD_H);
  }

  himmel(c: CanvasRenderingContext2D): void {
    this.himmelBild.zeichne(c, this.zeit);
  }

  zeichne(c: CanvasRenderingContext2D, hinten: boolean): void {
    zeichnePartikel(c, this.system.liste, hinten);
  }
}

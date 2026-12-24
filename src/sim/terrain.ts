/**
 * Zerstörbares Gelände als Pixel-Maske.
 *
 * SCHNITTSTELLE (wird von render/ und später tank.ts/projectile.ts benutzt, nicht ohne Absprache ändern):
 * - Koordinaten in ganzen Pixeln, x nach rechts, y nach unten, (0,0) oben links.
 * - mask[y * width + x]: AIR = Luft, DIRT = Erde (zerstörbar), ROCK = Fels (unzerstörbar).
 * - version steigt bei jeder Änderung um 1. Das Rendering zerlegt das Gelände nur neu, wenn sie sich ändert.
 *
 * Höhlen gibt es nicht: Erde ohne Boden darunter rutscht nach (settle, einmal pro Tick).
 * Nach carve/fill bleibt ein Überhang also nur kurz stehen, dann strömt die Erde von oben nach.
 */
import type { Hasher } from './hash';
import { ANGLE_FULL, clamp, isqrt, mulSin, slopeAngle } from './fixed';
import { hoeheBei } from './mapProfil';
import { formBisZumRand, formVersatz, type MapForm } from './mapform';
import { Rng } from './rng';

export const WORLD_W = 1600;
export const WORLD_H = 900;
/**
 * Höhe des unzerstörbaren Bodens ganz unten, in Pixeln. Reicht über die Kampfleiste
 * (render/panelLayout.ts, LEISTE_OBEN): so fällt kein Panzer dahinter.
 */
export const ROCK_H = 110;
/** So viel Erde liegt bei neuen Maps mindestens über dem Fels. */
export const ERDE_MIN = 50;

export const AIR = 0;
export const DIRT = 1;
export const ROCK = 2;

/** So viele Pixel fällt nachrutschende Erde pro Tick (60 Ticks pro Sekunde). */
export const SETTLE_SPEED = 4;

/**
 * Parameter des Gelände-Generators (2.15). Die Standardwerte erzeugen genau das alte Gelände;
 * vorgefertigte Maps stehen in maps.ts.
 */
export interface MapParams {
  /** Grundhöhe der Oberfläche in Prozent der Höhe (35 bis 85). */
  basis: number;
  /** Stärke der Hügel in Prozent (0 bis 300). */
  hoehe: number;
  /** Wellenlänge der Hügel in Prozent (40 bis 300): kleiner heißt unruhiger. */
  welle: number;
  form: MapForm;
  /** Größe der Form (Berg, Schlucht …) in Prozent der Höhe (0 bis 60). */
  staerke: number;
  /** Eigene Map aus dem Editor (mapProfil.ts): Höhen der Stützpunkte; ersetzt den Generator. */
  profil?: readonly number[];
}

export const STANDARD_MAP: MapParams = {
  basis: 60,
  hoehe: 100,
  welle: 100,
  form: 'frei',
  staerke: 0,
};

export class Terrain {
  /** Mond (sim/umgebung.ts): halbe Schwerkraft. Teil der Welt, nicht der Maske. */
  mond = false;

  readonly width: number;
  readonly height: number;
  readonly mask: Uint8Array;
  version = 0;
  /** Spaltenbereich, in dem Erde noch fallen kann; settleLo > settleHi heißt: alles ruht. */
  private settleLo = 1;
  private settleHi = 0;

  constructor(width = WORLD_W, height = WORLD_H, mask?: Uint8Array) {
    this.width = width;
    this.height = height;
    this.mask = mask ?? new Uint8Array(width * height);
  }

  /**
   * Neues Gelände aus einem Seed: Höhenprofil aus 3 bis 5 Sinus-Schichten (Wellenlänge, Amplitude
   * und Phase aus dem Rng). An den Rändern (je 10 % der Breite) wird es zu einer flachen Ebene
   * ausgeblendet, damit dort Panzer stehen können. Die Oberfläche bleibt zwischen 35 % und 85 % der Höhe
   * und mindestens ERDE_MIN über dem Fels.
   * Ganz unten liegen ROCK_H Pixel Fels, darüber Erde. Mit map ändern sich Grundhöhe, Hügelstärke
   * und -wellenlänge, dazu kommt eine große Form (MapParams).
   */
  static generate(seed: number, width = WORLD_W, height = WORLD_H, map = STANDARD_MAP): Terrain {
    const t = new Terrain(width, height);
    if (map.profil) return t.ausProfil(map.profil);
    const rng = new Rng(seed);
    const base = Math.floor((height * map.basis) / 100);
    const formH = Math.floor((height * map.staerke) / 100);
    const minTop = Math.floor((height * 35) / 100);
    const maxTop = Math.max(
      minTop,
      Math.min(Math.floor((height * 85) / 100), height - ROCK_H - ERDE_MIN),
    );
    const layers = rng.int(3, 5);

    // Grobe Hügel zuerst, feine Unebenheiten zuletzt. Amplituden in Promille der Höhe.
    const ampMax = [110, 70, 40, 25, 15];
    const waveMin = [700, 400, 220, 120, 70];
    const waveMax = [1600, 900, 500, 280, 160];
    const amp: number[] = [];
    const wave: number[] = [];
    const phase: number[] = [];
    for (let i = 0; i < layers; i++) {
      const top = Math.floor((height * ampMax[i]!) / 1000);
      amp.push(Math.floor((rng.int(Math.floor(top / 2), top) * map.hoehe) / 100));
      wave.push(
        Math.max(
          8,
          Math.floor((width * rng.int(waveMin[i]!, waveMax[i]!) * map.welle) / (WORLD_W * 100)),
        ),
      );
      phase.push(rng.int(0, ANGLE_FULL - 1));
    }

    const edge = Math.max(1, Math.floor(width / 10));
    const fade = Math.floor(width / 8);
    const bisZumRand = formBisZumRand(map.form);
    for (let x = 0; x < width; x++) {
      let h = formVersatz(map.form, Math.floor((x * 1000) / width), formH);
      for (let i = 0; i < layers; i++) {
        h += mulSin(amp[i]!, Math.floor((x * ANGLE_FULL) / wave[i]!) + phase[i]!);
      }
      // Gewicht 0..256: in den äußeren 10 % null, danach weich (smoothstep) bis voll
      const d = Math.min(x, width - 1 - x);
      let w = 256;
      if (bisZumRand) w = 256;
      else if (d < edge) w = 0;
      else if (d < edge + fade) {
        const u = Math.floor(((d - edge) * 256) / fade);
        w = Math.floor((u * u * (768 - 2 * u)) / 65536);
      }
      const top = clamp(base + Math.floor((h * w) / 256), minTop, maxTop);
      for (let y = top; y < height; y++) {
        t.mask[y * width + x] = y >= height - ROCK_H ? ROCK : DIRT;
      }
    }
    return t;
  }

  /** Füllt das leere Gelände unter dem Höhenprofil, ganz unten Fels. */
  private ausProfil(profil: readonly number[]): this {
    for (let x = 0; x < this.width; x++) {
      const top = clamp(hoeheBei(profil, x), 0, this.height - ROCK_H);
      for (let y = top; y < this.height; y++) {
        this.mask[y * this.width + x] = y >= this.height - ROCK_H ? ROCK : DIRT;
      }
    }
    return this;
  }

  /** Materialwert an (x, y). Links, rechts und oben außerhalb: Luft. Unten außerhalb: Fels. */
  get(x: number, y: number): number {
    if (y >= this.height) return ROCK;
    if (x < 0 || x >= this.width || y < 0) return AIR;
    return this.mask[y * this.width + x]!;
  }

  /** Ist hier Boden (Erde oder Fels)? */
  isSolid(x: number, y: number): boolean {
    return this.get(x, y) !== AIR;
  }

  /** y des obersten festen Pixels in Spalte x, oder height, wenn die Spalte leer ist. */
  surfaceY(x: number): number {
    if (x < 0 || x >= this.width) return this.height;
    for (let y = 0; y < this.height; y++) if (this.mask[y * this.width + x] !== AIR) return y;
    return this.height;
  }

  /** Runder Krater: Erde im Kreis wird zu Luft, Fels bleibt. Gibt die Zahl entfernter Pixel zurück. */
  carve(cx: number, cy: number, r: number): number {
    return this.paintCircle(cx, cy, r, AIR);
  }

  /** Runder Hügel (z. B. Beule): Luft im Kreis wird zu Erde. Gibt die Zahl neuer Pixel zurück. */
  fill(cx: number, cy: number, r: number): number {
    return this.paintCircle(cx, cy, r, DIRT);
  }

  /** Zeilenweise: pro Zeile die Spanne aus isqrt, so bleibt auch ein Krater mit r = 80 weit unter 1 ms. */
  private paintCircle(cx: number, cy: number, r: number, to: number): number {
    if (r < 0) return 0;
    let changed = 0;
    const r2 = r * r;
    const y0 = Math.max(0, cy - r);
    const y1 = Math.min(this.height - 1, cy + r);
    for (let y = y0; y <= y1; y++) {
      const dy = y - cy;
      const half = isqrt(r2 - dy * dy);
      const x0 = Math.max(0, cx - half);
      const x1 = Math.min(this.width - 1, cx + half);
      const row = y * this.width;
      for (let x = x0; x <= x1; x++) {
        const cur = this.mask[row + x]!;
        if (cur === ROCK || cur === to) continue;
        this.mask[row + x] = to;
        changed++;
      }
    }
    if (changed > 0) {
      this.version++;
      this.markUnsettled(cx - r, cx + r);
    }
    return changed;
  }

  private markUnsettled(x0: number, x1: number): void {
    const lo = Math.max(0, x0);
    const hi = Math.min(this.width - 1, x1);
    if (lo > hi) return;
    if (this.settleLo > this.settleHi) {
      this.settleLo = lo;
      this.settleHi = hi;
    } else {
      this.settleLo = Math.min(this.settleLo, lo);
      this.settleHi = Math.max(this.settleHi, hi);
    }
  }

  /** Ruht das Gelände, oder rutscht noch irgendwo Erde nach? */
  isSettled(): boolean {
    return this.settleLo > this.settleHi;
  }

  /**
   * Ein Tick Nachrutschen: Erde, unter der Luft ist, fällt um bis zu speed Pixel. Spalten sind
   * unabhängig voneinander, Fels bewegt sich nie. Gibt true zurück, wenn sich etwas bewegt hat.
   */
  settle(speed = SETTLE_SPEED): boolean {
    if (this.isSettled()) return false;
    const w = this.width;
    const m = this.mask;
    let lo = this.width;
    let hi = -1;
    for (let x = this.settleLo; x <= this.settleHi; x++) {
      let moved = false;
      for (let pass = 0; pass < speed; pass++) {
        let movedPass = false;
        // von unten nach oben: so fällt ein ganzer Stapel in einem Durchgang um 1 Pixel
        for (let i = (this.height - 2) * w + x; i >= 0; i -= w) {
          if (m[i] === DIRT && m[i + w] === AIR) {
            m[i + w] = DIRT;
            m[i] = AIR;
            movedPass = true;
          }
        }
        if (!movedPass) break;
        moved = true;
      }
      if (moved) {
        if (x < lo) lo = x;
        if (x > hi) hi = x;
      }
    }
    this.settleLo = lo;
    this.settleHi = hi;
    if (hi >= 0) this.version++;
    return hi >= 0;
  }

  /** Lässt alles sofort zur Ruhe kommen (z. B. für Tests und Bots, die vorausrechnen). */
  settleAll(): void {
    while (this.settle(this.height)) {
      /* weiter, bis nichts mehr fällt */
    }
  }

  /**
   * Hangneigung bei x als Winkel in Zehntelgrad, gemessen über die Spalten x - halfWidth bis x + halfWidth.
   * Positiv = steigt nach rechts an, negativ = fällt nach rechts ab. Bereich -900 bis 900, ganzzahlig, ohne atan.
   */
  surfaceSlope(x: number, halfWidth: number): number {
    const xl = clamp(x - halfWidth, 0, this.width - 1);
    const xr = clamp(x + halfWidth, 0, this.width - 1);
    const dx = xr - xl;
    if (dx === 0) return 0;
    const rise = this.surfaceY(xl) - this.surfaceY(xr); // y zeigt nach unten
    const a = slopeAngle(dx, Math.abs(rise));
    return rise < 0 ? -a : a;
  }

  clone(): Terrain {
    const t = new Terrain(this.width, this.height, this.mask.slice());
    t.version = this.version;
    t.settleLo = this.settleLo;
    t.settleHi = this.settleHi;
    return t;
  }

  /** Spaltenbereich, in dem noch Erde rutscht (für Speichern und Laden). */
  getSettleRange(): [number, number] {
    return [this.settleLo, this.settleHi];
  }

  setSettleRange(lo: number, hi: number): void {
    this.settleLo = lo;
    this.settleHi = hi;
  }

  addToHash(h: Hasher): void {
    h.int(this.width).int(this.height).int(this.settleLo).int(this.settleHi).bytes(this.mask);
  }
}

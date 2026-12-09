/**
 * Spielzustand und Tick. Die Simulation bekommt nur Eingaben (Input) und rechnet daraus
 * deterministisch den nächsten Zustand. 60 Ticks pro Sekunde.
 */
import { ANGLE_FULL, clamp } from './fixed';
import { Hasher } from './hash';
import {
  WIND_MAX,
  addProjectileToHash,
  explode,
  fire,
  impactDamage,
  stepProjectile,
  type Blast,
  type Explosion,
  type Projectile,
} from './projectile';
import { Rng } from './rng';
import {
  addTankToHash,
  applyGravity,
  createTank,
  drive,
  isSupported,
  unbury,
  type Tank,
} from './tank';
import { Terrain } from './terrain';
import { WEAPONS, weapon } from './weapons';

export const TICKS_PER_SECOND = 60;
/** So lange bleibt eine Explosion in der Liste (für die Anzeige), in Ticks. */
export const EXPLOSION_TICKS = 40;
/** So lange leuchtet die Randwand nach einem Abpraller, in Ticks. */
export const WALL_FLASH_TICKS = 45;

/** Eingabe eines Spielers für einen Tick. Andere Eingaben gibt es nicht. */
export interface Input {
  tankId: number;
  /** -1 links, 0 stehen, 1 rechts. */
  move: number;
  /** Zielwinkel in Zehntelgrad, 0 bis 3599. */
  angle: number;
  /** Kraft 0 bis 100. */
  power: number;
  /** Gewählte Waffe (Index in WEAPONS). */
  weaponId?: number;
  /** Schuss bestätigen: feuert mit Winkel und Kraft dieses Ticks. */
  confirm?: boolean;
}

export interface TankSetup {
  team: number;
  /** Startspalte in Pixeln. */
  col: number;
  /** Höchste Leben, Standard 200 (Game Creator: ×1 bis ×4). */
  hp?: number;
}

/**
 * Wer eine Explosion verursacht hat: ein Geschoss von shooter oder die Explosion des zerstörten
 * Panzers wreck. Nur für Beobachter (Statistik), geht nicht in die Prüfsumme.
 */
export type Cause = { shooter: number } | { wreck: number };

/** Beobachtet, was in der Welt passiert. Nur für die Anzeige, nicht Teil des Zustands. */
export interface WorldObserver {
  shot?(tankId: number): void;
  /** Der Panzer target hat durch die Explosion loss Leben plus Rüstung verloren. */
  damage?(cause: Cause, target: Tank, loss: number): void;
}

export class World {
  /** Beobachter, z. B. die Statistik. Wird nicht gespeichert und geht nicht in die Prüfsumme. */
  observer: WorldObserver | null = null;
  tick = 0;
  /** Wind von -WIND_MAX (nach links) bis WIND_MAX (nach rechts). Ab 1.7 neu pro Runde. */
  wind = 0;
  projectiles: Projectile[] = [];
  /** Wie viele Schüsse bisher abgefeuert wurden. Auch ein Schuss, der sofort aufschlägt, zählt. */
  shotsFired = 0;
  /** Letzte Explosionen, für die Anzeige; verschwinden nach EXPLOSION_TICKS. */
  explosions: Explosion[] = [];
  /** Abpraller an der Randwand, für das kurze Aufleuchten; verschwinden nach WALL_FLASH_TICKS. */
  wallFlashes: { side: number; y: number; tick: number }[] = [];
  /**
   * Spuren des letzten Schusses je Panzer, eine pro Geschoss, in Pixeln (x0, y0, x1, y1, …).
   * Sie bleiben stehen, bis derselbe Panzer erneut schießt. Nur für die Anzeige, nicht in der Prüfsumme.
   */
  readonly trails = new Map<number, number[][]>();

  constructor(
    readonly seed: number,
    readonly terrain: Terrain,
    readonly tanks: Tank[],
    readonly rng: Rng,
  ) {}

  static create(seed: number, setups: TankSetup[]): World {
    const terrain = Terrain.generate(seed);
    const tanks = setups.map((s, i) => createTank(i, s.team, s.col, terrain, s.hp));
    // eigener Zufallsstrom für das Spiel, getrennt vom Gelände-Generator
    const w = new World(seed, terrain, tanks, new Rng((seed ^ 0x5bd1e995) >>> 0));
    w.newWind();
    return w;
  }

  tank(id: number): Tank | undefined {
    return this.tanks.find((t) => t.id === id);
  }

  /** Neuer zufälliger Wind aus dem Spiel-Zufall. */
  newWind(max = WIND_MAX): void {
    this.wind = this.rng.int(-max, max);
  }

  /**
   * Feuert einen Schuss des Panzers ab. Solange noch ein Geschoss fliegt, geht das nicht,
   * außer mit together: Dann feuern im Zugsystem „gleichzeitig“ mehrere Panzer zugleich.
   */
  shoot(t: Tank, together = false): boolean {
    if (t.hp <= 0 || !isSupported(t, this.terrain)) return false;
    if (this.projectiles.length > 0 && !together) return false;
    const shots = fire(t, weapon(t.weapon));
    this.projectiles.push(...shots);
    this.shotsFired++;
    this.trails.set(
      t.id,
      shots.map((p) => p.trail),
    );
    this.observer?.shot?.(t.id);
    return true;
  }

  /** Explosion bei (x, y) in Pixeln: Schaden, Geländewirkung, Anzeige. */
  explodeAt(blast: Blast, x: number, y: number, cause: Cause): void {
    const obs = this.observer;
    explode(
      blast,
      x,
      y,
      this.terrain,
      this.tanks,
      obs?.damage ? (t, loss) => obs.damage!(cause, t, loss) : undefined,
    );
    this.explosions.push({ x, y, r: blast.radius, tick: this.tick });
  }

  /**
   * Ein Tick: Eingaben anwenden, Geschosse fliegen lassen, Erde nachrutschen lassen,
   * verschüttete Panzer hochsetzen, Panzer fallen lassen.
   */
  step(inputs: readonly Input[] = []): void {
    for (const input of inputs) {
      const t = this.tank(input.tankId);
      if (!t || t.hp <= 0) continue;
      t.angle = ((Math.trunc(input.angle) % ANGLE_FULL) + ANGLE_FULL) % ANGLE_FULL;
      t.power = clamp(Math.trunc(input.power), 0, 100);
      if (input.weaponId !== undefined) {
        t.weapon = clamp(Math.trunc(input.weaponId), 0, WEAPONS.length - 1);
      }
      drive(t, this.terrain, clamp(Math.trunc(input.move), -1, 1));
      if (input.confirm) this.shoot(t);
    }

    const flying: Projectile[] = [];
    for (const p of this.projectiles) {
      const r = stepProjectile(p, this.terrain, this.tanks, this.wind);
      if (r.kind === 'fly') {
        flying.push(p);
        if (r.wall) this.wallFlashes.push({ ...r.wall, tick: this.tick });
      } else if (r.kind === 'hit') {
        p.trail.push(r.x, r.y);
        // Direkter Panzertreffer einer Waffe, die keine Sprengwaffe ist: Schaden ja, Krater nein,
        // damit der Panzer nicht eingegraben wird (2.0). Aufbauen bleibt.
        const keepGround = r.tank && p.terrain === 'destroy' && !weapon(p.weapon).blastOnTank;
        this.explodeAt(
          {
            radius: p.radius,
            damage: impactDamage(p, r.x),
            terrain: keepGround ? 'none' : p.terrain,
          },
          r.x,
          r.y,
          { shooter: p.owner },
        );
      }
    }
    this.projectiles = flying;
    this.explosions = this.explosions.filter((e) => this.tick - e.tick < EXPLOSION_TICKS);
    this.wallFlashes = this.wallFlashes.filter((f) => this.tick - f.tick < WALL_FLASH_TICKS);

    this.terrain.settle();
    for (const t of this.tanks) {
      if (t.hp <= 0) continue;
      unbury(t, this.terrain);
      applyGravity(t, this.terrain);
    }
    this.tick++;
  }

  /** Ruht alles? (Kein Geschoss fliegt, keine Erde rutscht, kein Panzer fällt.) */
  isQuiet(): boolean {
    return (
      this.projectiles.length === 0 &&
      this.terrain.isSettled() &&
      this.tanks.every((t) => t.vy === 0)
    );
  }

  hash(): number {
    const h = new Hasher();
    h.int(this.seed).int(this.tick).int(this.rng.getState()).int(this.wind).int(this.shotsFired);
    this.terrain.addToHash(h);
    h.int(this.tanks.length);
    for (const t of this.tanks) addTankToHash(t, h);
    h.int(this.projectiles.length);
    for (const p of this.projectiles) addProjectileToHash(p, h);
    return h.digest();
  }
}

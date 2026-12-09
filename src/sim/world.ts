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
  stepProjectile,
  type Explosion,
  type Projectile,
  type ShotSpec,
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

export const TICKS_PER_SECOND = 60;
/** So lange bleibt eine Explosion in der Liste (für die Anzeige), in Ticks. */
export const EXPLOSION_TICKS = 40;

/** Eingabe eines Spielers für einen Tick. Andere Eingaben gibt es nicht. */
export interface Input {
  tankId: number;
  /** -1 links, 0 stehen, 1 rechts. */
  move: number;
  /** Zielwinkel in Zehntelgrad, 0 bis 3599. */
  angle: number;
  /** Kraft 0 bis 100. */
  power: number;
  /** Gewählte Waffe (ab Schritt 1.8). */
  weaponId?: number;
  /** Schuss bestätigen: feuert mit Winkel und Kraft dieses Ticks. */
  confirm?: boolean;
}

export interface TankSetup {
  team: number;
  /** Startspalte in Pixeln. */
  col: number;
}

export class World {
  tick = 0;
  /** Wind von -WIND_MAX (nach links) bis WIND_MAX (nach rechts). Ab 1.7 neu pro Runde. */
  wind = 0;
  projectiles: Projectile[] = [];
  /** Letzte Explosionen, für die Anzeige; verschwinden nach EXPLOSION_TICKS. */
  explosions: Explosion[] = [];
  /**
   * Spur des letzten Schusses je Panzer, in Pixeln (x0, y0, x1, y1, …). Sie bleibt stehen,
   * bis derselbe Panzer erneut schießt. Nur für die Anzeige, nicht in der Prüfsumme.
   */
  readonly trails = new Map<number, number[]>();

  constructor(
    readonly seed: number,
    readonly terrain: Terrain,
    readonly tanks: Tank[],
    readonly rng: Rng,
  ) {}

  static create(seed: number, setups: TankSetup[]): World {
    const terrain = Terrain.generate(seed);
    const tanks = setups.map((s, i) => createTank(i, s.team, s.col, terrain));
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

  /** Feuert einen Schuss des Panzers ab. Solange noch ein Geschoss fliegt, geht das nicht. */
  shoot(t: Tank): boolean {
    if (t.hp <= 0 || this.projectiles.length > 0 || !isSupported(t, this.terrain)) return false;
    const p = fire(t);
    this.projectiles.push(p);
    this.trails.set(t.id, p.trail);
    return true;
  }

  /** Explosion bei (x, y) in Pixeln: Krater, Schaden, Anzeige. */
  explodeAt(spec: ShotSpec, x: number, y: number): void {
    explode(spec, x, y, this.terrain, this.tanks);
    this.explosions.push({ x, y, r: spec.radius, tick: this.tick });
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
      drive(t, this.terrain, clamp(Math.trunc(input.move), -1, 1));
      if (input.confirm) this.shoot(t);
    }

    const flying: Projectile[] = [];
    for (const p of this.projectiles) {
      const r = stepProjectile(p, this.terrain, this.tanks, this.wind);
      if (r.kind === 'fly') flying.push(p);
      else if (r.kind === 'hit') {
        p.trail.push(r.x, r.y);
        this.explodeAt(p.spec, r.x, r.y);
      }
    }
    this.projectiles = flying;
    this.explosions = this.explosions.filter((e) => this.tick - e.tick < EXPLOSION_TICKS);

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
    h.int(this.seed).int(this.tick).int(this.rng.getState()).int(this.wind);
    this.terrain.addToHash(h);
    h.int(this.tanks.length);
    for (const t of this.tanks) addTankToHash(t, h);
    h.int(this.projectiles.length);
    for (const p of this.projectiles) addProjectileToHash(p, h);
    return h.digest();
  }
}

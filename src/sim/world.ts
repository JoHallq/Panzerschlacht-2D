/**
 * Spielzustand und Tick. Die Simulation bekommt nur Eingaben (Input) und rechnet daraus
 * deterministisch den nächsten Zustand. 60 Ticks pro Sekunde.
 */
import { ANGLE_FULL, clamp } from './fixed';
import { Hasher } from './hash';
import { Rng } from './rng';
import { addTankToHash, applyGravity, createTank, drive, type Tank } from './tank';
import { Terrain } from './terrain';

export const TICKS_PER_SECOND = 60;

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
  /** Schuss bestätigen (ab Schritt 1.6). */
  confirm?: boolean;
}

export interface TankSetup {
  team: number;
  /** Startspalte in Pixeln. */
  col: number;
}

export class World {
  tick = 0;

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
    return new World(seed, terrain, tanks, new Rng((seed ^ 0x5bd1e995) >>> 0));
  }

  tank(id: number): Tank | undefined {
    return this.tanks.find((t) => t.id === id);
  }

  /** Ein Tick: Eingaben anwenden, Erde nachrutschen lassen, Panzer fallen lassen. */
  step(inputs: readonly Input[] = []): void {
    for (const input of inputs) {
      const t = this.tank(input.tankId);
      if (!t || t.hp <= 0) continue;
      t.angle = ((Math.trunc(input.angle) % ANGLE_FULL) + ANGLE_FULL) % ANGLE_FULL;
      t.power = clamp(Math.trunc(input.power), 0, 100);
      drive(t, this.terrain, clamp(Math.trunc(input.move), -1, 1));
    }
    this.terrain.settle();
    for (const t of this.tanks) if (t.hp > 0) applyGravity(t, this.terrain);
    this.tick++;
  }

  /** Ruht alles? (Keine Erde rutscht, kein Panzer fällt.) */
  isQuiet(): boolean {
    return this.terrain.isSettled() && this.tanks.every((t) => t.vy === 0);
  }

  hash(): number {
    const h = new Hasher();
    h.int(this.seed).int(this.tick).int(this.rng.getState());
    this.terrain.addToHash(h);
    h.int(this.tanks.length);
    for (const t of this.tanks) addTankToHash(t, h);
    return h.digest();
  }
}

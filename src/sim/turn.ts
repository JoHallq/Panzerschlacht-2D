/**
 * Zugablauf im Modus „einzeln“: Planen → Auflösen → Nächster.
 *
 * Planen: Der Panzer am Zug fährt und zielt, bis er schießt oder die Zeit abläuft.
 * Auflösen: Es wird gewartet, bis alles ruht (Flug, Explosionen, Erde, fallende Panzer).
 * Zerstörte Panzer explodieren dann (30 Schaden plus Krater), danach wird erneut gewartet.
 * Steht nur noch ein Team, ist das Match vorbei. Sonst ist der nächste lebende Panzer dran.
 * Eine Runde ist um, wenn jeder einmal dran war; dann gibt es neuen Wind.
 */
import { Hasher } from './hash';
import { WIND_MAX, type Blast } from './projectile';
import { refuel, tankFoot, tankCol, type Tank } from './tank';
import { TICKS_PER_SECOND, World, type Input, type TankSetup } from './world';

/** Explosion eines zerstörten Panzers: 30 Schaden in kleinem Radius, dazu ein Krater. */
export const WRECK_EXPLOSION: Blast = { radius: 24, damage: 30, terrain: 'destroy' };
/** So lange ruht alles nach dem Auflösen, bevor der Nächste dran ist (Explosion ansehen), in Ticks. */
export const RESOLVE_PAUSE = 40;

export type Phase = 'plan' | 'resolve' | 'over';

export interface MatchOptions {
  /** Zeit zum Fahren und Zielen, 20 bis 40 Sekunden. */
  turnSeconds?: number;
  /** Höchste Windstärke, 0 = kein Wind. */
  windMax?: number;
}

/** Zugzustand eines Matches zum Speichern; die Welt wird getrennt gespeichert. */
export interface MatchState {
  phase: Phase;
  current: number;
  round: number;
  timer: number;
  quietTicks: number;
  winner: number;
  hadTurn: number[];
}

export class Match {
  phase: Phase = 'plan';
  /** Panzer am Zug (id). */
  current: number;
  /** Runde, beginnt bei 1. */
  round = 1;
  /** Verbleibende Ticks der Planungsphase. */
  timer: number;
  /** Ticks, die das Auflösen schon ruht. */
  quietTicks = 0;
  /** Siegerteam, -1 bei Unentschieden; nur gültig, wenn phase === 'over'. */
  winner = -1;
  /** Wer in dieser Runde schon dran war. */
  private hadTurn = new Set<number>();
  readonly turnTicks: number;
  readonly windMax: number;

  /**
   * Neues Match auf der Welt: Wind und Startspieler kommen aus dem Spiel-Zufall.
   * Mit restore wird stattdessen ein gespeicherter Zugzustand übernommen (ohne Zufall zu ziehen).
   */
  constructor(
    readonly world: World,
    options: MatchOptions = {},
    restore?: MatchState,
  ) {
    const seconds = Math.min(40, Math.max(20, options.turnSeconds ?? 30));
    this.turnTicks = seconds * TICKS_PER_SECOND;
    this.windMax = options.windMax ?? WIND_MAX;
    if (restore) {
      this.phase = restore.phase;
      this.current = restore.current;
      this.round = restore.round;
      this.timer = restore.timer;
      this.quietTicks = restore.quietTicks;
      this.winner = restore.winner;
      this.hadTurn = new Set(restore.hadTurn);
      return;
    }
    this.world.newWind(this.windMax);
    // Wer anfängt, entscheidet der Spiel-Zufall
    const alive = this.alive();
    this.current = alive[world.rng.below(alive.length)]!.id;
    this.timer = this.turnTicks;
    this.beginTurn();
  }

  static create(seed: number, setups: TankSetup[], options?: MatchOptions): Match {
    return new Match(World.create(seed, setups), options);
  }

  alive(): Tank[] {
    return this.world.tanks.filter((t) => t.hp > 0);
  }

  currentTank(): Tank {
    return this.world.tank(this.current)!;
  }

  /** Ein Tick. Eingaben zählen nur in der Planungsphase und nur vom Panzer am Zug. */
  step(inputs: readonly Input[] = []): void {
    const w = this.world;
    if (this.phase === 'plan') {
      const shots = w.shotsFired;
      w.step(inputs.filter((i) => i.tankId === this.current));
      // auch ein Schuss, der noch im selben Tick aufschlägt (z. B. direkt in den Boden), beendet den Zug
      if (w.shotsFired > shots) this.startResolve();
      else if (--this.timer <= 0) this.startResolve();
      return;
    }
    w.step();
    if (this.phase !== 'resolve') return;
    if (!w.isQuiet()) {
      this.quietTicks = 0;
      return;
    }
    // Ruhe: erst zerstörte Panzer explodieren lassen, dann warten, bis auch das vorbei ist
    const wrecks = w.tanks.filter((t) => t.hp <= 0 && !t.exploded);
    if (wrecks.length > 0) {
      for (const t of wrecks) {
        t.exploded = true;
        w.explodeAt(WRECK_EXPLOSION, tankCol(t), tankFoot(t) - 6);
      }
      this.quietTicks = 0;
      return;
    }
    if (++this.quietTicks < RESOLVE_PAUSE) return;
    this.endResolve();
  }

  private startResolve(): void {
    this.phase = 'resolve';
    this.quietTicks = 0;
  }

  private endResolve(): void {
    const teams = new Set(this.alive().map((t) => t.team));
    if (teams.size <= 1) {
      this.phase = 'over';
      this.winner = teams.size === 1 ? [...teams][0]! : -1;
      return;
    }
    this.nextTurn();
  }

  /** Nächster lebender Panzer nach id-Reihenfolge; ist jeder dran gewesen, beginnt eine neue Runde. */
  private nextTurn(): void {
    const tanks = this.world.tanks;
    const start = tanks.findIndex((t) => t.id === this.current);
    let next: Tank | undefined;
    for (let k = 1; k <= tanks.length; k++) {
      const t = tanks[(start + k) % tanks.length]!;
      if (t.hp > 0) {
        next = t;
        break;
      }
    }
    if (!next) return;
    // Reihum: Kommt einer dran, der in dieser Runde schon dran war, waren es alle
    if (this.hadTurn.has(next.id)) {
      this.round++;
      this.hadTurn.clear();
      this.world.newWind(this.windMax);
    }
    this.current = next.id;
    this.beginTurn();
  }

  private beginTurn(): void {
    this.phase = 'plan';
    this.timer = this.turnTicks;
    this.hadTurn.add(this.current);
    refuel(this.currentTank());
  }

  /** Verbleibende Planungszeit in ganzen Sekunden (aufgerundet), für die Anzeige. */
  secondsLeft(): number {
    return Math.ceil(this.timer / TICKS_PER_SECOND);
  }

  /** Zugzustand zum Speichern (ohne Welt). */
  state(): MatchState {
    return {
      phase: this.phase,
      current: this.current,
      round: this.round,
      timer: this.timer,
      quietTicks: this.quietTicks,
      winner: this.winner,
      hadTurn: [...this.hadTurn].sort((a, b) => a - b),
    };
  }

  hash(): number {
    const h = new Hasher();
    h.int(this.world.hash()).string(this.phase).int(this.current).int(this.round);
    h.int(this.timer).int(this.quietTicks).int(this.winner);
    h.ints([...this.hadTurn].sort((a, b) => a - b));
    return h.digest();
  }
}

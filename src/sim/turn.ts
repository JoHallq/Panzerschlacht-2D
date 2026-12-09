/**
 * Zugablauf: Planen → Auflösen → Nächster.
 *
 * Zugsystem „einzeln“: Ein Panzer nach dem anderen. Die Teams wechseln sich ab (A1, B1, A2, B2, …),
 * innerhalb eines Teams geht es reihum; ein kleineres Team kommt dadurch öfter dran (2.1).
 * Zugsystem „gleichzeitig“: Alle lebenden Panzer eines Teams planen zugleich, im Alle-gegen-alle
 * (jedes Team hat einen Panzer) alle auf einmal. Bestätigen loggt den Schuss ein; sind alle
 * eingeloggt oder ist die Zeit um, feuern alle eingeloggten Schüsse zugleich (2.2).
 *
 * Planen: Die aktiven Panzer fahren und zielen, bis geschossen wird oder die Zeit abläuft.
 * Auflösen: Es wird gewartet, bis alles ruht (Flug, Explosionen, Erde, fallende Panzer).
 * Zerstörte Panzer explodieren dann (30 Schaden plus Krater), danach wird erneut gewartet.
 * Steht nur noch ein Team, ist das Match vorbei. Sonst kommt der nächste Zug.
 * Eine Runde ist um, wenn jeder lebende Panzer einmal dran war; dann gibt es neuen Wind.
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
export type TurnMode = 'einzeln' | 'gleichzeitig';

export interface MatchOptions {
  /** Zeit zum Fahren und Zielen, 20 bis 40 Sekunden. */
  turnSeconds?: number;
  /** Höchste Windstärke, 0 = kein Wind. */
  windMax?: number;
  /** Rundenlimit: nach so vielen Runden ist Schluss, 0 = ohne Limit (2.3). */
  roundLimit?: number;
  /** Zugsystem, Standard „einzeln“. */
  turnMode?: TurnMode;
}

/** Ein eingeloggter Schuss im Zugsystem „gleichzeitig“. */
export interface LockedShot {
  tankId: number;
  angle: number;
  power: number;
  weapon: number;
}

/** Zugzustand eines Matches zum Speichern; die Welt wird getrennt gespeichert. */
export interface MatchState {
  phase: Phase;
  current: number;
  active: number[];
  round: number;
  turn: number;
  timer: number;
  quietTicks: number;
  winner: number;
  hadTurn: number[];
  /** Je Team der Panzer, der zuletzt dran war: [team, id]. */
  lastOfTeam: [number, number][];
  locked: LockedShot[];
}

export class Match {
  phase: Phase = 'plan';
  /** Erster Panzer am Zug (id); bei „gleichzeitig“ der mit der kleinsten id unter den aktiven. */
  current = -1;
  /** Alle Panzer, die gerade planen dürfen (ids, aufsteigend). */
  active: number[] = [];
  /** Runde, beginnt bei 1. */
  round = 1;
  /** Zähler der Züge, der erste Zug ist 1. */
  turn = 0;
  /** Verbleibende Ticks der Planungsphase. */
  timer: number;
  /** Ticks, die das Auflösen schon ruht. */
  quietTicks = 0;
  /** Siegerteam, -1 bei Unentschieden; nur gültig, wenn phase === 'over'. */
  winner = -1;
  /** Wer in dieser Runde schon dran war. */
  private hadTurn = new Set<number>();
  private lastOfTeam = new Map<number, number>();
  private locked: LockedShot[] = [];
  readonly turnTicks: number;
  readonly windMax: number;
  readonly turnMode: TurnMode;
  readonly roundLimit: number;
  /** Alle Teams, aufsteigend. */
  readonly teams: readonly number[];
  /** Alle gegen alle: jedes Team hat genau einen Panzer. */
  readonly ffa: boolean;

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
    this.turnMode = options.turnMode ?? 'einzeln';
    this.roundLimit = Math.max(0, options.roundLimit ?? 0);
    this.teams = [...new Set(world.tanks.map((t) => t.team))].sort((a, b) => a - b);
    this.ffa = this.teams.length === world.tanks.length;
    this.timer = this.turnTicks;
    if (restore) {
      this.phase = restore.phase;
      this.current = restore.current;
      this.active = [...restore.active];
      this.round = restore.round;
      this.turn = restore.turn;
      this.timer = restore.timer;
      this.quietTicks = restore.quietTicks;
      this.winner = restore.winner;
      this.hadTurn = new Set(restore.hadTurn);
      this.lastOfTeam = new Map(restore.lastOfTeam);
      this.locked = restore.locked.map((l) => ({ ...l }));
      return;
    }
    this.world.newWind(this.windMax);
    // Wer anfängt, entscheidet der Spiel-Zufall
    const alive = this.alive();
    this.beginTurn(alive[world.rng.below(alive.length)]!);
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

  /** Darf der Panzer gerade planen (fahren, zielen, bestätigen)? */
  isActive(id: number): boolean {
    return this.phase === 'plan' && this.active.includes(id) && !this.isLocked(id);
  }

  /** Hat der Panzer seinen Schuss in diesem Zug schon eingeloggt („gleichzeitig“)? */
  isLocked(id: number): boolean {
    return this.locked.some((l) => l.tankId === id);
  }

  /** Ein Tick. Eingaben zählen nur in der Planungsphase und nur von aktiven Panzern. */
  step(inputs: readonly Input[] = []): void {
    const w = this.world;
    if (this.phase === 'plan') {
      if (this.turnMode === 'gleichzeitig') this.planTogether(inputs);
      else this.planSingle(inputs);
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
        w.explodeAt(WRECK_EXPLOSION, tankCol(t), tankFoot(t) - 6, { wreck: t.id });
      }
      this.quietTicks = 0;
      return;
    }
    if (++this.quietTicks < RESOLVE_PAUSE) return;
    this.endResolve();
  }

  private planSingle(inputs: readonly Input[]): void {
    const w = this.world;
    const shots = w.shotsFired;
    w.step(inputs.filter((i) => i.tankId === this.current));
    // auch ein Schuss, der noch im selben Tick aufschlägt (z. B. direkt in den Boden), beendet den Zug
    if (w.shotsFired > shots) this.startResolve();
    else if (--this.timer <= 0) this.startResolve();
  }

  private planTogether(inputs: readonly Input[]): void {
    const mine = inputs.filter((i) => this.isActive(i.tankId));
    this.world.step(mine.map((i) => ({ ...i, confirm: false })));
    for (const i of mine) {
      const t = this.world.tank(i.tankId)!;
      if (i.confirm && t.hp > 0 && !this.isLocked(t.id)) {
        this.locked.push({ tankId: t.id, angle: t.angle, power: t.power, weapon: t.weapon });
      }
    }
    const allLocked = this.active.every(
      (id) => this.isLocked(id) || !(this.world.tank(id)!.hp > 0),
    );
    if (allLocked || --this.timer <= 0) {
      this.fireLocked();
      this.startResolve();
    }
  }

  /** Alle eingeloggten Schüsse zugleich abfeuern, in id-Reihenfolge. */
  private fireLocked(): void {
    for (const l of [...this.locked].sort((a, b) => a.tankId - b.tankId)) {
      const t = this.world.tank(l.tankId)!;
      t.angle = l.angle;
      t.power = l.power;
      t.weapon = l.weapon;
      this.world.shoot(t, true);
    }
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

  /** Rundenlimit erreicht: Es gewinnt das Team mit den meisten Rest-Leben plus Rüstung (2.3). */
  private finishByLife(): void {
    const rest = new Map<number, number>();
    for (const t of this.alive()) rest.set(t.team, (rest.get(t.team) ?? 0) + t.hp + t.armor);
    const best = Math.max(...rest.values());
    const top = [...rest.entries()].filter(([, v]) => v === best);
    this.phase = 'over';
    this.winner = top.length === 1 ? top[0]![0] : -1;
  }

  /**
   * Nächster Zug: das nächste Team mit lebenden Panzern, darin der nächste nach dem, der zuletzt
   * dran war. Waren alle lebenden Panzer in dieser Runde schon dran, beginnt eine neue Runde.
   */
  private nextTurn(): void {
    const team = this.world.tank(this.current)!.team;
    const start = this.teams.indexOf(team);
    let next: Tank | undefined;
    for (let k = 1; k <= this.teams.length && !next; k++) {
      const tm = this.teams[(start + k) % this.teams.length]!;
      const members = this.alive().filter((t) => t.team === tm);
      if (members.length === 0) continue;
      const last = this.lastOfTeam.get(tm) ?? -1;
      next = members.find((t) => t.id > last) ?? members[0];
    }
    if (!next) return;
    if (this.alive().every((t) => this.hadTurn.has(t.id))) {
      if (this.roundLimit > 0 && this.round >= this.roundLimit) {
        this.finishByLife();
        return;
      }
      this.round++;
      this.hadTurn.clear();
      this.world.newWind(this.windMax);
    }
    this.beginTurn(next);
  }

  private beginTurn(first: Tank): void {
    this.phase = 'plan';
    this.timer = this.turnTicks;
    this.turn++;
    this.locked = [];
    if (this.turnMode === 'gleichzeitig') {
      this.active = this.alive()
        .filter((t) => this.ffa || t.team === first.team)
        .map((t) => t.id);
    } else {
      this.active = [first.id];
    }
    this.current = this.active[0]!;
    if (this.turnMode === 'einzeln') this.lastOfTeam.set(first.team, first.id);
    for (const id of this.active) {
      this.hadTurn.add(id);
      refuel(this.world.tank(id)!);
    }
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
      active: [...this.active],
      round: this.round,
      turn: this.turn,
      timer: this.timer,
      quietTicks: this.quietTicks,
      winner: this.winner,
      hadTurn: [...this.hadTurn].sort((a, b) => a - b),
      lastOfTeam: [...this.lastOfTeam.entries()].sort((a, b) => a[0] - b[0]),
      locked: this.locked.map((l) => ({ ...l })),
    };
  }

  hash(): number {
    const h = new Hasher();
    h.int(this.world.hash()).string(this.phase).int(this.current).int(this.round);
    h.int(this.turn).int(this.timer).int(this.quietTicks).int(this.winner);
    h.string(this.turnMode).int(this.roundLimit).ints(this.active);
    h.ints([...this.hadTurn].sort((a, b) => a - b));
    for (const [team, id] of [...this.lastOfTeam.entries()].sort((a, b) => a[0] - b[0])) {
      h.int(team).int(id);
    }
    for (const l of this.locked) h.int(l.tankId).int(l.angle).int(l.power).int(l.weapon);
    return h.digest();
  }
}

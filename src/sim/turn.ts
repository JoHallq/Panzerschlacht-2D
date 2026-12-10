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
import {
  STANDARD_PUNKTE_RUNDEN,
  JUGGERNAUT_WAFFEN_FAKTOR,
  juggernautNachZug,
  naechsterImJuggernaut,
  siegerNachLeben,
  siegerNachPunkten,
  starteJuggernaut,
  type SpielModus,
} from './modus';
import { objekteNeueRunde } from './objektePlatz';
import type { ObjekteOptionen } from './objekte';
import { WIND_MAX, type Blast } from './projectile';
import { hatWaffe, nachschub, verteileStart, type WaffenPool } from './vorrat';
import { refuel, tankFoot, tankCol, type Tank } from './tank';
import type { MapParams } from './terrain';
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
  /** Spielart (2.12): normal, Punkte-Modus oder Juggernaut; die beiden letzten spielen mit Rundenlimit. */
  modus?: SpielModus;
  /** Map-Parameter (2.15); ohne den alten Zufalls-Generator und ohne Startplatz-Korrektur. */
  map?: MapParams;
  /** Map-Objekte (2.9, 2.10, 2.13): Bumper, x2-/x3-Felder, Portale. Ohne Angabe keine. */
  objekte?: Partial<ObjekteOptionen>;
  /**
   * Waffen-Pool (2.8): Eigener Pool, Ganzer Pool (je 12 gezogene Einmal-Waffen) oder Alle Waffen
   * (unbegrenzt). Ohne Angabe wird nichts gezogen und jeder Panzer darf jede Waffe (Tests).
   */
  waffen?: WaffenPool;
  /** Jeder Panzer startet mit je einem Stück von jedem Item (2.11, bis es Kisten gibt). */
  items?: boolean;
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
  /** Juggernaut: Jäger-Züge seit dem letzten Zug des Juggernauts und der zuletzt dran gewesene Jäger. */
  jaegerZuege: number;
  lastJaeger: number;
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
  private jaegerZuege = 0;
  private lastJaeger = -1;
  readonly turnTicks: number;
  readonly windMax: number;
  readonly turnMode: TurnMode;
  readonly roundLimit: number;
  readonly modus: SpielModus;
  /** Waffen-Pool, null = nichts gezogen (siehe MatchOptions.waffen). */
  readonly waffen: WaffenPool | null;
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
    this.modus = options.modus ?? 'normal';
    this.waffen = options.waffen ?? null;
    world.modus.art = this.modus;
    // Juggernaut: Jäger ziehen einzeln nacheinander; Spielarten brauchen ein Rundenlimit
    this.turnMode = this.modus === 'juggernaut' ? 'einzeln' : (options.turnMode ?? 'einzeln');
    const limit = Math.max(0, options.roundLimit ?? 0);
    this.roundLimit = this.modus !== 'normal' && limit === 0 ? STANDARD_PUNKTE_RUNDEN : limit;
    this.teams = [...new Set(world.tanks.map((t) => t.team))].sort((a, b) => a - b);
    this.ffa = this.modus === 'juggernaut' || this.teams.length === world.tanks.length;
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
      this.jaegerZuege = restore.jaegerZuege;
      this.lastJaeger = restore.lastJaeger;
      return;
    }
    this.world.newWind(this.windMax);
    // Wer anfängt, entscheidet der Spiel-Zufall; im Juggernaut-Modus erst, wer Juggernaut wird
    if (this.modus === 'juggernaut') starteJuggernaut(world, world.rng.below(world.tanks.length));
    if (this.waffen || options.items) this.verteile(options.items ?? false);
    const alive = this.alive().filter((t) => t.id !== world.modus.juggernaut);
    this.beginTurn(alive[world.rng.below(alive.length)]!);
  }

  static create(seed: number, setups: TankSetup[], options?: MatchOptions): Match {
    return new Match(World.create(seed, setups, options?.map, options?.objekte), options);
  }

  /** So viele Waffen zieht der Panzer im Verhältnis zum Normalfall (Juggernaut doppelt, ab 2.8). */
  waffenFaktor(id: number): number {
    return this.modus === 'juggernaut' && id === this.world.modus.juggernaut
      ? JUGGERNAUT_WAFFEN_FAKTOR
      : 1;
  }

  /** Anfangsvorrat ziehen (2.8) und Start-Items verteilen (2.11). */
  private verteile(items: boolean): void {
    const faktor = (id: number): number => this.waffenFaktor(id);
    if (this.waffen) verteileStart(this.world.tanks, this.world.rng, this.waffen, items, faktor);
    else for (const t of this.world.tanks) if (items) t.items = t.items.map(() => 1);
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
      if (i.confirm && t.hp > 0 && !this.isLocked(t.id) && hatWaffe(t, t.weapon)) {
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
    if (this.modus === 'juggernaut' && juggernautNachZug(this.world)) this.jaegerZuege = 0;
    const teams = new Set(this.alive().map((t) => t.team));
    if (teams.size <= 1) {
      this.phase = 'over';
      this.winner = teams.size === 1 ? [...teams][0]! : -1;
      return;
    }
    this.nextTurn();
  }

  /** Rundenlimit erreicht: Es gewinnt, wer die meisten Punkte hat, sonst das Team mit den meisten Rest-Leben (2.3). */
  private finishByLimit(): void {
    this.phase = 'over';
    this.winner =
      this.modus === 'normal' ? siegerNachLeben(this.world) : siegerNachPunkten(this.world);
  }

  /**
   * Nächster Zug: das nächste Team mit lebenden Panzern, darin der nächste nach dem, der zuletzt
   * dran war. Waren alle lebenden Panzer in dieser Runde schon dran, beginnt eine neue Runde.
   */
  private nextTurn(): void {
    const jug = this.modus === 'juggernaut';
    const next = jug
      ? naechsterImJuggernaut(this.world, this.jaegerZuege, this.lastJaeger)
      : this.naechstesTeam();
    if (!next) return;
    // Im Juggernaut-Modus zählt eine Runde, wenn alle Jäger dran waren (er selbst kommt öfter)
    const juggernaut = this.world.modus.juggernaut;
    if (this.alive().every((t) => this.hadTurn.has(t.id) || (jug && t.id === juggernaut))) {
      if (this.roundLimit > 0 && this.round >= this.roundLimit) {
        this.finishByLimit();
        return;
      }
      this.round++;
      this.hadTurn.clear();
      this.world.newWind(this.windMax);
      objekteNeueRunde(this.world);
      nachschub(this.world.tanks, this.world.rng, this.round, (id) => this.waffenFaktor(id));
    }
    this.beginTurn(next);
  }

  /** Das nächste Team mit lebenden Panzern, darin der nächste nach dem, der zuletzt dran war. */
  private naechstesTeam(): Tank | undefined {
    const start = this.teams.indexOf(this.world.tank(this.current)!.team);
    for (let k = 1; k <= this.teams.length; k++) {
      const tm = this.teams[(start + k) % this.teams.length]!;
      const members = this.alive().filter((t) => t.team === tm);
      if (members.length === 0) continue;
      const last = this.lastOfTeam.get(tm) ?? -1;
      return members.find((t) => t.id > last) ?? members[0];
    }
    return undefined;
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
    if (this.modus === 'juggernaut') {
      const istJug = first.id === this.world.modus.juggernaut;
      this.jaegerZuege = istJug ? 0 : this.jaegerZuege + 1;
      if (!istJug) this.lastJaeger = first.id;
    }
    for (const id of this.active) {
      this.hadTurn.add(id);
      refuel(this.world.tank(id)!);
      this.world.tank(id)!.schild = false; // Item Schild hält nur bis zum eigenen nächsten Zug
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
      jaegerZuege: this.jaegerZuege,
      lastJaeger: this.lastJaeger,
    };
  }

  hash(): number {
    const h = new Hasher();
    h.int(this.world.hash()).string(this.phase).int(this.current).int(this.round);
    h.int(this.turn).int(this.timer).int(this.quietTicks).int(this.winner);
    h.string(this.turnMode).int(this.roundLimit).ints(this.active);
    h.string(this.modus).int(this.jaegerZuege).int(this.lastJaeger);
    h.ints([...this.hadTurn].sort((a, b) => a - b));
    for (const [team, id] of [...this.lastOfTeam.entries()].sort((a, b) => a[0] - b[0])) {
      h.int(team).int(id);
    }
    for (const l of this.locked) h.int(l.tankId).int(l.angle).int(l.power).int(l.weapon);
    return h.digest();
  }
}

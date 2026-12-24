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
import { gibAuf } from './aufgeben';
import { Hasher } from './hash';
import { matchRegeln, naechstesTeam } from './matchRegeln';
import {
  JUGGERNAUT_WAFFEN_FAKTOR,
  juggernautNachZug,
  naechsterImJuggernaut,
  siegerNachLeben,
  siegerNachPunkten,
  starteJuggernaut,
  type SpielModus,
} from './modus';
import { bossNachZug, bossZugBeginn } from './boss';
import { lavaBrennt, lavaSteigt, neueLava } from './lava';
import { setzeUmgebung } from './umgebung';
import { zugBonus } from './techtree';
import { objekteNeueRunde } from './objektePlatz';
import type { Blast } from './projectile';
import { feuereEingeloggte, planeGleichzeitig } from './gleichzeitig';
import { nachschub, verteileStart, type WaffenPool } from './vorrat';
import type { LockedShot, MatchOptions, MatchState, Phase, TurnMode } from './matchTypen';
import { refuel, tankFoot, tankCol, type Tank } from './tank';
import { TICKS_PER_SECOND, World, type Input, type TankSetup } from './world';

/** Explosion eines zerstörten Panzers: 30 Schaden in kleinem Radius, dazu ein Krater. */
export const WRECK_EXPLOSION: Blast = { radius: 24, damage: 30, terrain: 'destroy' };
/** So lange ruht alles nach dem Auflösen, bevor der Nächste dran ist (Explosion ansehen), in Ticks. */
export const RESOLVE_PAUSE = 40;
/** Im Training ist nur dieser Panzer (der Mensch) am Zug, alle anderen sind Dummys. */
export const TRAINING_SPIELER = 0;

export type { LockedShot, MatchOptions, MatchState, Phase, TurnMode } from './matchTypen';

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
    const r = matchRegeln(world, options);
    this.turnTicks = r.turnTicks;
    this.windMax = r.windMax;
    this.modus = r.modus;
    this.waffen = r.waffen;
    this.turnMode = r.turnMode;
    this.roundLimit = r.roundLimit;
    this.teams = r.teams;
    this.ffa = r.ffa;
    world.modus.art = this.modus;
    const training = this.modus === 'training';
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
    // beim Laden stehen Umgebung und Lava schon in der Welt, nur ein neues Match setzt sie
    setzeUmgebung(world, r.umgebung);
    world.lava = neueLava(r.lavaAb);
    this.world.newWind(this.windMax);
    // Wer anfängt, entscheidet der Spiel-Zufall; im Juggernaut-Modus erst, wer Juggernaut wird
    if (this.modus === 'juggernaut') starteJuggernaut(world, world.rng.below(world.tanks.length));
    if (this.waffen || options.items) this.verteile(options.items ?? false);
    if (training) {
      this.beginTurn(world.tank(TRAINING_SPIELER)!);
      return;
    }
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
    if (this.phase !== 'over') {
      const weg = gibAuf(w, inputs);
      if (weg.length > 0) this.locked = this.locked.filter((l) => !weg.includes(l.tankId));
      // der Juggernaut gibt auf: der Zug endet sofort, damit ein neuer Juggernaut bestimmt wird
      if (
        this.phase === 'plan' &&
        weg.includes(w.modus.juggernaut) &&
        this.modus === 'juggernaut'
      ) {
        feuereEingeloggte(w, this.locked);
        this.startResolve();
      }
    }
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
    // am Ende der Runde brennt die Lava; danach noch einmal warten (Zahlen, Wracks)
    if (this.rundeUm() && lavaBrennt(w, this.round)) {
      this.quietTicks = 0;
      return;
    }
    this.endResolve();
  }

  private planSingle(inputs: readonly Input[]): void {
    const w = this.world;
    const shots = w.shotsFired;
    w.step(inputs.filter((i) => i.tankId === this.current));
    // auch ein Schuss, der noch im selben Tick aufschlägt (z. B. direkt in den Boden), beendet den Zug
    if (w.shotsFired > shots) this.startResolve();
    else if (--this.timer <= 0 || w.tank(this.current)!.hp <= 0) this.startResolve(); // Zeit um oder aufgegeben
  }

  private planTogether(inputs: readonly Input[]): void {
    const aktiv = (id: number): boolean => this.isActive(id);
    const alle = planeGleichzeitig(this.world, this.active, this.locked, inputs, aktiv);
    if (alle || --this.timer <= 0) {
      feuereEingeloggte(this.world, this.locked);
      this.startResolve();
    }
  }

  private startResolve(): void {
    this.phase = 'resolve';
    this.quietTicks = 0;
  }

  private endResolve(): void {
    if (this.modus === 'juggernaut' && juggernautNachZug(this.world)) this.jaegerZuege = 0;
    const teams = new Set(this.alive().map((t) => t.team));
    // Boss (sim/boss.ts): Schild rückt vor; ein wütender Boss bekommt gleich noch einen Zug,
    // der weder die Runde noch die Reihenfolge berührt (nur einzeln, nur normale Spielart)
    const extra = bossNachZug(
      this.world,
      this.active,
      teams.size > 1,
      this.turnMode === 'einzeln' && this.modus === 'normal',
    );
    if (extra) {
      this.beginTurn(extra);
      return;
    }
    if (teams.size <= 1) {
      this.phase = 'over';
      this.winner = teams.size === 1 ? [...teams][0]! : -1;
      return;
    }
    this.nextTurn();
  }

  /**
   * Waren alle lebenden Panzer in dieser Runde schon dran? Im Juggernaut-Modus zählen nur die
   * Jäger (er selbst kommt öfter); im Training ist jeder Zug eine neue Runde.
   */
  private rundeUm(): boolean {
    if (this.modus === 'training') return true;
    const jug = this.modus === 'juggernaut' ? this.world.modus.juggernaut : -1;
    return this.alive().every((t) => this.hadTurn.has(t.id) || t.id === jug);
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
    const training = this.modus === 'training';
    const next = training
      ? this.world.tank(TRAINING_SPIELER)
      : jug
        ? naechsterImJuggernaut(this.world, this.jaegerZuege, this.lastJaeger)
        : naechstesTeam(this.world, this.teams, this.current, this.lastOfTeam);
    if (!next) return;
    if (this.rundeUm()) {
      if (this.roundLimit > 0 && this.round >= this.roundLimit) {
        this.finishByLimit();
        return;
      }
      this.round++;
      this.hadTurn.clear();
      this.world.newWind(this.windMax);
      lavaSteigt(this.world, this.round);
      objekteNeueRunde(this.world);
      nachschub(this.world.tanks, this.world.rng, this.round, (id) => this.waffenFaktor(id));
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
    if (this.modus === 'juggernaut') {
      const istJug = first.id === this.world.modus.juggernaut;
      this.jaegerZuege = istJug ? 0 : this.jaegerZuege + 1;
      if (!istJug) this.lastJaeger = first.id;
    }
    for (const id of this.active) {
      this.hadTurn.add(id);
      refuel(this.world.tank(id)!);
      bossZugBeginn(this.world.tank(id)!); // vereist: halber Treibstoff
      zugBonus(this.world.tank(id)!, this.world.rng); // Chassis-Spezials (4.4)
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

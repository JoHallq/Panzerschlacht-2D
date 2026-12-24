/**
 * Spielzustand und Tick. Die Simulation bekommt nur Eingaben (Input) und rechnet daraus
 * deterministisch den nächsten Zustand. 60 Ticks pro Sekunde.
 */
import { ANGLE_FULL, clamp } from './fixed';
import type { Cause, Input, TankSetup, WorldObserver } from './worldTypen';
import { Hasher } from './hash';
import {
  WIND_MAX,
  addProjectileToHash,
  addStateToHash,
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
  takeDamage,
  isSupported,
  unbury,
  type Tank,
} from './tank';
import { sichereStartspalten } from './maps';
import { Terrain, WORLD_H, WORLD_W, type MapParams } from './terrain';
import { WEAPONS, weapon } from './weapons';
import { baustein, bausteineVon, type Effekt } from './bausteine';
import { meldeTrickshot, type TrefferKontext } from './trickshot';
import { addObjekteToHash, neueObjekte, type Objekte, type ObjekteOptionen } from './objekte';
import { objekteNeueRunde } from './objektePlatz';
import { kisteDurchflogen, kistenExplosion, kistenSchritt } from './kisten';
import { nutzeItem } from './items';
import { bossNachTreffer, bossSchaden, bossSchildFaengt } from './boss';
import { kritWurf } from './techtree';
import { hatWaffe, verbrauche } from './vorrat';
import { addUmgebungToHash, type Umgebungsart } from './umgebung';
import { neueLava, type Lava } from './lava';
import { addModusToHash, neuerModus, schadenBuchen, sindFeinde, type ModusZustand } from './modus';

export const TICKS_PER_SECOND = 60;
/** So lange bleibt eine Explosion in der Liste (für die Anzeige), in Ticks. */
export const EXPLOSION_TICKS = 40;
/** So lange leuchtet die Randwand nach einem Abpraller, in Ticks. */
export const WALL_FLASH_TICKS = 45;

export type { Cause, Input, TankBoni, TankSetup, WorldObserver } from './worldTypen';

export class World {
  /** Beobachter, z. B. die Statistik. Wird nicht gespeichert und geht nicht in die Prüfsumme. */
  observer: WorldObserver | null = null;
  tick = 0;
  /** Wind von -WIND_MAX (nach links) bis WIND_MAX (nach rechts). Ab 1.7 neu pro Runde. */
  wind = 0;
  projectiles: Projectile[] = [];
  /** Effekte, die eine Weile bleiben (Flammen, Wolken …), siehe bausteine/typ.ts. */
  effekte: Effekt[] = [];
  /** In diesem Tick neu entstandene Geschosse, fliegen ab dem nächsten Tick mit. */
  private spawned: Projectile[] = [];
  private neueEffekte: Effekt[] = [];
  /** Aufschlag, dessen Treffer gerade ausgewertet werden (Trickshots, nur Beobachtung). */
  private treffer: TrefferKontext | null = null;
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
  /** Spielart, Punkte und Juggernaut (2.12), siehe modus.ts. Teil der Prüfsumme. */
  modus: ModusZustand;
  /** Bumper, x2-/x3-Felder und Portale (2.9, 2.10, 2.13), siehe objekte.ts. Teil der Prüfsumme. */
  objekte: Objekte = neueObjekte();
  /** Umgebung (sim/umgebung.ts), setzen nur über setzeUmgebung. Teil der Prüfsumme. */
  umgebung: Umgebungsart = 'normal';
  /** Steigende Lava (sim/lava.ts). Teil der Prüfsumme. */
  lava: Lava = neueLava();

  constructor(
    readonly seed: number,
    readonly terrain: Terrain,
    readonly tanks: Tank[],
    readonly rng: Rng,
  ) {
    this.modus = neuerModus(tanks.length);
  }

  /** Mit map: Gelände nach den Map-Parametern, die Startspalten werden auf sicheren Boden gelegt (2.15). */
  static create(
    seed: number,
    setups: TankSetup[],
    map?: MapParams,
    objekte?: Partial<ObjekteOptionen>,
  ): World {
    const terrain = Terrain.generate(seed, WORLD_W, WORLD_H, map);
    const cols = map
      ? sichereStartspalten(
          terrain,
          setups.map((s) => s.col),
        )
      : null;
    const tanks = setups.map((s, i) =>
      createTank(i, s.team, cols ? cols[i]! : s.col, terrain, s.hp, s.boni, s.pool, s.boss),
    );
    // eigener Zufallsstrom für das Spiel, getrennt vom Gelände-Generator
    const w = new World(seed, terrain, tanks, new Rng((seed ^ 0x5bd1e995) >>> 0));
    w.newWind();
    if (objekte) {
      w.objekte = neueObjekte(objekte);
      objekteNeueRunde(w);
    }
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
    // Einmal-Waffen (2.8): nur was der Panzer noch hat; der Schuss verbraucht sie
    if (!verbrauche(t, t.weapon)) return false;
    t.radar = false;
    const w = weapon(t.weapon);
    const shots = fire(t, w);
    if (w.sofort) {
      for (const [b, ref] of bausteineVon(w.bausteine)) b.sofort?.(t, ref, w, this);
      // gleich gültig: beim gleichzeitigen Feuern läuft gerade kein Tick, der sie übernimmt
      this.effekte.push(...this.neueEffekte);
      this.neueEffekte = [];
    }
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
    explode(blast, x, y, this.terrain, this.tanks, (t, dmg) => this.hurt(t, dmg, cause));
    if ('shooter' in cause) kistenExplosion(this, x, y, blast.radius, cause.shooter);
    const waffe = 'weapon' in cause && cause.weapon !== undefined ? { weapon: cause.weapon } : {};
    this.explosions.push({ x, y, r: blast.radius, tick: this.tick, ...waffe });
  }

  /**
   * Der einzige Weg, auf dem ein Panzer Schaden nimmt (Explosionen, Flammen, Wolken …):
   * erst Rüstung, dann Leben; die Statistik erfährt den Verlust.
   */
  hurt(t: Tank, damage: number, cause: Cause): void {
    if (t.hp <= 0 || damage <= 0 || t.schild) return; // Item Schild schluckt jeden Schaden
    // Krit (4.4): nur Treffer eines fremden Panzers mit Krit-Chance; Wracks und Selbsttreffer nie
    let krit = false;
    if ('shooter' in cause && cause.shooter !== t.id) {
      const schuetze = this.tank(cause.shooter);
      if (schuetze) ({ damage, krit } = kritWurf(schuetze, damage, this.rng));
    }
    // Punkte-Modus und Training: Der Treffer zählt, der Panzer verliert nichts
    const punkte = this.modus.art === 'punkte' || this.modus.art === 'training';
    damage = bossSchaden(this, t, damage, cause); // wütender Boss: mehr Schaden
    // Boss-Schild (sim/boss.ts): fängt den Schaden; als Verlust zählt, was der Schild verlor
    const fang = punkte ? -1 : bossSchildFaengt(this, t, damage, cause);
    if (fang === 0) return;
    const before = t.hp + t.armor;
    if (!punkte && fang < 0) takeDamage(t, damage);
    const loss = fang > 0 ? fang : punkte ? damage : before - t.hp - t.armor;
    bossNachTreffer(this, t, loss, cause);
    if (this.modus.art !== 'normal') schadenBuchen(this, t, loss, cause);
    this.observer?.damage?.(cause, t, loss, krit);
    if (this.treffer && 'shooter' in cause) {
      const s = this.tank(cause.shooter);
      meldeTrickshot(this.treffer, this.observer, cause, t, loss, !!s && this.feinde(s, t));
    }
  }

  /** Sind a und b Gegner? (Teams, im Juggernaut-Modus: einer von beiden ist der Juggernaut.) */
  feinde(a: Tank, b: Tank): boolean {
    return sindFeinde(this.modus, a, b);
  }

  /** Neues Geschoss mitten im Flug (Teile, Splitter …); fliegt ab dem nächsten Tick. */
  spawn(p: Projectile): void {
    this.spawned.push(p);
    this.trails.get(p.owner)?.push(p.trail);
  }

  /** Neuer Effekt (Flammen, Wolke …); rechnet ab dem nächsten Tick. */
  addEffekt(e: Omit<Effekt, 'age' | 'st' | 'boost'> & Partial<Effekt>): void {
    this.neueEffekte.push({ age: 0, boost: 1, st: {}, ...e });
  }

  /** Aufschlag eines Geschosses: erst die Bausteine, dann (wenn keiner abwinkt) die Explosion. */
  private impact(p: Projectile, x: number, y: number, tank: boolean): void {
    let explodieren = true;
    for (const [b, ref] of bausteineVon(weapon(p.weapon).bausteine)) {
      if (b.aufschlag?.(p, ref, this, x, y, tank) === false) explodieren = false;
    }
    if (!explodieren) return;
    // Direkter Panzertreffer einer Waffe, die keine Sprengwaffe ist: Schaden ja, Krater nein,
    // damit der Panzer nicht eingegraben wird (2.0). Aufbauen bleibt.
    const keepGround = tank && p.terrain === 'destroy' && !weapon(p.weapon).blastOnTank;
    this.treffer = { p, x, gemeldet: new Set() };
    this.explodeAt(
      {
        radius: p.radius,
        damage: impactDamage(p, x) * p.boost,
        terrain: keepGround ? 'none' : p.terrain,
      },
      x,
      y,
      { shooter: p.owner, weapon: p.weapon },
    );
    this.treffer = null;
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
        // nur eine Waffe wählen, die er noch hat
        const id = clamp(Math.trunc(input.weaponId), 0, WEAPONS.length - 1);
        if (hatWaffe(t, id)) t.weapon = id;
      }
      if (input.item !== undefined) {
        const ziel =
          input.itemX === undefined ? undefined : { x: input.itemX, y: input.itemY ?? 0 };
        nutzeItem(t, Math.trunc(input.item), this.terrain, this.tanks, ziel);
      }
      drive(t, this.terrain, clamp(Math.trunc(input.move), -1, 1));
      if (input.confirm) this.shoot(t);
    }

    const flying: Projectile[] = [];
    for (const p of this.projectiles) {
      const durch: number[] = [];
      const r = stepProjectile(p, this.terrain, this.tanks, this.wind, this.objekte, durch);
      for (const id of durch) kisteDurchflogen(this, id, p.owner);
      if (r.kind === 'fly') {
        flying.push(p);
        if (r.wall) this.wallFlashes.push({ ...r.wall, tick: this.tick });
      } else if (r.kind === 'hit') {
        p.trail.push(r.x, r.y);
        this.impact(p, r.x, r.y, r.tank);
      }
    }
    this.effekte = this.effekte.filter((e) => {
      const weiter = baustein(e.art).effekt?.(e, this) ?? false;
      e.age++;
      return weiter;
    });
    // Neues aus diesem Tick (aus Aufschlägen und Effekten) rechnet ab dem nächsten Tick mit
    this.projectiles = flying.concat(this.spawned);
    this.effekte = this.effekte.concat(this.neueEffekte);
    this.spawned = [];
    this.neueEffekte = [];
    this.explosions = this.explosions.filter((e) => this.tick - e.tick < EXPLOSION_TICKS);
    this.wallFlashes = this.wallFlashes.filter((f) => this.tick - f.tick < WALL_FLASH_TICKS);

    this.terrain.settle();
    for (const t of this.tanks) {
      if (t.hp <= 0) continue;
      unbury(t, this.terrain);
      applyGravity(t, this.terrain);
    }
    kistenSchritt(this);
    this.tick++;
  }

  /** Ruht alles? (Kein Geschoss fliegt, keine Erde rutscht, kein Panzer fällt.) */
  isQuiet(): boolean {
    return (
      this.projectiles.length === 0 &&
      this.effekte.length === 0 &&
      this.terrain.isSettled() &&
      // ein zerstörtes Panzer-Wrack fällt nicht mehr (siehe step) und zählt nicht
      this.tanks.every((t) => t.hp <= 0 || t.vy === 0)
    );
  }

  hash(): number {
    const h = new Hasher();
    h.int(this.seed).int(this.tick).int(this.rng.getState()).int(this.wind).int(this.shotsFired);
    this.terrain.addToHash(h);
    h.int(this.tanks.length);
    for (const t of this.tanks) addTankToHash(t, h);
    addModusToHash(this.modus, h);
    addUmgebungToHash(this, h);
    addObjekteToHash(this.objekte, h);
    h.int(this.projectiles.length);
    for (const p of this.projectiles) addProjectileToHash(p, h);
    h.int(this.effekte.length);
    for (const e of this.effekte) {
      h.string(e.art).int(e.owner).int(e.weapon).int(e.x).int(e.y).int(e.age).int(e.boost);
      addStateToHash(e.st, h);
    }
    return h.digest();
  }
}

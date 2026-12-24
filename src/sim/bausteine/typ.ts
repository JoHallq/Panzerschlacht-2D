/**
 * Verhaltensbausteine für Waffen. Eine Waffe schaltet Bausteine über WeaponDef.bausteine ein,
 * z. B. { art: 'aufteilen', teile: 3 }. Jeder Baustein steht in einer eigenen Datei in diesem
 * Ordner und wird in der Liste seines Pakets eingetragen (paket2.ts bis paket4.ts).
 *
 * Die Haken (alle freiwillig):
 * - abschuss: beim Abfeuern, je Geschoss. Ändert nur das Geschoss.
 * - flug:     zu Beginn jedes Flug-Ticks, vor Schwerkraft und Wind. Ändert nur das Geschoss.
 *             Gibt es ein Ergebnis zurück, endet der Tick damit (z. B. { kind: 'hit', … } zum Aufteilen in der Luft).
 * - boden:    Der Kreis des Geschosses berührt in diesem Schritt festes Gelände bei (x, y).
 *             'durch' = weiterfliegen, als wäre dort Luft (Flug durch den Boden);
 *             'halt' = zurück auf den letzten freien Punkt (bei Tempo 0 auf den Boden), Tick endet (z. B. Rollen: der
 *             Baustein hat vx/vy schon neu gesetzt); 'aufschlag' = explodieren, Abpraller
 *             egal; undefined = wie immer (abprallen, solange bouncesLeft > 0, sonst Aufschlag).
 *             Ändert nur das Geschoss.
 * - panzer:   Der Kreis des Geschosses berührt den Panzer t. 'durch' = weiterfliegen, als wäre er
 *             nicht da (auch durch sein Schild). Ändert nichts.
 * - sofort:   beim Abfeuern einer Waffe mit `sofort: true`, die kein Geschoss hat. Darf die Welt
 *             ändern wie aufschlag.
 * - aufschlag: Das Geschoss schlägt bei (x, y) auf (Boden oder Panzer). Darf die Welt ändern:
 *             Geschosse erzeugen (welt.spawn), Effekte anlegen (welt.addEffekt), Explosionen
 *             (welt.explodeAt), Zufall (welt.rng). Gibt er false zurück, fällt die normale
 *             Explosion des Geschosses weg.
 * - effekt:   ein Tick eines Effekts dieser Art (welt.effekte). false = Effekt ist vorbei.
 *
 * Warum flug und boden nur das Geschoss ändern dürfen: Der Bot rechnet Flugbahnen mit
 * stepProjectile voraus, ohne Welt. Alles, was die Welt ändert, gehört in aufschlag oder effekt.
 *
 * Zustand: Eigene Werte eines Geschosses oder Effekts stehen in `st` (nur ganze Zahlen,
 * Schlüssel mit dem Namen des Bausteins davor, z. B. 'rollen.ticks'). `st` wird gespeichert
 * und geht in die Prüfsumme; andere neue Felder an Projectile oder Effekt bitte nicht anlegen.
 * Kein Math.random, kein Math.sin, keine Kommazahlen (siehe BAUPLAN, Regeln für die Simulation).
 */
import type { FlightResult, Projectile } from '../projectile';
import type { Tank } from '../tank';
import type { Terrain } from '../terrain';
import type { BausteinRef, WeaponDef } from '../weapons';
import type { World } from '../world';

/** Was ein Flug-Haken lesen darf. */
export interface Umgebung {
  readonly terrain: Terrain;
  readonly tanks: readonly Tank[];
  readonly wind: number;
}

/**
 * Ein Effekt, der eine Weile in der Welt bleibt: Flammen, Gestankwolke, Funken, mehrere
 * Explosionen nacheinander an einer Stelle, ein Leuchtsignal, das später Geschosse fallen lässt.
 * Solange es Effekte gibt, ist der Zug nicht zu Ende (World.isQuiet).
 */
export interface Effekt {
  /** Baustein, dessen effekt-Haken den Effekt rechnet. */
  art: string;
  /** Wer ihn ausgelöst hat (Panzer-id, für Statistik und Schaden). */
  owner: number;
  /** Waffe, aus der er stammt. */
  weapon: number;
  /** Position in ganzen Pixeln. */
  x: number;
  y: number;
  /** Ticks seit dem Anlegen; die Welt zählt nach jedem effekt-Haken hoch. */
  age: number;
  /** Verstärkung aus einem x2- oder x3-Feld (2.10), 1 = keine. Wie Projectile.boost. */
  boost: number;
  /** Eigener Zustand, nur ganze Zahlen. */
  st: Record<string, number>;
}

export type BodenErgebnis = 'durch' | 'halt' | 'aufschlag' | undefined;

export interface Baustein {
  /** Name, unter dem Waffen den Baustein einschalten (BausteinRef.art). */
  art: string;
  /** Fliegt durch den Boden: Er zählt erst, wenn die Mitte des Kreises darin steckt. */
  bodenPunkt?: boolean;
  abschuss?(p: Projectile, ref: BausteinRef, index: number, w: WeaponDef): void;
  flug?(p: Projectile, ref: BausteinRef, umg: Umgebung): FlightResult | undefined;
  boden?(p: Projectile, ref: BausteinRef, umg: Umgebung, x: number, y: number): BodenErgebnis;
  panzer?(p: Projectile, ref: BausteinRef, t: Tank): 'durch' | undefined;
  sofort?(t: Tank, ref: BausteinRef, w: WeaponDef, welt: World): void;
  aufschlag?(
    p: Projectile,
    ref: BausteinRef,
    welt: World,
    x: number,
    y: number,
    tank: boolean,
  ): boolean | void;
  effekt?(e: Effekt, welt: World): boolean;
}

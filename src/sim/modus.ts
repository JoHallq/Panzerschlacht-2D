/**
 * Spielarten neben dem normalen Match (2.12): Punkte-Modus und Juggernaut.
 *
 * Punkte-Modus: Niemand geht kaputt. Jeder Treffer auf einen Gegner bringt so viele Punkte, wie er
 * Schaden gemacht hätte; die Leben sinken nicht. Gespielt wird mit Rundenlimit.
 *
 * Juggernaut: Einer spielt gegen alle (die „Jäger“). Er hat Leben × Gegner × 0,75, ist nach jedem
 * zweiten Jäger-Zug dran und zieht doppelt so viele Waffen (das Ziehen kommt mit 2.8, hier nur die
 * Zahl JUGGERNAUT_WAFFEN_FAKTOR). Wer ihm den letzten Treffer gibt, wird der nächste Juggernaut
 * mit vollen Leben; der bisherige ist wieder Jäger. Zerstörte Jäger stehen nach dem Zug mit vollen
 * Leben wieder auf, das Match endet also nur über das Rundenlimit. Schaden zählt als Punkte, der
 * des Juggernauts doppelt; Schaden unter Jägern zählt nicht.
 *
 * Training: Nur Panzer 0 (der Mensch) ist am Zug, alle anderen sind Dummys, die nie dran sind.
 * Niemand verliert Leben (wie im Punkte-Modus), es gibt alle Waffen unbegrenzt und kein Rundenlimit.
 * Jeder eigene Zug ist eine neue Runde. Im Training gibt es später weder XP noch Münzen.
 *
 * Alles ganzzahlig und Teil der Prüfsumme (hash) und des Spielstands (save.ts).
 */
import type { Hasher } from './hash';
import type { Tank } from './tank';
import type { Cause, World } from './world';

export type SpielModus = 'normal' | 'punkte' | 'juggernaut' | 'training';
export const SPIEL_MODI: readonly SpielModus[] = ['normal', 'punkte', 'juggernaut', 'training'];

/** Leben des Juggernauts je Gegner in Prozent der Jäger-Leben (Leben × Gegner × 0,75). */
export const JUGGERNAUT_LEBEN_PROZENT = 75;
/** So viele Waffen zieht der Juggernaut im Vergleich zu den Jägern (genutzt ab 2.8). */
export const JUGGERNAUT_WAFFEN_FAKTOR = 2;
/** Punkte-Faktor für Schaden, den der Juggernaut macht. */
export const JUGGERNAUT_PUNKTE_FAKTOR = 2;
/** Nach so vielen Jäger-Zügen ist der Juggernaut dran. */
export const JAEGER_ZUEGE = 2;
/** Rundenlimit, wenn eine Spielart ohne Limit gestartet wird. */
export const STANDARD_PUNKTE_RUNDEN = 10;

export interface ModusZustand {
  art: SpielModus;
  /** Punkte je Panzer (Index = Panzer-id). */
  punkte: number[];
  /** Panzer-id des Juggernauts, -1 ohne. */
  juggernaut: number;
  /** Leben der Jäger (Basis für Wiederbeleben und Juggernaut-Leben). */
  jaegerHp: number;
  /** Wer dem Juggernaut den letzten Treffer gegeben hat, -1 ohne. */
  killer: number;
}

export function neuerModus(anzahl: number): ModusZustand {
  return {
    art: 'normal',
    punkte: Array.from({ length: anzahl }, () => 0),
    juggernaut: -1,
    jaegerHp: 0,
    killer: -1,
  };
}

/** Leben des Juggernauts bei gegner Gegnern: Leben × Gegner × 0,75. */
export function juggernautLeben(jaegerHp: number, gegner: number): number {
  return Math.floor((jaegerHp * gegner * JUGGERNAUT_LEBEN_PROZENT) / 100);
}

/** Sind a und b Gegner? Im Juggernaut-Modus nur, wenn einer der beiden der Juggernaut ist. */
export function sindFeinde(m: ModusZustand, a: Tank, b: Tank): boolean {
  if (a.id === b.id) return false;
  if (m.art === 'juggernaut') return a.id === m.juggernaut || b.id === m.juggernaut;
  return a.team !== b.team;
}

/**
 * Nach einem Schaden loss an t (Aufruf aus World.hurt, nur in Spielarten): Punkte für den
 * Schützen, im Juggernaut-Modus merkt sich dazu, wer den letzten Treffer gegeben hat.
 */
export function schadenBuchen(world: World, t: Tank, loss: number, cause: Cause): void {
  const m = world.modus;
  if (!('shooter' in cause) || loss <= 0) return;
  const s = world.tank(cause.shooter);
  if (!s || !sindFeinde(m, s, t)) return;
  const faktor = m.art === 'juggernaut' && s.id === m.juggernaut ? JUGGERNAUT_PUNKTE_FAKTOR : 1;
  m.punkte[s.id] = (m.punkte[s.id] ?? 0) + loss * faktor;
  if (m.art === 'juggernaut' && t.id === m.juggernaut && t.hp <= 0 && m.killer < 0) {
    m.killer = s.id;
  }
}

/** Beginnt ein Juggernaut-Match: der Panzer jug wird Juggernaut mit vollen Leben. */
export function starteJuggernaut(world: World, jug: number): void {
  const m = world.modus;
  m.jaegerHp = Math.min(...world.tanks.map((t) => t.maxHp));
  for (const t of world.tanks) if (t.id !== jug) belebe(t, m.jaegerHp);
  machZumJuggernaut(world, jug);
}

function belebe(t: Tank, hp: number): void {
  t.hp = t.maxHp = hp;
  t.armor = 0;
  t.exploded = false;
}

function machZumJuggernaut(world: World, id: number): void {
  const m = world.modus;
  m.juggernaut = id;
  m.killer = -1;
  const hp = juggernautLeben(m.jaegerHp, world.tanks.length - 1);
  belebe(world.tank(id)!, hp);
}

/**
 * Nach dem Auflösen: zerstörte Jäger stehen mit vollen Leben wieder auf. Ist der Juggernaut
 * zerstört, wird sein Bezwinger (sonst der Jäger mit den meisten Punkten) der neue Juggernaut.
 * Gibt true zurück, wenn der Juggernaut gewechselt hat.
 */
export function juggernautNachZug(world: World): boolean {
  const m = world.modus;
  const alt = world.tank(m.juggernaut)!;
  for (const t of world.tanks) if (t.hp <= 0 && t.id !== alt.id) belebe(t, m.jaegerHp);
  if (alt.hp > 0) return false;
  const jaeger = world.tanks.filter((t) => t.id !== alt.id);
  const bezwinger = world.tank(m.killer);
  const neu =
    bezwinger && bezwinger.id !== alt.id
      ? bezwinger
      : jaeger.reduce((b, t) => (m.punkte[t.id]! > m.punkte[b.id]! ? t : b));
  belebe(alt, m.jaegerHp);
  machZumJuggernaut(world, neu.id);
  return true;
}

/**
 * Wer im Juggernaut-Modus als Nächster dran ist: nach jaegerZuege Jäger-Zügen in Folge der
 * Juggernaut, sonst der Jäger nach lastJaeger (reihum nach id).
 */
export function naechsterImJuggernaut(world: World, jaegerZuege: number, lastJaeger: number): Tank {
  const jug = world.modus.juggernaut;
  if (jaegerZuege >= JAEGER_ZUEGE) return world.tank(jug)!;
  const jaeger = world.tanks.filter((t) => t.id !== jug);
  return jaeger.find((t) => t.id > lastJaeger) ?? jaeger[0]!;
}

/** Teamsumme der Punkte je Team. */
function teamPunkte(world: World): Map<number, number> {
  const summe = new Map<number, number>();
  for (const t of world.tanks) {
    summe.set(t.team, (summe.get(t.team) ?? 0) + (world.modus.punkte[t.id] ?? 0));
  }
  return summe;
}

/** Siegerteam nach Punkten (Summe je Team), -1 bei Gleichstand an der Spitze. */
export function siegerNachPunkten(world: World): number {
  const summe = teamPunkte(world);
  const best = Math.max(...summe.values());
  const top = [...summe.entries()].filter(([, v]) => v === best);
  return top.length === 1 ? top[0]![0] : -1;
}

/** Siegerteam nach Rest-Leben plus Rüstung (normales Rundenlimit), -1 bei Gleichstand. */
export function siegerNachLeben(world: World): number {
  const rest = new Map<number, number>();
  for (const t of world.tanks) {
    if (t.hp > 0) rest.set(t.team, (rest.get(t.team) ?? 0) + t.hp + t.armor);
  }
  const best = Math.max(...rest.values());
  const top = [...rest.entries()].filter(([, v]) => v === best);
  return top.length === 1 ? top[0]![0] : -1;
}

export function addModusToHash(m: ModusZustand, h: Hasher): void {
  h.string(m.art).ints(m.punkte).int(m.juggernaut).int(m.jaegerHp).int(m.killer);
}

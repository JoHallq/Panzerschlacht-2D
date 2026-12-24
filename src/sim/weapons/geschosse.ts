/**
 * Wie die Geschosse aussehen und wie groß sie sind: DIE Tabelle zum Ändern.
 *
 * Jedes Geschoss ist ein Kreis (winzig bis riesig). Wo der Kreis Boden, Panzer oder Kiste
 * berührt, schlägt es auf (sim/kontakt.ts). Die Größe gehört deshalb zu den Spielregeln: Wer
 * `groesse` oder GROESSEN ändert, erhöht PROTOKOLL in net/protokoll.ts. Alles andere ist reine
 * Anzeige: Formen in render/geschossFormen.ts, Schweife in render/schweif.ts, Explosionen in
 * render/knall.ts, das Bild in Leiste und Forschung in render/waffenIcons.ts.
 *
 * FAMILIEN gilt für alle Stufen einer Familie, WAFFEN überschreibt einzelne Werte je Waffe.
 */
import type { WeaponDef } from './typ';

export type Groesse = 'winzig' | 'klein' | 'mittel' | 'gross' | 'riesig';

/** Radius des Kreises in Pixeln (der Panzer ist 29 breit): 1/8, 1/4, 1/3, 1/2 und 2/3 Panzer. */
export const GROESSEN: Record<Groesse, number> = {
  winzig: 2,
  klein: 3,
  mittel: 5,
  gross: 8,
  riesig: 10,
};

/** 'eigen': Die Waffe hat einen eigenen Zeichner in render/effekte (Schlange, Wühlmaus …). */
export type Form =
  | 'eigen'
  | 'kugel'
  | 'lichtkugel'
  | 'feuerball'
  | 'granate'
  | 'tropfen'
  | 'glut'
  | 'ball'
  | 'funkelstern'
  | 'nadel'
  | 'kaktus'
  | 'banane'
  | 'frucht'
  | 'schale'
  | 'bombe'
  | 'balken'
  | 'platte';

/**
 * Schweif hinter dem Geschoss: 'licht' glatt und schmaler werdend, 'feuer' dick und kurz,
 * 'wolke' breite Rauchfahne, 'band' verbindet Tropfen und Flammen, 'punkte' feine Punktlinie,
 * 'strahl' gerade Leuchtspur ab der Mündung, 'saeule' senkrecht bis zum oberen Bildrand (haben
 * alle Bomben eines Leuchtsignals von selbst).
 */
export interface Schweif {
  art: 'licht' | 'feuer' | 'wolke' | 'band' | 'punkte' | 'strahl' | 'saeule';
  farbe: string;
  /** Länge in Spurpunkten (alle 2 Ticks einer); Vorgabe je Art. */
  laenge?: number;
  /** Breite vorn, als Vielfaches des Geschoss-Radius; Vorgabe je Art. */
  breite?: number;
}

/**
 * Explosion: 'blitz' heller runder Lichtblitz, 'voll' weiße Kugel mit weichem Rand, 'strahlen'
 * Blitz mit Strahlen, 'kreise' volle Kreise in wechselnden Farben, 'stern' zackig, 'funkelstern'
 * vierzackig, 'huegel' leuchtender Boden, 'spritzer' Wasser, 'treffer' nur ein kleiner Blitz.
 */
export interface Knall {
  art:
    | 'blitz'
    | 'voll'
    | 'strahlen'
    | 'kreise'
    | 'stern'
    | 'funkelstern'
    | 'huegel'
    | 'spritzer'
    | 'treffer';
  /** Randfarbe; bei 'kreise' wechseln sich die Farben ab. */
  farben: readonly string[];
  /** Was wegfliegt: Farben der Funken, dazu ovale Lichtsplitter und farbiger Rauch. */
  funken?: readonly string[];
  oval?: boolean;
  rauch?: string;
}

export interface GeschossBild {
  groesse: Groesse;
  form: Form;
  farbe: string;
  /** Farbe der Reihe hinter dem Symbol, wenn sie anders ist als die des Geschosses. */
  reihe?: string;
  schweif?: Schweif;
  /** Schweif nur der Teile nach dem Aufteilen. */
  teilSchweif?: Schweif;
  knall?: Knall;
  /** Farbe, in der der Himmel aufleuchtet, solange das Geschoss fliegt. */
  himmel?: string;
  /** Farbe des Rauchs an der Mündung (Vorgabe: blaugrau). */
  muendung?: string;
  /** Form der Teile nach dem Aufteilen und der Bomben von oben (Vorgabe: wie das Geschoss). */
  teil?: Form;
}

const WEISS = '#ffffff';
const PINK = '#ff00ff';
const GRUEN = '#00ff00';
const ORANGE = '#ff7f00';
const GELB = '#ffff00';
const ROT = '#ff0000';
const BLAU = '#2479d4';
const SILBER = '#c0c0c0';

const licht = (farbe: string, laenge?: number, breite?: number): Schweif => ({
  art: 'licht',
  farbe,
  ...(laenge ? { laenge } : {}),
  ...(breite ? { breite } : {}),
});
const blitz = (farbe: string): Knall => ({ art: 'blitz', farben: [farbe] });
const ROLLEN = licht('#6fa8ff', 5, 1.6);

const FAMILIEN: Record<string, GeschossBild> = {
  Knallerbse: {
    groesse: 'klein',
    form: 'kugel',
    farbe: WEISS,
    schweif: licht('#e6e8ee', 16),
    knall: blitz(WEISS),
  },
  Dreierpack: {
    groesse: 'klein',
    form: 'kugel',
    farbe: WEISS,
    schweif: licht(WEISS, 11, 1.7),
    knall: blitz(WEISS),
  },
  Hüpfer: {
    groesse: 'klein',
    form: 'lichtkugel',
    farbe: PINK,
    schweif: licht(PINK, 6, 1.9),
    knall: blitz(PINK),
    himmel: PINK,
  },
  Beule: {
    groesse: 'gross',
    form: 'lichtkugel',
    farbe: BLAU,
    knall: { art: 'huegel', farben: [WEISS], funken: [WEISS], oval: true },
  },
  Erbsenpistole: {
    groesse: 'winzig',
    form: 'kugel',
    farbe: '#fff3c0',
    reihe: '#666699',
    schweif: { art: 'strahl', farbe: '#ffe9a0' },
    knall: { art: 'treffer', farben: [WEISS] },
  },
  Rinnsal: {
    groesse: 'winzig',
    form: 'tropfen',
    farbe: BLAU,
    schweif: { art: 'band', farbe: BLAU },
    knall: { art: 'spritzer', farben: ['#9ed0ff'] },
    muendung: WEISS,
  },
  Dauerfeuer: {
    groesse: 'klein',
    form: 'lichtkugel',
    farbe: '#add8ff',
    schweif: licht('#3d8bff', 12),
    knall: blitz('#add8ff'),
    muendung: '#8c8f96',
  },
  Adlerauge: {
    groesse: 'winzig',
    form: 'nadel',
    farbe: ROT,
    schweif: { art: 'punkte', farbe: WEISS },
    knall: { art: 'treffer', farben: [ROT] },
  },
  Ananas: {
    groesse: 'mittel',
    form: 'granate',
    farbe: GRUEN,
    knall: { art: 'strahlen', farben: [GRUEN], funken: [GRUEN, '#a8ff9a'] },
    himmel: GRUEN,
  },
  Bruchpilot: {
    groesse: 'mittel',
    form: 'lichtkugel',
    farbe: GRUEN,
    schweif: licht(GRUEN, 10, 2),
    knall: blitz(GRUEN),
    himmel: GRUEN,
  },
  Stachelbeere: {
    groesse: 'gross',
    form: 'kaktus',
    farbe: '#39e639',
    schweif: { art: 'wolke', farbe: '#39ff39' },
    knall: { art: 'blitz', farben: [GRUEN], rauch: '#4fbf4f' },
    himmel: GRUEN,
  },
  Kullerkeks: {
    groesse: 'gross',
    form: 'ball',
    farbe: ROT,
    schweif: ROLLEN,
    knall: blitz('#ff6a6a'),
  },
  Rückwärtsrolle: {
    groesse: 'gross',
    form: 'ball',
    farbe: '#ff8000',
    schweif: ROLLEN,
    knall: blitz('#ffb060'),
  },
  Bananenschale: {
    groesse: 'riesig',
    form: 'banane',
    farbe: '#ffe100',
    schweif: licht('#ffe100', 3, 1.2),
    knall: blitz(GELB),
    himmel: GELB,
    teil: 'frucht',
  },
  Glühwürmchen: {
    groesse: 'klein',
    form: 'funkelstern',
    farbe: GELB,
    knall: { art: 'funkelstern', farben: [GELB], funken: [WEISS, GELB] },
  },
  Hüpfburg: {
    groesse: 'riesig',
    form: 'lichtkugel',
    farbe: PINK,
    schweif: licht(PINK, 5, 2),
    knall: { art: 'blitz', farben: [PINK], rauch: '#a87fa4' },
    himmel: '#a030ff',
  },
  Maulwurf: {
    groesse: 'gross',
    form: 'feuerball',
    farbe: ORANGE,
    schweif: { art: 'feuer', farbe: ORANGE },
    knall: { art: 'blitz', farben: ['#ffd9a0'], funken: [WEISS] },
    himmel: ORANGE,
  },
  Erdloch: {
    groesse: 'mittel',
    form: 'lichtkugel',
    farbe: '#ff4a4a',
    schweif: licht('#ff8a8a', 7),
    knall: { art: 'kreise', farben: [ROT, '#ff9aa8', WEISS], funken: [WEISS] },
  },
  Wühlmaus: {
    groesse: 'mittel',
    form: 'eigen',
    farbe: BLAU,
    schweif: { art: 'punkte', farbe: '#bcd8f5' },
    knall: { art: 'voll', farben: [WEISS], funken: [WEISS], oval: true },
  },
  Luftpost: {
    groesse: 'gross',
    form: 'lichtkugel',
    farbe: '#ff3b3b',
    knall: { art: 'stern', farben: ['#ffe14d', '#ff8a1f'] },
    teil: 'bombe',
  },
  Amboss: {
    groesse: 'mittel',
    form: 'kugel',
    farbe: '#a9b0bd',
    reihe: '#0000ff',
    schweif: licht(WEISS, 14, 2.2),
    knall: blitz('#6f8cff'),
  },
  Funke: {
    groesse: 'klein',
    form: 'glut',
    farbe: '#ff4000',
    schweif: { art: 'band', farbe: '#ff7a1f' },
    himmel: ORANGE,
    muendung: WEISS,
  },
  Horizont: {
    groesse: 'mittel',
    form: 'lichtkugel',
    farbe: SILBER,
    schweif: licht(SILBER, 7),
    knall: blitz(SILBER),
  },
  Gänseblümchen: {
    groesse: 'mittel',
    form: 'lichtkugel',
    farbe: GELB,
    schweif: licht('#fff7a0', 7),
    knall: { art: 'kreise', farben: [GELB, WEISS], funken: [WEISS] },
  },
  Rüttelplatte: { groesse: 'mittel', form: 'platte', farbe: SILBER },
  Blindschleiche: {
    groesse: 'mittel',
    form: 'eigen',
    farbe: GRUEN,
    knall: { art: 'blitz', farben: ['#d8ffb0'], funken: [WEISS] },
  },
  Reißverschluss: {
    groesse: 'gross',
    form: 'lichtkugel',
    farbe: '#00ffff',
    schweif: licht('#00ffff', 5),
  },
  // Der Schmied bleibt, wie er war
  Schmied: { groesse: 'gross', form: 'eigen', farbe: '#ff3d8b' },
};

const WAFFEN: Record<string, Partial<GeschossBild>> = {
  Brummbrocken: { groesse: 'mittel' },
  'Dicker Brummer': { groesse: 'gross' },
  Kugelregen: { groesse: 'winzig' },
  Riesenbeule: { groesse: 'riesig' },
  Strömung: { groesse: 'klein' },
  Salvenspucker: { groesse: 'winzig' },
  Kugelmühle: { groesse: 'winzig' },
  Obstsalat: { teilSchweif: licht(GRUEN, 3) },
  Dampfwalze: { groesse: 'riesig' },
  'Schwere Rückwärtsrolle': { groesse: 'riesig' },
  Großmaulwurf: { groesse: 'riesig' },
  Baggersee: { groesse: 'klein' },
  Torpedoschwarm: { groesse: 'klein' },
  Riesenwühler: { groesse: 'gross' },
  Hubschrauberpost: { groesse: 'mittel' },
  Donnergrollen: { groesse: 'riesig' },
  Lagerfeuer: { groesse: 'mittel' },
  Fegefeuer: { groesse: 'gross' },
  Kehrbesen: { groesse: 'gross', teil: 'balken', knall: { art: 'treffer', farben: [WEISS] } },
  Blumenstrauß: { knall: { art: 'kreise', farben: [WEISS, '#ff9a2e'], funken: [WEISS] } },
  Würgeschlange: { groesse: 'gross' },
  Königskobra: { groesse: 'riesig' },
  'Hüpfburg-Festival': { groesse: 'gross' },
};

/** Größe und Aussehen einer Waffe aus den beiden Tabellen. */
export function geschossBild(w: Pick<WeaponDef, 'name' | 'familie'>): GeschossBild {
  const f = FAMILIEN[w.familie];
  if (!f) throw new Error(`Familie ohne Geschoss-Aussehen: ${w.familie}`);
  return { ...f, ...WAFFEN[w.name] };
}

/** Größe der Familie ohne die Ausnahme der Waffe: darauf sind die eigenen Zeichner ausgelegt. */
export function familienGroesse(familie: string): Groesse {
  return FAMILIEN[familie]!.groesse;
}

/** Namen, die in den Tabellen stehen (für den Test auf Tippfehler). */
export const TABELLEN_NAMEN = { familien: Object.keys(FAMILIEN), waffen: Object.keys(WAFFEN) };

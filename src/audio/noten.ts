/**
 * Die Musik als reine Funktion: welche Noten in welchem Takt erklingen. Ruhiger Synthwave in zwei
 * Fassungen, eigene Akkordfolgen; abgespielt wird in musik.ts.
 */
export type Fassung = 'menue' | 'match';

export type Instrument = 'bass' | 'flaeche' | 'arp' | 'kick' | 'snare' | 'hut';

export interface Note {
  instrument: Instrument;
  /** Beginn in Schlägen ab Taktanfang (0 bis unter 4). */
  zeit: number;
  /** Länge in Schlägen. */
  dauer: number;
  /** Tonhöhe; beim Schlagzeug 0. */
  hz: number;
  laut: number;
}

export const SCHLAEGE_PRO_TAKT = 4;

export const TEMPO: Record<Fassung, number> = { menue: 84, match: 106 };

/** Akkorde als MIDI-Nummern, ein Akkord je Takt. */
const AKKORDE: Record<Fassung, readonly (readonly number[])[]> = {
  menue: [
    [45, 60, 64, 71],
    [41, 57, 64, 69],
    [48, 59, 64, 67],
    [43, 57, 62, 71],
  ],
  match: [
    [38, 57, 60, 65],
    [34, 57, 62, 65],
    [36, 55, 62, 64],
    [33, 55, 60, 64],
  ],
};

/** Reihenfolge der Akkordtöne im Arpeggio; wechselt alle vier Takte. */
const MUSTER = [
  [0, 1, 2, 1, 2, 0, 2, 1],
  [2, 0, 1, 2, 0, 2, 1, 0],
];

export function hzVon(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

export function taktDauer(f: Fassung): number {
  return (SCHLAEGE_PRO_TAKT * 60) / TEMPO[f];
}

export function notenFuerTakt(f: Fassung, takt: number): Note[] {
  const folge = AKKORDE[f];
  const [grund, ...toene] = folge[takt % folge.length]!;
  const muster = MUSTER[Math.floor(takt / folge.length) % MUSTER.length]!;
  const treibend = f === 'match';
  const noten: Note[] = [];
  const note = (instrument: Instrument, zeit: number, dauer: number, hz: number, laut: number) =>
    noten.push({ instrument, zeit, dauer, hz, laut });

  for (const t of toene) note('flaeche', 0, 4, hzVon(t), treibend ? 0.07 : 0.1);

  // Bass: im Menü lange Töne, im Match pumpende Achtel
  if (treibend) {
    for (let i = 0; i < 8; i++) {
      note('bass', i / 2, 0.45, hzVon(grund! + (i % 4 === 3 ? 12 : 0)), i % 2 ? 0.2 : 0.26);
    }
  } else {
    note('bass', 0, 2.5, hzVon(grund!), 0.24);
    note('bass', 2.5, 1.5, hzVon(grund!), 0.18);
  }

  // Arpeggio eine Oktave über der Fläche; im Menü sparsamer
  for (let i = 0; i < 8; i++) {
    const ton = toene[muster[i]!]! + 12;
    note('arp', i / 2, 0.35, hzVon(ton), i % 2 ? 0.07 : 0.1);
  }

  for (let schlag = 0; schlag < 4; schlag++) {
    if (treibend || schlag % 2 === 0) note('kick', schlag, 0.4, 0, treibend ? 0.42 : 0.24);
    if (treibend && schlag % 2 === 1) note('snare', schlag, 0.3, 0, 0.18);
    note('hut', schlag + 0.5, 0.15, 0, treibend ? 0.08 : 0.05);
    if (treibend) note('hut', schlag, 0.1, 0, 0.035);
  }
  return noten.sort((a, b) => a.zeit - b.zeit);
}

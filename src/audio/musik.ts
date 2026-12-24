/**
 * Spielt die Musik aus noten.ts mit Vorausplanung über die Zeit des AudioContext: je Bild wird
 * eingeplant, was in den nächsten VORAUS Sekunden beginnt. Je Fassung ein eigener Regler, so geht
 * der Wechsel zwischen Menü und Match weich.
 */
import { notenFuerTakt, taktDauer, TEMPO, type Fassung, type Instrument, type Note } from './noten';
import { spiele, type Rezept } from './synth';

const VORAUS = 0.35;
/** Zeitkonstante der Überblendung in Sekunden. */
const BLENDE = 0.45;

/** Klang eines Instruments für eine Note mit Tonhöhe hz und Länge in Sekunden. */
export function stimme(i: Instrument, hz: number, dauer: number): Rezept {
  switch (i) {
    case 'bass':
      return [
        {
          welle: 'sawtooth',
          von: hz,
          dauer,
          laut: 0.8,
          an: 0.01,
          filter: { art: 'lowpass', von: 520, bis: 180 },
        },
        { welle: 'sine', von: hz, dauer, laut: 0.8, an: 0.01 },
      ];
    case 'flaeche': {
      const weich = { art: 'lowpass', von: 1100 } as const;
      return [
        { welle: 'sawtooth', von: hz * 0.996, dauer, laut: 0.5, an: dauer * 0.3, filter: weich },
        { welle: 'sawtooth', von: hz * 1.004, dauer, laut: 0.5, an: dauer * 0.3, filter: weich },
      ];
    }
    case 'arp':
      return [
        {
          welle: 'square',
          von: hz,
          dauer: dauer * 1.6,
          laut: 0.7,
          filter: { art: 'lowpass', von: 2600, bis: 700 },
        },
      ];
    case 'kick':
      return [{ welle: 'sine', von: 130, bis: 42, dauer: 0.18, laut: 1 }];
    case 'snare':
      return [
        { welle: 'rauschen', dauer: 0.14, laut: 1, filter: { art: 'bandpass', von: 1900 } },
        { welle: 'triangle', von: 200, bis: 140, dauer: 0.08, laut: 0.6 },
      ];
    case 'hut':
      return [{ welle: 'rauschen', dauer: 0.045, laut: 1, filter: { art: 'highpass', von: 7500 } }];
  }
}

/** Eine Note zur Zeit `taktStart` des Takts einplanen. */
export function spieleNote(
  ctx: BaseAudioContext,
  ziel: AudioNode,
  rauschen: AudioBuffer,
  f: Fassung,
  n: Note,
  taktStart: number,
): void {
  const schlag = 60 / TEMPO[f];
  const rezept = stimme(n.instrument, n.hz, n.dauer * schlag);
  spiele(ctx, ziel, rauschen, rezept, { zeit: taktStart + n.zeit * schlag, laut: n.laut });
}

export class Musik {
  private readonly busse: Record<Fassung, GainNode>;
  private fassung: Fassung | null = null;
  private takt = 0;
  private taktStart = 0;
  /** Nächste noch nicht eingeplante Note des laufenden Takts. */
  private naechste = 0;
  private noten: Note[] = [];

  constructor(
    private readonly ctx: BaseAudioContext,
    ziel: AudioNode,
    private readonly rauschen: AudioBuffer,
  ) {
    const bus = (): GainNode => {
      const g = ctx.createGain();
      g.gain.value = 0;
      g.connect(ziel);
      return g;
    };
    this.busse = { menue: bus(), match: bus() };
  }

  /** Fassung wechseln: die alte blendet aus, die neue beginnt mit ihrem ersten Takt. */
  private wechsle(f: Fassung): void {
    const jetzt = this.ctx.currentTime;
    for (const name of ['menue', 'match'] as const) {
      this.busse[name].gain.setTargetAtTime(name === f ? 1 : 0, jetzt, BLENDE);
    }
    this.fassung = f;
    this.beginne(0, jetzt + 0.05);
  }

  private beginne(takt: number, start: number): void {
    this.takt = takt;
    this.taktStart = start;
    this.noten = notenFuerTakt(this.fassung!, takt);
    this.naechste = 0;
  }

  /** Einmal je Bild: alles einplanen, was bald beginnt. */
  plane(f: Fassung): void {
    if (f !== this.fassung) this.wechsle(f);
    const jetzt = this.ctx.currentTime;
    const art = this.fassung!;
    // nach einer langen Pause nicht alles nachholen
    if (jetzt > this.taktStart + taktDauer(art) + 0.5) this.beginne(this.takt + 1, jetzt + 0.05);
    for (;;) {
      const n = this.noten[this.naechste];
      if (!n) {
        const start = this.taktStart + taktDauer(art);
        if (start > jetzt + VORAUS) return;
        this.beginne(this.takt + 1, start);
        continue;
      }
      const zeit = this.taktStart + (n.zeit * 60) / TEMPO[art];
      if (zeit > jetzt + VORAUS) return;
      this.naechste++;
      if (zeit >= jetzt - 0.02) {
        spieleNote(this.ctx, this.busse[art], this.rauschen, art, n, this.taktStart);
      }
    }
  }
}

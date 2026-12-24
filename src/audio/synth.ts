/**
 * Klänge aus Schichten: ein Oszillator oder Rauschen, dazu Hüllkurve, Filter und Zittern. Alles
 * wird im Browser erzeugt; für einige Klänge gibt es zusätzlich Aufnahmen (aufnahmen.ts). Effekte (klaenge.ts) und Musik (musik.ts)
 * benutzen denselben Weg.
 */
export interface Schicht {
  welle: OscillatorType | 'rauschen';
  /** Tonhöhe am Anfang und am Ende in Hz (bei Rauschen ohne Wirkung). */
  von?: number;
  bis?: number;
  /** Dauer in Sekunden, Beginn nach dem Start des Klangs. */
  dauer: number;
  ab?: number;
  /** Spitzenwert 0 bis 1. */
  laut: number;
  /** Anschwellzeit in Sekunden. */
  an?: number;
  filter?: { art: BiquadFilterType; von: number; bis?: number; q?: number };
  /** Schnelles Auf und Ab der Tonhöhe. */
  zittern?: { hz: number; tiefe: number };
  /** Verzerrung: 1 kaum hörbar, 8 sehr rau. */
  rau?: number;
}

export type Rezept = readonly Schicht[];

export interface Abspiel {
  /** Startzeit im AudioContext. */
  zeit: number;
  /** Faktor auf alle Tonhöhen und Filter. */
  hoehe?: number;
  laut?: number;
  /** Faktor auf alle Zeiten. */
  streck?: number;
  /** −1 links bis 1 rechts. */
  pan?: number;
}

/** Wie lange ein Rezept klingt (Sekunden). */
export function dauerVon(r: Rezept, streck = 1): number {
  return Math.max(0, ...r.map((s) => (s.ab ?? 0) + s.dauer)) * streck;
}

/** Zwei Sekunden weißes Rauschen; einmal je AudioContext erzeugen und wiederverwenden. */
export function rauschPuffer(ctx: BaseAudioContext): AudioBuffer {
  const puffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 2), ctx.sampleRate);
  const daten = puffer.getChannelData(0);
  for (let i = 0; i < daten.length; i++) daten[i] = Math.random() * 2 - 1;
  return puffer;
}

/** Weiche Übersteuerung, je Stärke einmal berechnet. */
const RAU = new Map<number, Float32Array<ArrayBuffer>>();
export function rauKurve(staerke: number): Float32Array<ArrayBuffer> {
  let k = RAU.get(staerke);
  if (!k) {
    k = new Float32Array(513);
    for (let i = 0; i < k.length; i++) {
      k[i] = Math.tanh((i / 256 - 1) * staerke) / Math.tanh(staerke);
    }
    RAU.set(staerke, k);
  }
  return k;
}

const hz = (wert: number): number => Math.max(20, Math.min(16000, wert));

export function spiele(
  ctx: BaseAudioContext,
  ziel: AudioNode,
  rauschen: AudioBuffer,
  rezept: Rezept,
  a: Abspiel,
): void {
  const hoehe = a.hoehe ?? 1;
  const streck = a.streck ?? 1;
  let ausgang = ziel;
  if (a.pan && typeof ctx.createStereoPanner === 'function') {
    const p = ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, a.pan));
    p.connect(ziel);
    ausgang = p;
  }
  for (const s of rezept) {
    const t = a.zeit + (s.ab ?? 0) * streck;
    const dauer = s.dauer * streck;
    const ende = t + dauer;
    const an = Math.min(s.an ?? 0.004, dauer / 2);
    const spitze = Math.max(0.0002, s.laut * (a.laut ?? 1));

    const huelle = ctx.createGain();
    huelle.gain.setValueAtTime(0.0001, t);
    huelle.gain.linearRampToValueAtTime(spitze, t + an);
    huelle.gain.exponentialRampToValueAtTime(0.0001, ende);
    huelle.connect(ausgang);

    let eingang: AudioNode = huelle;
    if (s.rau) {
      const w = ctx.createWaveShaper();
      w.curve = rauKurve(s.rau);
      w.connect(huelle);
      eingang = w;
    }
    if (s.filter) {
      const f = ctx.createBiquadFilter();
      f.type = s.filter.art;
      f.Q.value = s.filter.q ?? 0.8;
      f.frequency.setValueAtTime(hz(s.filter.von * hoehe), t);
      if (s.filter.bis) f.frequency.exponentialRampToValueAtTime(hz(s.filter.bis * hoehe), ende);
      f.connect(eingang);
      eingang = f;
    }

    let quelle: AudioScheduledSourceNode;
    if (s.welle === 'rauschen') {
      const b = ctx.createBufferSource();
      b.buffer = rauschen;
      b.loop = true;
      b.connect(eingang);
      // an zufälliger Stelle beginnen, damit nicht alle Knalle gleich klingen
      b.start(t, Math.random() * rauschen.duration);
      quelle = b;
    } else {
      const o = ctx.createOscillator();
      o.type = s.welle;
      o.frequency.setValueAtTime(hz((s.von ?? 440) * hoehe), t);
      if (s.bis) o.frequency.exponentialRampToValueAtTime(hz(s.bis * hoehe), ende);
      if (s.zittern) {
        const lfo = ctx.createOscillator();
        const tiefe = ctx.createGain();
        lfo.frequency.value = s.zittern.hz;
        tiefe.gain.value = s.zittern.tiefe * hoehe;
        lfo.connect(tiefe);
        tiefe.connect(o.frequency);
        lfo.start(t);
        lfo.stop(ende + 0.02);
      }
      o.connect(eingang);
      o.start(t);
      quelle = o;
    }
    quelle.stop(ende + 0.02);
    quelle.onended = () => huelle.disconnect();
  }
}

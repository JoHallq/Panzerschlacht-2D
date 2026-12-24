/**
 * Der Signalweg: Ton und Musik je mit eigenem Regler, dahinter ein Compressor und eine weiche
 * Grenze, über die kein Ausschlag hinauskommt.
 */
import { verstaerkung, type Lautstaerke } from './lautstaerke';

/** Höchster Ausschlag am Ausgang (1 wäre die Übersteuerung). */
export const GRENZE = 0.97;
/** Gesamtpegel der Effekte und der Musik; die Musik bleibt deutlich darunter. */
const PEGEL_TON = 0.8;
const PEGEL_MUSIK = 0.45;

/** Bis KNIE unverändert, darüber sanft zur GRENZE; Eingang −1 bis 1. */
export function grenzKurve(punkte = 2049): Float32Array<ArrayBuffer> {
  const KNIE = 0.7;
  const kurve = new Float32Array(punkte);
  for (let i = 0; i < punkte; i++) {
    const x = (i / (punkte - 1)) * 2 - 1;
    const a = Math.abs(x);
    const rest = GRENZE - KNIE;
    const y = a <= KNIE ? a : KNIE + rest * Math.tanh((a - KNIE) / rest);
    kurve[i] = Math.sign(x) * y;
  }
  return kurve;
}

export interface Mischpult {
  ton: GainNode;
  musik: GainNode;
  stelle(l: Lautstaerke): void;
}

export function mischpult(ctx: BaseAudioContext, l: Lautstaerke): Mischpult {
  const grenze = ctx.createWaveShaper();
  grenze.curve = grenzKurve();
  grenze.connect(ctx.destination);
  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -14;
  compressor.knee.value = 8;
  compressor.ratio.value = 12;
  compressor.attack.value = 0.003;
  compressor.release.value = 0.2;
  compressor.connect(grenze);
  const ton = ctx.createGain();
  const musik = ctx.createGain();
  ton.connect(compressor);
  musik.connect(compressor);
  ton.gain.value = verstaerkung(l, 'ton') * PEGEL_TON;
  musik.gain.value = verstaerkung(l, 'musik') * PEGEL_MUSIK;
  return {
    ton,
    musik,
    stelle(neu) {
      ton.gain.setTargetAtTime(verstaerkung(neu, 'ton') * PEGEL_TON, ctx.currentTime, 0.03);
      musik.gain.setTargetAtTime(verstaerkung(neu, 'musik') * PEGEL_MUSIK, ctx.currentTime, 0.03);
    },
  };
}

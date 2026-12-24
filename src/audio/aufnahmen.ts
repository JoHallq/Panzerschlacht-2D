/**
 * Echte Aufnahmen (Ordner aufnahmen/, alle CC0, siehe HERKUNFT.md). Eine Datei `<klang>-<nr>.ogg`
 * ersetzt das Rezept <klang> aus klaenge.ts; gibt es mehrere, wechseln sie sich zufällig ab.
 * Geladen wird erst nach der ersten Eingabe. Bis dahin und wenn der Browser die Datei nicht lesen
 * kann, klingt das erzeugte Rezept.
 */
import type { KlangName } from './klaenge';
import type { Abspiel } from './synth';

const DATEIEN = import.meta.glob<string>('./aufnahmen/*.ogg', {
  query: '?url',
  import: 'default',
  eager: true,
});

/** Bei diesen Klängen spielt das Rezept leiser mit: tiefer Bass unter dem Knall. */
export const MIT_UNTERBAU: readonly KlangName[] = ['explosion', 'zerstoert'];
export const UNTERBAU_LAUT = 0.5;
/** Spitzenwert, auf den jede Aufnahme gebracht wird (die Pakete sind verschieden laut). */
const SPITZE: Partial<Record<KlangName, number>> = { rattern: 0.5, treffer: 0.4, zerstoert: 0.95 };
const SPITZE_STANDARD = 0.75;

export interface Aufnahme {
  puffer: AudioBuffer;
  /** Stille am Anfang in Sekunden, sie wird übersprungen. */
  start: number;
  /** Faktor bis zum gewünschten Spitzenwert. */
  laut: number;
}

/** Klang-Name aus dem Dateinamen: „./aufnahmen/explosion-2.ogg“ → „explosion“. */
export function klangAus(pfad: string): KlangName {
  return pfad.replace(/^.*\//, '').replace(/-\d+\.ogg$/, '') as KlangName;
}

export const AUFNAHME_KLAENGE: readonly KlangName[] = [
  ...new Set(Object.keys(DATEIEN).map(klangAus)),
];

/** Wo der Ton beginnt und wie laut er ist. */
export function vermesse(daten: Float32Array, rate: number): { start: number; spitze: number } {
  let spitze = 0;
  for (const d of daten) spitze = Math.max(spitze, Math.abs(d));
  const i = daten.findIndex((d) => Math.abs(d) > spitze * 0.05);
  return { start: Math.max(0, i / rate - 0.003), spitze };
}

export class Aufnahmen {
  private fertig = new Map<KlangName, Aufnahme[]>();

  async lade(ctx: BaseAudioContext, dateien: Record<string, string> = DATEIEN): Promise<void> {
    await Promise.all(
      Object.entries(dateien).map(async ([pfad, url]) => {
        try {
          const antwort = await fetch(url);
          if (!antwort.ok) return;
          const puffer = await ctx.decodeAudioData(await antwort.arrayBuffer());
          const { start, spitze } = vermesse(puffer.getChannelData(0), puffer.sampleRate);
          if (spitze <= 0) return;
          const klang = klangAus(pfad);
          const laut = (SPITZE[klang] ?? SPITZE_STANDARD) / spitze;
          this.fertig.set(klang, [...(this.fertig.get(klang) ?? []), { puffer, start, laut }]);
        } catch {
          // dieser Browser kann die Datei nicht: das Rezept klingt weiter
        }
      }),
    );
  }

  hole(klang: KlangName): Aufnahme | undefined {
    const liste = this.fertig.get(klang);
    return liste?.[Math.floor(Math.random() * liste.length)];
  }
}

export function spieleAufnahme(
  ctx: BaseAudioContext,
  ziel: AudioNode,
  a: Aufnahme,
  wie: Abspiel,
): void {
  const quelle = ctx.createBufferSource();
  quelle.buffer = a.puffer;
  // schwächer verstimmt als erzeugte Klänge (sonst klingt es unecht), dazu etwas Zufall
  quelle.playbackRate.value = (wie.hoehe ?? 1) ** 0.6 * (0.95 + Math.random() * 0.1);
  const pegel = ctx.createGain();
  pegel.gain.value = a.laut * (wie.laut ?? 1);
  quelle.connect(pegel);
  let ausgang: AudioNode = pegel;
  if (wie.pan && typeof ctx.createStereoPanner === 'function') {
    const p = ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, wie.pan));
    pegel.connect(p);
    ausgang = p;
  }
  ausgang.connect(ziel);
  quelle.start(wie.zeit, a.start);
  quelle.onended = () => ausgang.disconnect();
}

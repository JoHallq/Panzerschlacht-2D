/**
 * Begrenzt, wie viel gleichzeitig klingt: Eine Salve aus 48 Geschossen darf weder übersteuern
 * noch ruckeln. Gleiche Klänge im selben Bild werden zusammengefasst, zu dichte Folgen
 * ausgedünnt, und insgesamt gibt es höchstens MAX_STIMMEN Klänge zugleich.
 */
import { REZEPTE, type KlangName } from './klaenge';
import { dauerVon } from './synth';
import { RANG_WICHTIG, type Wunsch } from './wuensche';

export const MAX_STIMMEN = 20;
/** Zusätzliche Plätze, die nur wichtige Klänge (Zerstörung, Zug, Ende) nutzen dürfen. */
export const RESERVE = 6;
export const PRO_BILD = 3;
/** Frühestens so viele Sekunden später klingt derselbe Klang noch einmal. */
export const MIN_ABSTAND = 0.045;

export class Stimmen {
  private enden: number[] = [];
  private zuletzt = new Map<KlangName, number>();

  /** Wie viele Klänge zur Zeit `jetzt` noch klingen. */
  aktiv(jetzt: number): number {
    this.enden = this.enden.filter((e) => e > jetzt);
    return this.enden.length;
  }

  /** Aus den Wünschen eines Bildes die Klänge, die wirklich gespielt werden. */
  waehle(wuensche: readonly Wunsch[], jetzt: number): Wunsch[] {
    let belegt = this.aktiv(jetzt);
    const jeKlang = new Map<KlangName, Wunsch[]>();
    for (const w of [...wuensche].sort((a, b) => b.rang - a.rang || b.laut - a.laut)) {
      const liste = jeKlang.get(w.klang) ?? [];
      liste.push(w);
      jeKlang.set(w.klang, liste);
    }
    const aus: Wunsch[] = [];
    for (const [klang, liste] of jeKlang) {
      const letzte = this.zuletzt.get(klang);
      const wichtig = liste[0]!.rang >= RANG_WICHTIG;
      if (!wichtig && letzte !== undefined && jetzt - letzte < MIN_ABSTAND) continue;
      // was wegfällt, macht die übrigen etwas lauter (zusammengefasst)
      const mehr = Math.min(1.3, 1 + Math.max(0, liste.length - PRO_BILD) * 0.05);
      for (const w of liste.slice(0, PRO_BILD)) {
        if (belegt >= MAX_STIMMEN + (w.rang >= RANG_WICHTIG ? RESERVE : 0)) break;
        belegt++;
        this.enden.push(jetzt + dauerVon(REZEPTE[klang], w.streck));
        this.zuletzt.set(klang, jetzt);
        aus.push({ ...w, laut: w.laut * mehr });
      }
    }
    return aus;
  }
}

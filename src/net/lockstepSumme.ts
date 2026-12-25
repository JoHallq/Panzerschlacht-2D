/**
 * Lockstep: Prüfsummen (3.3). Verglichen wird nach der Runde (Rundenanfang und Matchende getrennt), nicht
 * nach der Reihenfolge: So bleibt der Vergleich richtig, wenn eine Nachricht verloren geht oder ein
 * Wiedereinsteiger Runden nachrechnet.
 */
export interface Pruefsumme {
  runde: number;
  tick: number;
  hash: number;
  /** Summe am Matchende (sonst am Rundenanfang). */
  ende?: boolean;
}

function schluessel(p: Pruefsumme): number {
  return p.ende ? -p.runde : p.runde;
}

function gleich(a: Pruefsumme, b: Pruefsumme): boolean {
  return a.runde === b.runde && a.tick === b.tick && a.hash === b.hash && !a.ende === !b.ende;
}

export class Pruefsummen {
  private readonly eigene = new Map<number, Pruefsumme>();
  private readonly fremde = new Map<string, Map<number, Pruefsumme>>();

  /** Eigene Summe merken; liefert die Peers, deren schon eingetroffene Summe abweicht. */
  meldeEigene(p: Pruefsumme): string[] {
    this.eigene.set(schluessel(p), { ...p });
    return [...this.fremde]
      .filter(([, liste]) => {
        const f = liste.get(schluessel(p));
        return f !== undefined && !gleich(f, p);
      })
      .map(([von]) => von);
  }

  /** Fremde Summe merken; false, wenn sie von der eigenen gleichen Ticks abweicht. */
  empfange(von: string, p: Pruefsumme): boolean {
    let liste = this.fremde.get(von);
    if (!liste) this.fremde.set(von, (liste = new Map()));
    const da = liste.get(schluessel(p));
    if (da && !gleich(da, p)) return false;
    liste.set(schluessel(p), { ...p });
    const e = this.eigene.get(schluessel(p));
    return !e || gleich(e, p);
  }
}

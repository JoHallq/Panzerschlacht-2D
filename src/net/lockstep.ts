/**
 * Lockstep (3.3, 3.5): Jeder Browser rechnet dasselbe Match. Nur die Eingaben gehen übers Netz.
 * Eine Eingabe für den Tick t wird 6 Ticks vorher geschickt (VERZOEGERUNG); gerechnet wird Tick t
 * erst, wenn von allen Menschen die Eingabe da ist.
 *
 * Bots: Mit `bots` allein (ohne botIds) rechnet jeder Browser sie selbst. Mit `botIds` rechnet sie
 * nur der Host; ihre Eingaben gehen wie Eingaben des Hosts durchs Netz (Besitzer = Host).
 *
 * Die App ruft 60-mal pro Sekunde takt() auf und gibt vorher mit eingabe() für jeden lokalen
 * Panzer die aktuelle Eingabe (oder null). Am Ende jeder Runde und beim Matchende vergleichen alle
 * ihre Prüfsumme mit der des Hosts (lockstepSumme.ts).
 *
 * Verstöße: Schickt ein Gast Unmögliches, weicht seine Prüfsumme ab oder bricht er selbst ab, schließt
 * ihn der Host aus (Aufgabe wie nach einer Trennung), die anderen spielen weiter. Nur der Host kann
 * das Match für alle abbrechen.
 *
 * Aufgabe nach Trennung (3.5): Nur der Host zählt. Ist ein Mensch GETRENNT_TAKTE weg, schickt der
 * Host { aufgabe, tankId, tick } mit tick = letzter Eingabe-Tick des Panzers + 1. Eingaben ab dem
 * Tick werden verworfen (null), am Tick selbst gilt `aufgeben`.
 *
 * Wiedereinstieg: Kommt ein Gast nach längerer Trennung (oder mit neuer Verbindung) wieder, schickt
 * der Host Spielstand und Eingabe-Log (lockstepStand.ts); der Gast rechnet nach, bis er aufholt.
 * Mit hostGnade wartet ein Gast bis zu 30 s auf die Rückkehr des Hosts, statt gleich abzubrechen.
 */
import { hatWaffe } from '../sim/vorrat';
import type { Input } from '../sim/world';
import { pruefeGrund } from './hostDaten';
import { LockstepTrennung } from './lockstepTrennung';
import { MAX_RUECKSTAND, MAX_SCHRITTE, VERLAUF } from './lockstepTypen';
import type { NetzNachricht } from './protokoll';

export * from './lockstepTypen';

export class Lockstep extends LockstepTrennung {
  /** Einmal pro Frame (60/s): schickt eigene Eingaben und rechnet, wenn alles da ist. */
  takt(): void {
    if (this.istAus()) return;
    this.takte++;
    this.pruefeGetrennte();
    if (this.istAus()) return;
    if (this.nachholen) return this.holeNach();
    this.schuld = Math.min(this.schuld + 1, MAX_RUECKSTAND);
    let geschafft = 0;
    while (geschafft < MAX_SCHRITTE && this.schuld > 0 && !this.istAus()) {
      this.sendeLokale();
      if (this.wartetAuf().length > 0) break;
      this.schritt();
      geschafft++;
      this.schuld--;
    }
    if (this.istAus()) return;
    // Fehlt eine Eingabe, ist dieser Browser den anderen voraus: dann nicht später mehrere Ticks auf
    // einmal nachholen (das ruckelt), sondern im Tempo der anderen weiterlaufen
    if (this.wartetAuf().length > 0) this.schuld = Math.min(this.schuld, 1);
    if (geschafft > 0) {
      this.zustand = 'laeuft';
      this.warteTakte = 0;
    } else {
      this.zustand = 'wartet';
      this.warteTakte++;
      // wer wartet, behält nichts zurück: Gesammeltes sofort schicken
      this.sendeOffene();
      // etwas ging verloren oder ein Peer startete später: eigene Eingaben ab jetzt erneut schicken
      if (this.warteTakte % 30 === 0) this.sendeNochmal();
    }
  }

  // ---------------------------------------------------------------- Rechnen

  private schritt(): void {
    const m = this.match;
    const alle: Input[] = [];
    for (const id of this.besitzer.keys()) {
      let i = this.eingabeFuer(this.tick, id);
      if (!i) continue;
      const t = m.world.tank(id);
      // eine Waffe, die der Panzer nicht hat, kann kein richtiger Client wählen (Tick-Alter beachten:
      // geprüft wird nur, wenn die Eingabe auch wirkt); ein Bot rechnet mit altem Stand: Waffe weglassen
      if (t && i.weaponId !== undefined && m.isActive(id) && !hatWaffe(t, i.weaponId)) {
        const p = this.besitzer.get(id)!;
        if (!this.botIds.has(id)) {
          if (p === this.transport.host) return this.abbrechen('eingabe');
          this.verstoss(p, 'eingabe');
        }
        // überall gleich weglassen, denn andere können den Tick schon gerechnet haben
        i = { ...i, weaponId: undefined };
      }
      alle.push(i);
    }
    if (this.botIds.size === 0) alle.push(...this.bots(m));
    alle.sort((a, b) => a.tankId - b.tankId);
    m.step(alle);
    this.tick++;
    if (this.istHost) this.standLog.buche(alle);
    this.beiEingaben?.(alle);
    this.eingaben.delete(this.tick - VERLAUF);
    this.nachSchritt(true);
  }

  protected beiNachricht(von: string, n: NetzNachricht): void {
    if (this.zustand === 'abgebrochen' || this.ausgeschlossen.has(von)) return;
    if (n.art === 'eingaben') this.empfangeReihen(von, n.r);
    else if (n.art === 'pruefsumme') this.empfangePruefsumme(von, n);
    else if (n.art === 'aufgabe') this.empfangeAufgabe(von, n.tankId, n.tick);
    else if (n.art === 'stand') this.empfangeStand(von, n);
    else if (n.art === 'hallo') this.beiHallo(von);
    else if (n.art === 'abbruch') {
      if (von === this.transport.host) this.abbrechen(pruefeGrund(n.grund), false);
      else if (this.istHost) this.schliesseAus(von, pruefeGrund(n.grund), true);
    }
  }
}

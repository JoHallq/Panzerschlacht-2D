/**
 * Lockstep (3.3, 3.5): Jeder Browser rechnet dasselbe Match. Nur die Eingaben gehen übers Netz.
 * Eine Eingabe für den Tick t wird 6 Ticks vorher geschickt (VERZOEGERUNG); gerechnet wird Tick t
 * erst, wenn von allen Menschen die Eingabe da ist. Bots rechnet jeder Browser selbst.
 *
 * Die App ruft 60-mal pro Sekunde takt() auf und gibt vorher mit eingabe() für jeden lokalen
 * Panzer die aktuelle Eingabe (oder null). Am Ende jeder Runde und beim Matchende vergleichen alle
 * die Prüfsumme; weicht eine ab, brechen alle ab.
 *
 * Aufgabe nach Trennung (3.5): Nur der Host zählt. Ist ein Mensch GETRENNT_TAKTE weg, schickt der
 * Host { aufgabe, tankId, tick }. Regel: tick = letzte Eingabe-Tick, die der Host von diesem Panzer
 * bekommen hat, plus 1. Eingaben dieses Panzers ab diesem Tick werden verworfen und gelten als
 * null, am Tick selbst gilt `aufgeben`. Der Host schickt die Eingaben davor noch einmal mit, damit
 * auch der letzte Gast sie sicher hat.
 */
import type { Match } from '../sim/turn';
import { hatWaffe } from '../sim/vorrat';
import type { Input } from '../sim/world';
import { eingabeMoeglich, gleicheEingabe } from './lockstepPruefen';
import type { AbbruchGrund, NetzNachricht } from './protokoll';
import type { Transport } from './transport';

/** So viele Ticks liegen zwischen Tastendruck und Wirkung. */
export const VERZOEGERUNG = 6;
/** Wie lange ein Mensch weg sein darf, bevor er aufgibt: 30 Sekunden in takt()-Aufrufen. */
export const GETRENNT_TAKTE = 30 * 60;
/** So viele Ticks darf takt() beim Aufholen höchstens rechnen. */
export const MAX_SCHRITTE = 4;
/** So viele Ticks Rückstand merkt sich takt() höchstens (danach wird aufgegeben, ihn aufzuholen). */
export const MAX_RUECKSTAND = 30;
/** Eine fremde Eingabe darf höchstens so weit vor dem eigenen Tick liegen (sonst unmöglich). */
export const MAX_VORSPRUNG = 2 * VERZOEGERUNG + 2;
/** So viele Ticks hält Lockstep ausgeführte Eingaben vor (für Doppelte und Wiederverbinden). */
const VERLAUF = 20;

export type LockstepZustand = 'laeuft' | 'wartet' | 'beendet' | 'abgebrochen';

export interface LockstepMensch {
  tankId: number;
  peer: string;
}

export type BotEingaben = (m: Match) => Input[];

interface Pruefsumme {
  runde: number;
  tick: number;
  hash: number;
}

export class Lockstep {
  /** Nächster Tick, der gerechnet wird (= Anzahl gerechneter Ticks). */
  tick = 0;
  zustand: LockstepZustand = 'laeuft';
  grund: AbbruchGrund | null = null;
  /** Wie viele takt()-Aufrufe in Folge nichts gerechnet wurde, weil Eingaben fehlen. */
  warteTakte = 0;

  private readonly eingaben = new Map<number, Map<number, Input | null>>();
  private readonly besitzer = new Map<number, string>();
  private readonly lokal: number[];
  private readonly aktuell = new Map<number, Input | null>();
  private readonly aufgebenWunsch = new Set<number>();
  /** Nächster Tick, für den die lokalen Panzer noch eine Eingabe schicken müssen. */
  private sendeTick = VERZOEGERUNG;
  /** Aufgabe pro Panzer: ab diesem Tick (siehe Kopf). */
  private readonly aufgabe = new Map<number, number>();
  /** Host: letzter Tick, von dem eine Eingabe des Panzers da ist. */
  private readonly letzte = new Map<number, number>();
  private readonly getrennt = new Map<string, number>();
  private readonly eigene: Pruefsumme[] = [];
  private readonly fremde = new Map<string, Pruefsumme[]>();
  /** Ticks, die noch zu rechnen sind (jeder takt() zählt einen, jeder Schritt zahlt einen ab). */
  private schuld = 0;
  private runde: number;
  private endeGemeldet = false;
  private readonly abmelden: (() => void)[] = [];

  constructor(
    readonly match: Match,
    private readonly transport: Transport,
    menschen: readonly LockstepMensch[],
    private readonly bots: BotEingaben = () => [],
  ) {
    for (const m of menschen) {
      this.besitzer.set(m.tankId, m.peer);
      this.letzte.set(m.tankId, VERZOEGERUNG - 1);
    }
    this.lokal = menschen.filter((m) => m.peer === transport.ich).map((m) => m.tankId);
    this.runde = match.round;
    this.abmelden.push(
      transport.beiNachricht((von, n) => this.beiNachricht(von, n)),
      transport.beiVerbindung((peer, da) => this.beiVerbindung(peer, da)),
    );
  }

  private get istHost(): boolean {
    return this.transport.ich === this.transport.host;
  }

  /** Setzt die aktuelle Eingabe eines lokalen Panzers (null = nichts tun). */
  eingabe(tankId: number, input: Input | null): void {
    if (this.lokal.includes(tankId)) this.aktuell.set(tankId, input);
  }

  /** Ein lokaler Panzer gibt auf: die nächste geschickte Eingabe trägt `aufgeben`. */
  aufgeben(tankId: number): void {
    if (this.lokal.includes(tankId)) this.aufgebenWunsch.add(tankId);
  }

  /** Panzer-ids, auf deren Eingabe für den nächsten Tick gewartet wird (leer = nichts fehlt). */
  wartetAuf(): number[] {
    return [...this.besitzer.keys()].filter((id) => this.eingabeFuer(this.tick, id) === undefined);
  }

  /** Abgebrochen oder zu Ende? (Eigene Methode, weil sich der Zustand mitten in takt() ändert.) */
  private istAus(): boolean {
    return this.zustand === 'abgebrochen' || this.zustand === 'beendet';
  }

  /** Beendet Lockstep (Abmelden vom Transport). */
  schliessen(): void {
    for (const f of this.abmelden.splice(0)) f();
  }

  /** Einmal pro Frame (60/s): schickt eigene Eingaben und rechnet, wenn alles da ist. */
  takt(): void {
    if (this.zustand === 'abgebrochen' || this.zustand === 'beendet') return;
    this.pruefeGetrennte();
    this.schuld = Math.min(this.schuld + 1, MAX_RUECKSTAND);
    let geschafft = 0;
    while (geschafft < MAX_SCHRITTE && this.schuld > 0 && !this.istAus()) {
      this.sendeLokale();
      if (this.wartetAuf().length > 0) break;
      this.schritt();
      geschafft++;
      this.schuld--;
      if (this.istAus()) break;
    }
    if (this.istAus()) return;
    if (geschafft > 0) {
      this.zustand = 'laeuft';
      this.warteTakte = 0;
    } else {
      this.zustand = 'wartet';
      this.warteTakte++;
    }
  }

  // ---------------------------------------------------------------- Rechnen

  /** Eingabe eines Menschen für einen Tick: undefined = fehlt noch, null = nichts tun. */
  private eingabeFuer(tick: number, tankId: number): Input | null | undefined {
    const ab = this.aufgabe.get(tankId);
    if (ab !== undefined && tick >= ab) {
      return tick === ab ? { tankId, move: 0, angle: 0, power: 0, aufgeben: true } : null;
    }
    if (tick < VERZOEGERUNG) return null;
    return this.eingaben.get(tick)?.get(tankId);
  }

  private schritt(): void {
    const m = this.match;
    const alle: Input[] = [];
    for (const id of this.besitzer.keys()) {
      const i = this.eingabeFuer(this.tick, id);
      if (!i) continue;
      const t = m.world.tank(id);
      // eine Waffe, die der Panzer nicht hat, kann kein richtiger Client wählen (Tick-Alter beachten:
      // geprüft wird nur, wenn die Eingabe auch wirkt)
      if (t && i.weaponId !== undefined && m.isActive(id) && !hatWaffe(t, i.weaponId)) {
        this.abbrechen('eingabe');
        return;
      }
      alle.push(i);
    }
    alle.push(...this.bots(m));
    alle.sort((a, b) => a.tankId - b.tankId);
    m.step(alle);
    this.tick++;
    const verfall = this.tick - VERLAUF;
    this.eingaben.delete(verfall);
    if (m.round !== this.runde) {
      this.runde = m.round;
      this.meldePruefsumme();
    }
    if (m.phase === 'over' && !this.endeGemeldet) {
      this.endeGemeldet = true;
      this.meldePruefsumme();
      if (this.zustand !== 'abgebrochen') this.zustand = 'beendet';
    }
  }

  // ---------------------------------------------------------------- Senden

  private sendeLokale(): void {
    while (this.sendeTick <= this.tick + VERZOEGERUNG) {
      for (const id of this.lokal) {
        let i = this.aktuell.get(id) ?? null;
        if (this.aufgebenWunsch.delete(id)) {
          i = { tankId: id, move: 0, angle: 0, power: 0, ...i, aufgeben: true };
        }
        const kopie = i ? { ...i, tankId: id } : null;
        this.merke(this.sendeTick, id, kopie);
        this.transport.sende('alle', {
          art: 'eingabe',
          tick: this.sendeTick,
          tankId: id,
          input: kopie,
        });
      }
      this.sendeTick++;
    }
  }

  private merke(tick: number, tankId: number, input: Input | null): void {
    let reihe = this.eingaben.get(tick);
    if (!reihe) this.eingaben.set(tick, (reihe = new Map()));
    reihe.set(tankId, input);
    this.letzte.set(tankId, Math.max(this.letzte.get(tankId) ?? 0, tick));
  }

  // ---------------------------------------------------------------- Empfangen

  private beiNachricht(von: string, n: NetzNachricht): void {
    if (this.zustand === 'abgebrochen') return;
    if (n.art === 'eingabe') this.empfangeEingabe(von, n.tick, n.tankId, n.input);
    else if (n.art === 'pruefsumme') this.empfangePruefsumme(von, n);
    else if (n.art === 'aufgabe') this.empfangeAufgabe(von, n.tankId, n.tick);
    else if (n.art === 'abbruch') this.uebernehmeAbbruch(n.grund);
  }

  private empfangeEingabe(von: string, tick: number, tankId: number, input: Input | null): void {
    const besitzer = this.besitzer.get(tankId);
    const vomHost = von === this.transport.host && this.aufgabe.has(tankId);
    const ok =
      Number.isInteger(tick) &&
      Number.isInteger(tankId) &&
      besitzer !== undefined &&
      (besitzer === von || vomHost) &&
      tick >= VERZOEGERUNG &&
      tick <= this.tick + MAX_VORSPRUNG &&
      (input === null || eingabeMoeglich(input, tankId));
    if (!ok) return this.abbrechen('eingabe');
    if (tick < this.tick - VERLAUF) return; // uralt (Wiederholung nach dem Wiederverbinden)
    const ab = this.aufgabe.get(tankId);
    if (ab !== undefined && tick >= ab) return; // nach der Aufgabe zählt nichts mehr
    const da = this.eingaben.get(tick)?.get(tankId);
    if (da !== undefined) {
      // doppelt: nur eine genaue Wiederholung (nach dem Wiederverbinden) ist erlaubt
      if (!gleicheEingabe(da, input)) this.abbrechen('eingabe');
      return;
    }
    if (tick < this.tick) return;
    this.merke(tick, tankId, input);
  }

  private empfangeAufgabe(von: string, tankId: number, tick: number): void {
    const ok =
      von === this.transport.host &&
      this.besitzer.has(tankId) &&
      Number.isInteger(tick) &&
      tick >= VERZOEGERUNG;
    if (!ok) return this.abbrechen('eingabe');
    if (this.aufgabe.has(tankId)) return;
    if (tick < this.tick) return this.abbrechen('getrennt'); // schon weitergerechnet: nicht mehr einholbar
    this.aufgabe.set(tankId, tick);
    // schon erhaltene Eingaben ab dem Tick gelten nicht mehr
    for (const [t, reihe] of this.eingaben) if (t >= tick) reihe.delete(tankId);
  }

  // ---------------------------------------------------------------- Prüfsumme

  private meldePruefsumme(): void {
    const p: Pruefsumme = { runde: this.match.round, tick: this.tick, hash: this.match.hash() };
    this.eigene.push(p);
    this.transport.sende('alle', { art: 'pruefsumme', ...p });
    for (const liste of this.fremde.values()) this.vergleiche(liste, this.eigene.length - 1);
  }

  private empfangePruefsumme(von: string, n: Pruefsumme): void {
    let liste = this.fremde.get(von);
    if (!liste) this.fremde.set(von, (liste = []));
    liste.push({ runde: n.runde, tick: n.tick, hash: n.hash });
    this.vergleiche(liste, liste.length - 1);
  }

  /** Vergleicht die Prüfsumme Nummer i eines anderen mit der eigenen gleicher Nummer (wenn da). */
  private vergleiche(liste: Pruefsumme[], i: number): void {
    const f = liste[i];
    const e = this.eigene[i];
    if (!f || !e) return;
    if (f.runde !== e.runde || f.tick !== e.tick || f.hash !== e.hash) this.abbrechen('pruefsumme');
  }

  // ---------------------------------------------------------------- Trennen

  private beiVerbindung(peer: string, da: boolean): void {
    if (!da) {
      if (peer === this.transport.host && !this.istHost) return this.abbrechen('host-weg', false);
      if (this.istHost && [...this.besitzer.values()].includes(peer)) this.getrennt.set(peer, 0);
      return;
    }
    this.getrennt.delete(peer);
    if (this.zustand === 'abgebrochen') return;
    // alles, was der zurückgekehrte Peer verpasst haben kann, noch einmal schicken
    const ab = Math.max(VERZOEGERUNG, this.tick - VERZOEGERUNG - 2);
    for (let t = ab; t < this.sendeTick; t++) {
      for (const id of this.lokal) {
        const i = this.eingaben.get(t)?.get(id);
        if (i !== undefined)
          this.transport.sende(peer, { art: 'eingabe', tick: t, tankId: id, input: i });
      }
    }
    if (this.istHost) {
      for (const [tankId, tick] of this.aufgabe)
        this.transport.sende(peer, { art: 'aufgabe', tankId, tick });
    }
  }

  /** Host: zählt, wie lange Menschen weg sind, und lässt sie nach 30 Sekunden aufgeben. */
  private pruefeGetrennte(): void {
    for (const [peer, takte] of [...this.getrennt]) {
      if (takte + 1 < GETRENNT_TAKTE) {
        this.getrennt.set(peer, takte + 1);
        continue;
      }
      this.getrennt.delete(peer);
      for (const [tankId, p] of this.besitzer) if (p === peer) this.geheAuf(tankId);
    }
  }

  private geheAuf(tankId: number): void {
    if (this.aufgabe.has(tankId)) return;
    const tick = (this.letzte.get(tankId) ?? VERZOEGERUNG - 1) + 1;
    this.empfangeAufgabe(this.transport.host, tankId, tick);
    this.transport.sende('alle', { art: 'aufgabe', tankId, tick });
    // die letzten Eingaben davor noch einmal an alle (wer sie hat, ignoriert sie), damit niemand auf eine verlorene wartet
    for (let t = Math.max(VERZOEGERUNG, this.tick - VERZOEGERUNG - 2); t < tick; t++) {
      const i = this.eingaben.get(t)?.get(tankId);
      if (i !== undefined)
        this.transport.sende('alle', { art: 'eingabe', tick: t, tankId, input: i });
    }
  }

  // ---------------------------------------------------------------- Abbruch

  private abbrechen(grund: AbbruchGrund, melden = true): void {
    if (this.zustand === 'abgebrochen') return;
    this.zustand = 'abgebrochen';
    this.grund = grund;
    if (melden) this.transport.sende('alle', { art: 'abbruch', grund });
  }

  private uebernehmeAbbruch(grund: AbbruchGrund): void {
    this.abbrechen(grund, false);
  }
}

/**
 * Lockstep, Teil 1: Zustand, Senden und Empfangen von Eingaben, Aufgaben und Prüfsummen. Die
 * Klasse Lockstep (lockstep.ts) setzt Trennung/Wiedereinstieg und den Takt darauf.
 */
import type { Match } from '../sim/turn';
import type { Input } from '../sim/world';
import { baueReihen, entpacke, normal } from './lockstepDraht';
import { eingabeMoeglich, gleicheEingabe, summeMoeglich } from './lockstepPruefen';
import { StandLog } from './lockstepStand';
import { Pruefsummen, type Pruefsumme } from './lockstepSumme';
import {
  MAX_VORSPRUNG,
  SENDE_ALLE,
  VERLAUF,
  VERZOEGERUNG,
  GETRENNT_TAKTE,
  dauerAnteil,
  type BotEingaben,
  type LockstepMensch,
  type LockstepOptionen,
  type LockstepZustand,
} from './lockstepTypen';
import type { AbbruchGrund, NetzNachricht } from './protokoll';
import type { Transport } from './transport';

export abstract class LockstepBasis {
  /** Nächster Tick, der gerechnet wird (= Anzahl gerechneter Ticks). */
  tick = 0;
  zustand: LockstepZustand = 'laeuft';
  grund: AbbruchGrund | null = null;
  /** Wie viele takt()-Aufrufe in Folge nichts gerechnet wurde, weil Eingaben fehlen. */
  warteTakte = 0;
  /** Meldet die Eingaben, die in einem Tick gerechnet wurden (für die Anzeige fremder Ziele). */
  beiEingaben: ((alle: readonly Input[]) => void) | null = null;
  /** Meldet ein neues Match-Objekt (nach dem Wiedereinstieg); die App baut ihre Ansicht neu. */
  beiMatchErsetzt: ((m: Match) => void) | null = null;

  protected readonly eingaben = new Map<number, Map<number, Input | null>>();
  protected readonly besitzer = new Map<number, string>();
  protected readonly lokal: number[];
  protected readonly botIds: Set<number>;
  protected readonly aktuell = new Map<number, Input | null>();
  protected readonly aufgebenWunsch = new Set<number>();
  protected sendeTick = VERZOEGERUNG;
  /** Eigene Eingaben vor diesem Tick sind schon an alle geschickt. */
  protected gesendetBis = VERZOEGERUNG;
  protected readonly aufgabe = new Map<number, number>();
  protected readonly letzte = new Map<number, number>();
  protected readonly getrennt = new Map<string, number>();
  protected readonly summen = new Pruefsummen();
  protected readonly standLog = new StandLog();
  protected readonly standGesendet = new Map<string, number>();
  /** Host: Menschen, die wegen eines Verstoßes nicht mehr mitspielen. */
  protected readonly ausgeschlossen = new Set<string>();
  protected takte = 0;
  /** Wiedereinstieg: Eingaben, die noch nachzurechnen sind, und der Tick, bei dem das endet. */
  protected nachholen: Input[][] | null = null;
  protected nachholPos = 0;
  protected nachholEnde = 0;
  protected schuld = 0;
  protected runde: number;
  protected endeGemeldet = false;
  protected readonly abmelden: (() => void)[] = [];

  constructor(
    public match: Match,
    protected readonly transport: Transport,
    menschen: readonly LockstepMensch[],
    protected readonly bots: BotEingaben = () => [],
    protected readonly opt: LockstepOptionen = {},
  ) {
    this.botIds = new Set(opt.botIds ?? []);
    for (const m of menschen) this.besitzer.set(m.tankId, m.peer);
    for (const id of this.botIds) this.besitzer.set(id, transport.host);
    for (const id of this.besitzer.keys()) this.letzte.set(id, VERZOEGERUNG - 1);
    this.lokal = [...this.besitzer].filter(([, p]) => p === transport.ich).map(([id]) => id);
    this.runde = match.round;
    if (this.istHost) this.standLog.setze(match, 0);
    if (this.istHost) {
      transport.weiterleiten = (von, an, n) => this.darfWeiter(von, an, n);
      this.abmelden.push(() => (transport.weiterleiten = null));
    }
    this.abmelden.push(
      transport.beiNachricht((von, n) => this.beiNachricht(von, n)),
      transport.beiVerbindung((peer, da) => this.beiVerbindung(peer, da)),
    );
  }

  protected abstract beiNachricht(von: string, n: NetzNachricht): void;
  protected abstract beiVerbindung(peer: string, da: boolean): void;
  protected abstract geheAuf(tankId: number): void;

  protected get istHost(): boolean {
    return this.transport.ich === this.transport.host;
  }

  /** Tick, bis zu dem dieser Browser schon (oder gleich) gerechnet hat. */
  protected get basis(): number {
    return this.nachholen ? this.nachholEnde : this.tick;
  }

  /** Läuft gerade der Wiedereinstieg (Nachrechnen)? */
  get holtNach(): boolean {
    return this.nachholen !== null;
  }

  /** Setzt die aktuelle Eingabe eines lokalen Panzers (null = nichts tun). */
  eingabe(tankId: number, input: Input | null): void {
    if (!this.lokal.includes(tankId) || this.botIds.has(tankId)) return;
    // Schuss und Item, die noch nicht verschickt sind (während gewartet wird), nicht überschreiben
    const alt = this.aktuell.get(tankId);
    if (input && alt) {
      if (alt.confirm && !input.confirm) input = { ...input, confirm: true };
      if (alt.item !== undefined && input.item === undefined) {
        input = { ...input, item: alt.item, itemX: alt.itemX, itemY: alt.itemY };
      }
    }
    this.aktuell.set(tankId, input);
  }

  /** Ein lokaler Panzer gibt auf: die nächste geschickte Eingabe trägt `aufgeben`. */
  aufgeben(tankId: number): void {
    if (this.lokal.includes(tankId) && !this.botIds.has(tankId)) this.aufgebenWunsch.add(tankId);
  }

  /** Panzer-ids, auf deren Eingabe für den nächsten Tick gewartet wird (leer = nichts fehlt). */
  wartetAuf(): number[] {
    if (this.nachholen) return [];
    return [...this.besitzer.keys()].filter((id) => this.eingabeFuer(this.tick, id) === undefined);
  }

  /** Takte, bis der Panzer wegen Trennung aufgibt; null = er ist nicht getrennt. */
  getrenntRest(tankId: number): number | null {
    const t = this.getrennt.get(this.besitzer.get(tankId) ?? '');
    return t === undefined ? null : Math.max(0, GETRENNT_TAKTE - t);
  }

  /** Hat der Panzer (wegen Trennung oder freiwillig) schon aufgegeben? */
  hatAufgegeben(tankId: number): boolean {
    return this.aufgabe.has(tankId);
  }

  /** Peer-id des Menschen, der den Panzer steuert (bei Bots der Host). */
  besitzerVon(tankId: number): string | undefined {
    return this.besitzer.get(tankId);
  }

  /** Abgebrochen oder zu Ende? (Eigene Methode, weil sich der Zustand mitten in takt() ändert.) */
  protected istAus(): boolean {
    return this.zustand === 'abgebrochen' || this.zustand === 'beendet';
  }

  /** Beendet Lockstep (Abmelden vom Transport). */
  schliessen(): void {
    for (const f of this.abmelden.splice(0)) f();
  }

  // ---------------------------------------------------------------- Rechnen

  /** Eingabe eines Menschen für einen Tick: undefined = fehlt noch, null = nichts tun. */
  protected eingabeFuer(tick: number, tankId: number): Input | null | undefined {
    const ab = this.aufgabe.get(tankId);
    if (ab !== undefined && tick >= ab) {
      return tick === ab ? { tankId, move: 0, angle: 0, power: 0, aufgeben: true } : null;
    }
    if (tick < VERZOEGERUNG) return null;
    return this.eingaben.get(tick)?.get(tankId);
  }

  // ---------------------------------------------------------------- Senden

  protected sendeLokale(): void {
    while (this.sendeTick <= this.tick + VERZOEGERUNG) {
      const botEingaben = this.botIds.size > 0 && this.istHost ? this.bots(this.match) : [];
      for (const id of this.lokal) {
        let i = this.botIds.has(id)
          ? (botEingaben.find((b) => b.tankId === id) ?? null)
          : (this.aktuell.get(id) ?? null);
        if (this.aufgebenWunsch.delete(id)) {
          i = { tankId: id, move: 0, angle: 0, power: 0, ...i, aufgeben: true };
        }
        const kopie = normal(i ? { ...i, tankId: id } : null);
        // Schuss, Item und Aufgabe zählen nur für den ersten Tick, den dieses Eingabe-Paket trifft
        this.aktuell.set(id, dauerAnteil(this.aktuell.get(id) ?? null));
        this.merke(this.sendeTick, id, kopie);
      }
      this.sendeTick++;
    }
    if (this.sendeTick - this.gesendetBis >= SENDE_ALLE) this.sendeOffene();
  }

  /** Gesammelte eigene Eingaben jetzt an alle schicken. */
  protected sendeOffene(): void {
    if (this.gesendetBis >= this.sendeTick) return;
    this.sendeReihen('alle', this.gesendetBis, this.sendeTick, this.lokal);
    this.gesendetBis = this.sendeTick;
  }

  /** Bekannte Eingaben der Panzer ids von ab bis vor bis in einer Nachricht. */
  protected sendeReihen(an: string, ab: number, bis: number, ids: readonly number[]): void {
    const r = baueReihen(ab, bis, ids, (t, id) => this.eingaben.get(t)?.get(id));
    if (r.length > 0) this.transport.sende(an, { art: 'eingaben', r });
  }

  /** Nachricht mit Eingaben auspacken: Entweder zählt sie ganz oder (Verstoß) gar nicht. */
  protected empfangeReihen(von: string, r: unknown): void {
    if (!this.reihenErlaubt(von, r)) return this.verstoss(von, 'eingabe');
    entpacke(r, (tick, tankId, input) => {
      this.empfangeEingabe(von, tick, tankId, input);
      return true;
    });
  }

  /** Prüft eine Nachricht mit Eingaben, ohne etwas zu ändern. */
  private reihenErlaubt(von: string, r: unknown): boolean {
    return entpacke(r, (tick, tankId, input) => this.eingabeErlaubt(von, tick, tankId, input));
  }

  /**
   * Host: Was darf ein Gast an die anderen Gäste schicken? Nur Eingaben, die auch der Host annimmt, und
   * Chat, immer an alle: So kann niemand einzelnen Gästen etwas anderes erzählen als dem Host.
   */
  private darfWeiter(von: string, an: string, n: NetzNachricht): boolean {
    if (an !== 'alle' || this.ausgeschlossen.has(von)) return false;
    return n.art === 'chat' || (n.art === 'eingaben' && this.reihenErlaubt(von, n.r));
  }

  /**
   * Eigene Eingaben noch einmal an alle (Doppelte werden ignoriert). Ab dem frühesten Tick, an dem ein
   * anderer noch stehen kann: Wer zuletzt für Tick L geschickt hat, ist mindestens bei L - VERZOEGERUNG
   * (ein später gestarteter Gast braucht so die ersten Eingaben, die der Host schon gerechnet hat).
   */
  protected sendeNochmal(): void {
    let ab = this.tick;
    for (const [id, l] of this.letzte) {
      // Getrennte bekommen beim Wiederkommen den Stand, für sie nicht weit zurück schicken
      if (this.lokal.includes(id) || this.getrennt.has(this.besitzer.get(id) ?? '')) continue;
      ab = Math.min(ab, l - VERZOEGERUNG);
    }
    this.sendeReihen(
      'alle',
      Math.max(VERZOEGERUNG, ab, this.tick - VERLAUF + 1),
      this.sendeTick,
      this.lokal,
    );
    this.gesendetBis = this.sendeTick;
  }

  protected merke(tick: number, tankId: number, input: Input | null): void {
    let reihe = this.eingaben.get(tick);
    if (!reihe) this.eingaben.set(tick, (reihe = new Map()));
    reihe.set(tankId, input);
    this.letzte.set(tankId, Math.max(this.letzte.get(tankId) ?? 0, tick));
  }

  private eingabeErlaubt(von: string, tick: number, tankId: number, input: Input | null): boolean {
    const besitzer = this.besitzer.get(tankId);
    const vomHost = von === this.transport.host && this.aufgabe.has(tankId);
    // der Host kann bis zu VERZOEGERUNG Ticks voraus sein: was er annimmt, muss auch ein Gast annehmen
    const vorsprung = this.istHost ? MAX_VORSPRUNG : MAX_VORSPRUNG + VERZOEGERUNG;
    const ok =
      Number.isInteger(tick) &&
      Number.isInteger(tankId) &&
      besitzer !== undefined &&
      (besitzer === von || vomHost) &&
      tick >= VERZOEGERUNG &&
      tick <= this.basis + vorsprung &&
      (input === null || eingabeMoeglich(input, tankId));
    if (!ok) return false;
    if (this.zaehltNicht(tick, tankId)) return true;
    // doppelt: nur eine genaue Wiederholung (nach dem Wiederverbinden) ist erlaubt; bei einem Panzer,
    // der aufgegeben hat, gilt für die Ticks davor, was der Host sagt
    const da = this.eingaben.get(tick)?.get(tankId);
    return da === undefined || gleicheEingabe(da, input) || (vomHost && tick >= this.basis);
  }

  /** Uralt (Wiederholung nach dem Wiederverbinden) oder nach der Aufgabe? */
  private zaehltNicht(tick: number, tankId: number): boolean {
    const ab = this.aufgabe.get(tankId);
    return tick < this.basis - VERLAUF || (ab !== undefined && tick >= ab);
  }

  /** Eine schon geprüfte Eingabe übernehmen. */
  private empfangeEingabe(von: string, tick: number, tankId: number, input: Input | null): void {
    if (tick < this.basis || this.zaehltNicht(tick, tankId)) return;
    if (von !== this.transport.host && this.eingaben.get(tick)?.has(tankId)) return;
    this.merke(tick, tankId, input);
  }

  protected empfangeAufgabe(von: string, tankId: number, tick: number): void {
    const ok =
      von === this.transport.host &&
      this.besitzer.has(tankId) &&
      Number.isInteger(tick) &&
      tick >= VERZOEGERUNG;
    if (!ok) return this.verstoss(von, 'eingabe');
    if (this.aufgabe.has(tankId)) return;
    if (tick < this.basis) return this.abbrechen('getrennt'); // schon weitergerechnet: nicht mehr einholbar
    this.aufgabe.set(tankId, tick);
    // schon erhaltene Eingaben ab dem Tick gelten nicht mehr
    for (const [t, reihe] of this.eingaben) if (t >= tick) reihe.delete(tankId);
  }

  // ---------------------------------------------------------------- Prüfsumme

  protected meldePruefsumme(senden: boolean, ende = false): void {
    const p: Pruefsumme = { runde: this.match.round, tick: this.tick, hash: this.match.hash() };
    if (ende) p.ende = true;
    const abweichler = this.summen.meldeEigene(p);
    if (senden) this.transport.sende('alle', { art: 'pruefsumme', ...p });
    for (const peer of abweichler) this.verstoss(peer, 'pruefsumme');
  }

  protected empfangePruefsumme(von: string, n: Pruefsumme): void {
    // es zählt nur der Vergleich mit dem Host: So ist klar, wessen Stand falsch ist
    if (!this.istHost && von !== this.transport.host) return;
    if (!summeMoeglich(n)) this.verstoss(von, 'eingabe');
    else if (!this.summen.empfange(von, n)) this.verstoss(von, 'pruefsumme');
  }

  /** Nach jedem gerechneten Tick: Rundenwechsel (Prüfsumme, Haltepunkt) und Matchende. */
  protected nachSchritt(senden: boolean): void {
    const m = this.match;
    if (m.round !== this.runde) {
      this.runde = m.round;
      this.meldePruefsumme(senden);
      if (this.istHost) this.standLog.setze(m, this.tick);
    }
    if (m.phase === 'over' && !this.endeGemeldet) {
      this.endeGemeldet = true;
      this.meldePruefsumme(senden, true);
      if (this.zustand !== 'abgebrochen') this.zustand = 'beendet';
    }
  }

  // ---------------------------------------------------------------- Abbruch

  /**
   * Eine Nachricht, die ein richtiger Client nie schickt, oder eine abweichende Prüfsumme. Der Host
   * schließt den Absender aus, ein Gast bricht nur ab, wenn sie vom Host kam: Bei anderen Gästen
   * entscheidet der Host (seine Aufgabe-Nachricht folgt).
   */
  protected verstoss(von: string, grund: AbbruchGrund): void {
    if (this.istHost) this.schliesseAus(von, grund);
    else if (von === this.transport.host) this.abbrechen(grund);
  }

  /**
   * Host: Dieser Mensch spielt nicht mehr mit, sein Panzer gibt auf. selbst = er hat es gemeldet und
   * braucht keine Nachricht. Weicht der Spielstand des einzigen Gegenübers ab, bricht das Match ab,
   * denn dann ist nicht klar, wer recht hat.
   */
  protected schliesseAus(peer: string, grund: AbbruchGrund, selbst = false): void {
    if (this.zustand === 'abgebrochen' || this.ausgeschlossen.has(peer)) return;
    const ids = [...this.besitzer].filter(([, p]) => p === peer).map(([id]) => id);
    if (ids.length === 0 || peer === this.transport.host) return;
    if (grund === 'pruefsumme' && !this.nochEinGast(peer)) return this.abbrechen(grund);
    this.ausgeschlossen.add(peer);
    this.getrennt.delete(peer);
    if (!selbst) this.transport.sende(peer, { art: 'abbruch', grund });
    if (this.match.phase !== 'over') for (const id of ids) this.geheAuf(id);
  }

  /** Spielt außer dem Host und diesem Peer noch ein Mensch mit? */
  private nochEinGast(ohne: string): boolean {
    return [...this.besitzer].some(
      ([id, p]) =>
        p !== ohne &&
        p !== this.transport.host &&
        !this.ausgeschlossen.has(p) &&
        !this.getrennt.has(p) &&
        !this.aufgabe.has(id),
    );
  }

  protected abbrechen(grund: AbbruchGrund, melden = true): void {
    if (this.zustand === 'abgebrochen') return;
    this.zustand = 'abgebrochen';
    this.grund = grund;
    if (melden)
      this.transport.sende(this.istHost ? 'alle' : this.transport.host, { art: 'abbruch', grund });
  }
}

/**
 * Lockstep, Teil 2: Trennung, Aufgabe nach 30 s und Wiedereinstieg mit Spielstand und Eingabe-Log.
 */
import { loadMatch } from '../sim/save';
import type { Match } from '../sim/turn';
import { LockstepBasis } from './lockstepBasis';
import { NACHHOL_SCHRITTE, standMoeglich, type StandNachricht } from './lockstepStand';
import { GETRENNT_TAKTE, STAND_AB_TAKTE, VERZOEGERUNG } from './lockstepTypen';

export abstract class LockstepTrennung extends LockstepBasis {
  // ---------------------------------------------------------------- Trennen und Wiedereinstieg

  protected beiVerbindung(peer: string, da: boolean): void {
    const host = this.transport.host;
    const bekannt = peer === host || [...this.besitzer.values()].includes(peer);
    if (!da) {
      if (peer === host && !this.istHost && !this.opt.hostGnade)
        return this.abbrechen('host-weg', false);
      if (bekannt) this.getrennt.set(peer, 0);
      return;
    }
    const weg = this.getrennt.get(peer);
    this.getrennt.delete(peer);
    if (this.zustand === 'abgebrochen') return;
    // alles, was der zurückgekehrte Peer verpasst haben kann, noch einmal schicken
    const ab = Math.max(VERZOEGERUNG, this.basis - VERZOEGERUNG - 2);
    for (let t = ab; t < this.sendeTick; t++) {
      for (const id of this.lokal) {
        const i = this.eingaben.get(t)?.get(id);
        if (i !== undefined)
          this.transport.sende(peer, { art: 'eingabe', tick: t, tankId: id, input: i });
      }
    }
    if (!this.istHost) return;
    if (weg !== undefined && weg >= STAND_AB_TAKTE && this.sendeStand(peer)) return;
    for (const [tankId, tick] of this.aufgabe)
      this.transport.sende(peer, { art: 'aufgabe', tankId, tick });
  }

  /** Host: Ein bekannter Mensch meldet sich neu (neue Verbindung): er bekommt den Spielstand. */
  protected beiHallo(von: string): void {
    if (this.istHost && [...this.besitzer.values()].includes(von) && von !== this.transport.ich) {
      this.sendeStand(von);
    }
  }

  /** Host: Spielstand und Log an einen Wiederkehrer (höchstens einmal pro Sekunde je Peer). */
  protected sendeStand(peer: string): boolean {
    const s = this.standLog;
    const zuletzt = this.standGesendet.get(peer);
    if (!s.save || this.istAus() || (zuletzt !== undefined && this.takte - zuletzt < 60)) {
      return zuletzt !== undefined;
    }
    this.standGesendet.set(peer, this.takte);
    const vorab: StandNachricht['vorab'] = [];
    for (const [tick, reihe] of this.eingaben)
      if (tick >= this.tick)
        for (const [tankId, input] of reihe) vorab.push({ tick, tankId, input });
    const aufgaben = [...this.aufgabe].map(([tankId, tick]) => ({ tankId, tick }));
    this.transport.sende(peer, {
      art: 'stand',
      tick: s.tick,
      stand: s.save,
      log: s.log,
      vorab,
      aufgaben,
    });
    return true;
  }

  /** Gast: Spielstand vom Host laden und das Log nachrechnen. */
  protected empfangeStand(von: string, n: StandNachricht): void {
    if (this.istHost || von !== this.transport.host) return this.abbrechen('eingabe');
    if (!standMoeglich(n, new Set(this.besitzer.keys()))) return this.abbrechen('eingabe');
    let m: Match;
    try {
      m = loadMatch(n.stand);
    } catch {
      return this.abbrechen('version');
    }
    this.match = m;
    this.tick = n.tick;
    this.runde = m.round;
    this.endeGemeldet = false;
    this.nachholen = n.log.length > 0 ? n.log : null;
    this.nachholPos = 0;
    this.nachholEnde = n.tick + n.log.length;
    this.schuld = 0;
    for (const a of n.aufgaben) this.aufgabe.set(a.tankId, a.tick);
    for (const v of n.vorab) {
      const da = this.eingaben.get(v.tick)?.get(v.tankId);
      if (da === undefined) this.merke(v.tick, v.tankId, v.input);
    }
    this.beiMatchErsetzt?.(m);
    if (!this.nachholen) this.zustand = 'laeuft';
  }

  protected holeNach(): void {
    const log = this.nachholen;
    this.zustand = 'wartet';
    for (let k = 0; log && k < NACHHOL_SCHRITTE && !this.istAus(); k++) {
      this.match.step(log[this.nachholPos++] ?? []);
      this.tick++;
      this.nachSchritt(false);
      if (this.nachholPos >= log.length) {
        this.nachholen = null;
        if (!this.istAus()) this.zustand = 'laeuft';
        this.warteTakte = 0;
        return;
      }
    }
  }

  /** Zählt, wie lange Peers weg sind: der Host lässt Menschen nach 30 s aufgeben, ein Gast den Host. */
  protected pruefeGetrennte(): void {
    for (const [peer, takte] of [...this.getrennt]) {
      if (takte + 1 < GETRENNT_TAKTE) {
        this.getrennt.set(peer, takte + 1);
        continue;
      }
      this.getrennt.delete(peer);
      if (peer === this.transport.host && !this.istHost) return this.abbrechen('host-weg', false);
      if (!this.istHost) continue;
      for (const [tankId, p] of this.besitzer) if (p === peer) this.geheAuf(tankId);
    }
  }

  protected geheAuf(tankId: number): void {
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
}

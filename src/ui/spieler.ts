import { BotPlayer, type BotLevel } from '../bot/bot';
import { FP_ONE } from '../sim/fixed';
import type { Tank } from '../sim/tank';
import type { Match } from '../sim/turn';
import type { Input } from '../sim/world';
import type { Zielwerte } from '../render/aim';
import type { PanzerAnsicht } from '../render/tank';

/** Wer einen Panzer steuert: ein Mensch an Maus und Tastatur oder ein Bot. */
export type Steuerer = { art: 'mensch' } | { art: 'bot'; bot: BotPlayer };

/** Voreingestelltes Ziel (Winkel in Grad, Kraft in Prozent) je Panzer: links 52°, rechts 128°. */
export function startZiel(id: number): Zielwerte {
  return id === 0 ? { winkel: 52, kraft: 70 } : { winkel: 128, kraft: 70 };
}

/** Seite für die Farbe: Team 0 ist blau, Team 1 rot. */
export function seiteVon(t: Tank): PanzerAnsicht['seite'] {
  return t.team === 0 ? 'self' : 'enemy';
}

/**
 * Alles, was je Panzer zur Steuerung gehört: Steuerer (Mensch oder Bot), Zielwerte, Blickrichtung,
 * Waffenwahl und letztes Ziel. Gemerkte Tasten und Maus gelten für den menschlichen Steuerer.
 */
export class Spieler {
  private readonly steuerer = new Map<number, Steuerer>();
  /** Zielwerte je Panzer: jeder behält seine Einstellung bis zum nächsten eigenen Zug. */
  private readonly ziele = new Map<number, Zielwerte>();
  private readonly blicke = new Map<number, 1 | -1>();
  /** Gewählte Waffe je Panzer. */
  private readonly waffen = new Map<number, number>();
  /** Zielstellung beim letzten eigenen Schuss, für den grauen Kegel. */
  private readonly letzteZiele = new Map<number, Zielwerte>();

  readonly gedrueckt = new Set<string>();
  /** Schuss für den nächsten Tick vorgemerkt. */
  feuern = false;
  zielenAktiv = false;

  /** Standard: Panzer 0 spielt der Mensch, alle anderen je ein Bot dieser Stufe. */
  constructor(match: Match, stufe: BotLevel) {
    for (const t of match.world.tanks) {
      this.zuweisen(
        t.id,
        t.id === 0 ? { art: 'mensch' } : { art: 'bot', bot: new BotPlayer(t.id, stufe) },
      );
    }
  }

  zuweisen(id: number, s: Steuerer): void {
    this.steuerer.set(id, s);
  }
  istMensch(id: number): boolean {
    return this.steuerer.get(id)?.art === 'mensch';
  }

  /** Gedrückte Tasten und Maus vergessen (Pause, Fenster verlassen). */
  eingabeZuruecksetzen(): void {
    this.gedrueckt.clear();
    this.feuern = false;
    this.zielenAktiv = false;
  }

  zielVon(id: number): Zielwerte {
    let z = this.ziele.get(id);
    if (!z) {
      z = startZiel(id);
      this.ziele.set(id, z);
    }
    return z;
  }
  letztesZielVon(id: number): Zielwerte | undefined {
    return this.letzteZiele.get(id);
  }
  waffeVon(id: number): number {
    return this.waffen.get(id) ?? 0;
  }
  waffeWaehlen(id: number, index: number): void {
    this.waffen.set(id, index);
  }

  /** Darstellung eines Panzers aus dem Simulationszustand. */
  ansicht(t: Tank): PanzerAnsicht {
    const winkel = t.angle / 10;
    // Turm schaut zur Seite, in die das Rohr zeigt; genau senkrecht bleibt er, wie er war
    let blick = this.blicke.get(t.id) ?? (t.team === 0 ? 1 : -1);
    if (winkel > 90 && winkel < 270) blick = -1;
    else if (winkel < 90 || winkel > 270) blick = 1;
    this.blicke.set(t.id, blick);
    return {
      x: t.x / FP_ONE,
      y: t.y / FP_ONE,
      // Simulation: positiv = steigt nach rechts; Anzeige: positiv = im Uhrzeigersinn
      neigung: (-t.tilt / 10) * (Math.PI / 180),
      rohrWinkel: (winkel * Math.PI) / 180,
      seite: seiteVon(t),
      blick,
    };
  }

  /** Eingaben für den nächsten Tick: Bots bekommen jeden Tick den Zustand, der Mensch nur am Zug. */
  eingaben(match: Match): Input[] {
    const liste: Input[] = [];
    for (const [id, s] of this.steuerer) {
      if (s.art !== 'bot') continue;
      // auch wenn der Bot nicht dran ist, bekommt er den Zustand (dann setzt er sich zurück)
      const e = s.bot.input(match);
      if (!e) continue;
      // seine Zielwerte anzeigen wie die eines Spielers
      const z = this.zielVon(id);
      z.winkel = e.angle / 10;
      z.kraft = e.power;
      if (e.weaponId !== undefined) this.waffen.set(id, e.weaponId);
      if (e.confirm) this.letzteZiele.set(id, { ...z });
      liste.push(e);
    }
    if (liste.length > 0 || match.phase !== 'plan' || !this.istMensch(match.current)) return liste;
    const move = (this.gedrueckt.has('d') ? 1 : 0) - (this.gedrueckt.has('a') ? 1 : 0);
    const confirm = this.feuern;
    this.feuern = false;
    const z = this.zielVon(match.current);
    if (confirm) this.letzteZiele.set(match.current, { ...z });
    liste.push({
      tankId: match.current,
      move,
      angle: Math.round(z.winkel * 10),
      power: z.kraft,
      weaponId: this.waffeVon(match.current),
      confirm,
    });
    return liste;
  }
}

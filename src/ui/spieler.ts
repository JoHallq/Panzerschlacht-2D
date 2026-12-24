import type { LeisteOffen } from '../render/panel';
import { TEXTE } from '../i18n/de';
import { BOSS_TEXTE } from '../i18n/boss';
import { BotPlayer, type BotLevel } from '../bot/bot';
import { FP_ONE } from '../sim/fixed';
import { ITEM_ARTEN } from '../sim/items';
import type { Tank } from '../sim/tank';
import { hatWaffe, waffenListe } from '../sim/vorrat';
import { WORLD_W } from '../sim/terrain';
import type { Match } from '../sim/turn';
import type { Input } from '../sim/world';
import type { Zielwerte } from '../render/aim';
import type { PunkteZeile } from '../render/punkte';
import { SPALTEN, ZEILEN_MAX, scrollBegrenzen } from '../render/waffenRaster';
import { PANZER_FARBEN, type PanzerAnsicht } from '../render/tank';
import type { Aussehen } from '../profil/profil';

/**
 * Wer einen Panzer steuert: der Mensch an diesem Browser (Maus und Tastatur), ein Bot oder ein
 * Mensch an einem anderen Browser (fern: keine lokale Eingabe, seine Eingaben kommen übers Netz).
 */
export type Steuerer = { art: 'mensch' } | { art: 'bot'; bot: BotPlayer } | { art: 'fern' };

/** Index des Items Sprung in ITEM_ARTEN. */
const SPRUNG = ITEM_ARTEN.indexOf('sprung');

/** Offline spielt der Mensch Panzer 0 (Team 0); online ist der lokale Panzer Spieler.lokal. */
export const MENSCH = 0;

/** Wer der lokale Panzer ist (id und Team), für Farbe und Namen. */
export interface Ich {
  id: number;
  team: number;
}
const OFFLINE_ICH: Ich = { id: MENSCH, team: 0 };

/** Namen aus der Lobby (online) und welcher Panzer lokal ist. */
export interface NamenKontext {
  lokal: number;
  namen?: ReadonlyMap<number, string>;
}

/** Voreingestelltes Ziel (Winkel in Grad, Kraft in Prozent): links 52°, rechts 128°, zur Mitte hin. */
export function startZiel(t: Tank): Zielwerte {
  return t.x / FP_ONE < WORLD_W / 2 ? { winkel: 52, kraft: 70 } : { winkel: 128, kraft: 70 };
}

/** Seite für die Farbe: du blau, dein Team hellblau, Gegner rot (ich = der lokale Panzer). */
export function seiteVon(t: Tank, ich: Ich = OFFLINE_ICH): PanzerAnsicht['seite'] {
  if (t.id === ich.id) return 'self';
  return t.team === ich.team ? 'team' : 'enemy';
}

/**
 * Name über dem Panzer: DU, BOT 1, BOT 2 …; im 1 gegen 1 nur BOT. Mit Namen aus der Lobby
 * (online) zeigen alle außer dir ihren Namen.
 */
export function nameVon(
  t: Tank,
  anzahl: number,
  training = false,
  k: NamenKontext = { lokal: MENSCH },
): string {
  if (t.id === k.lokal) return TEXTE.du;
  if (t.boss) return BOSS_TEXTE.name[t.boss.art];
  const lobbyName = k.namen?.get(t.id);
  if (lobbyName) return lobbyName;
  if (training) return anzahl === 2 ? TEXTE.derDummy : TEXTE.dummy(t.id);
  return anzahl === 2 ? TEXTE.derBot : TEXTE.bot(t.id);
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

  /** Erste sichtbare Zeile des Waffen-Rasters in der Leiste (2.8). */
  waffenScroll = 0;
  /** Was über der Leiste aufgeklappt ist: Waffen-Raster, Item-Knöpfe oder nichts. */
  leisteOffen: LeisteOffen = null;
  /** Vorgemerkte Items (Index in ITEM_ARTEN, beim Sprung mit Zielpunkt); je Tick wird eins benutzt. */
  private itemBefehle: { item: number; x?: number; y?: number }[] = [];
  /** Sprung ist gewählt und wartet auf den Klick ins Ziel. */
  sprungBereit = false;

  readonly gedrueckt = new Set<string>();
  /** Schuss für den nächsten Tick vorgemerkt. */
  feuern = false;
  zielenAktiv = false;

  /** Namen aus der Lobby je Panzer (online); leer = DU / BOT n wie offline. */
  readonly namen = new Map<number, string>();
  /** Aussehen je Panzer (Garage, nur Anzeige); fehlt einer, gilt das Standardaussehen. */
  readonly aussehen = new Map<number, Aussehen>();

  /** Der lokale Panzer spielt der Mensch, alle anderen je ein Bot; stufeVon liefert seine Stufe. */
  constructor(
    private readonly match: Match,
    stufeVon: (id: number) => BotLevel,
    /** Panzer, den dieser Browser steuert (offline 0). */
    readonly lokal: number = MENSCH,
  ) {
    for (const t of match.world.tanks) {
      this.zuweisen(
        t.id,
        t.id === lokal
          ? { art: 'mensch' }
          : { art: 'bot', bot: new BotPlayer(t.id, stufeVon(t.id)) },
      );
    }
  }

  /** Der lokale Panzer (id und Team) für Farben. */
  ich(): Ich {
    return { id: this.lokal, team: this.match.world.tank(this.lokal)?.team ?? 0 };
  }
  /** Namen-Kontext für nameVon. */
  kontext(): NamenKontext {
    return { lokal: this.lokal, namen: this.namen };
  }
  seite(t: Tank): PanzerAnsicht['seite'] {
    return seiteVon(t, this.ich());
  }
  name(t: Tank, anzahl: number, training = false): string {
    return nameVon(t, anzahl, training, this.kontext());
  }
  /** Steuert ein Bot diesen Panzer? (Nur dann zeigt die Anzeige sein Ziel.) */
  istBot(id: number): boolean {
    return this.steuerer.get(id)?.art === 'bot';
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
    this.itemBefehle = [];
    this.sprungBereit = false;
  }

  /** Item benutzen; der Sprung (Index 1) wartet erst auf das Ziel (Klick in den Zielkreis). */
  itemWaehlen(item: number): void {
    if (item === SPRUNG) this.sprungBereit = !this.sprungBereit;
    else this.itemBefehle.push({ item });
  }
  /** Der Sprung geht zum Punkt (x, y) in Pixeln. */
  sprungZu(x: number, y: number): void {
    this.itemBefehle.push({ item: SPRUNG, x, y });
    this.sprungBereit = false;
  }

  zielVon(id: number): Zielwerte {
    let z = this.ziele.get(id);
    if (!z) {
      const t = this.match.world.tank(id);
      z = t ? startZiel(t) : { winkel: 52, kraft: 70 };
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
  waffeWaehlen(id: number, waffe: number): void {
    this.waffen.set(id, waffe);
  }
  /**
   * Die gewählte Waffe, die der Panzer auch noch hat: Ist sie verbraucht, kommt die nächste
   * (höhere id, sonst die erste) im Vorrat; ohne Waffen bleibt es bei der alten.
   */
  waffeSichern(t: Tank): number {
    const gewaehlt = this.waffeVon(t.id);
    if (hatWaffe(t, gewaehlt)) return gewaehlt;
    const liste = waffenListe(t);
    const neu = (liste.find((p) => p.id > gewaehlt) ?? liste[0])?.id ?? gewaehlt;
    this.waffen.set(t.id, neu);
    return neu;
  }
  /** Q/E: die vorige oder nächste Waffe im Vorrat wählen und das Raster dorthin blättern. */
  waffeVerschieben(t: Tank, richtung: number): void {
    const liste = waffenListe(t);
    if (liste.length === 0) return;
    const jetzt = liste.findIndex((p) => p.id === this.waffeSichern(t));
    const i = (jetzt + richtung + liste.length) % liste.length;
    this.waffen.set(t.id, liste[i]!.id);
    const zeile = Math.floor(i / SPALTEN);
    if (zeile < this.waffenScroll) this.waffenScroll = zeile;
    else if (zeile >= this.waffenScroll + ZEILEN_MAX) this.waffenScroll = zeile - ZEILEN_MAX + 1;
  }
  /** Mausrad: das Raster um richtung Zeilen blättern. */
  waffenBlaettern(richtung: number, anzahl: number): void {
    this.waffenScroll = scrollBegrenzen(this.waffenScroll + richtung, anzahl);
  }

  /** Darstellung eines Panzers aus dem Simulationszustand. */
  ansicht(t: Tank): PanzerAnsicht {
    const winkel = t.angle / 10;
    // Turm schaut zur Seite, in die das Rohr zeigt; genau senkrecht bleibt er, wie er war
    let blick = this.blicke.get(t.id) ?? (t.x / FP_ONE < WORLD_W / 2 ? 1 : -1);
    if (winkel > 90 && winkel < 270) blick = -1;
    else if (winkel < 90 || winkel > 270) blick = 1;
    this.blicke.set(t.id, blick);
    return {
      x: t.x / FP_ONE,
      y: t.y / FP_ONE,
      // Simulation: positiv = steigt nach rechts; Anzeige: positiv = im Uhrzeigersinn
      neigung: (-t.tilt / 10) * (Math.PI / 180),
      rohrWinkel: (winkel * Math.PI) / 180,
      seite: this.seite(t),
      blick,
      aussehen: this.aussehen.get(t.id),
      ...(t.boss ? { boss: t.boss.art } : {}),
      ...(t.frost ? { frost: true } : {}),
    };
  }

  /** Eingaben für den nächsten Tick: Bots bekommen jeden Tick den Zustand, der Mensch nur, wenn er planen darf. */
  eingaben(match: Match): Input[] {
    const liste = this.botEingaben(match);
    const ich = this.lokaleEingabe(match);
    if (ich) liste.push(ich);
    return liste;
  }

  /**
   * Eingaben der Bots; mit anzeigen übernimmt die Anzeige ihre Zielwerte sofort (offline). frist:
   * gemeinsames Zeitbudget aller Bots (online beim Host, siehe BOT_BUDGET_MS).
   */
  botEingaben(match: Match, anzeigen = true, frist?: number): Input[] {
    const liste: Input[] = [];
    for (const s of this.steuerer.values()) {
      if (s.art !== 'bot') continue;
      // auch wenn der Bot nicht dran ist, bekommt er den Zustand (dann setzt er sich zurück)
      const e = s.bot.input(match, frist);
      if (!e) continue;
      if (anzeigen) this.zielZeigen(e);
      liste.push(e);
    }
    return liste;
  }

  /** Zielwerte, Waffe und letztes Ziel eines Panzers aus einer Eingabe für die Anzeige übernehmen. */
  zielZeigen(e: Input): void {
    const z = this.zielVon(e.tankId);
    z.winkel = e.angle / 10;
    z.kraft = e.power;
    if (e.weaponId !== undefined) this.waffen.set(e.tankId, e.weaponId);
    if (e.confirm) this.letzteZiele.set(e.tankId, { ...z });
  }

  /** Eingabe des lokalen Menschen für den nächsten Tick; null, wenn er nicht planen darf. */
  lokaleEingabe(match: Match): Input | null {
    const ich = this.lokal;
    if (!this.istMensch(ich) || !match.isActive(ich)) {
      this.feuern = false;
      this.itemBefehle = [];
      this.sprungBereit = false;
      return null;
    }
    const move = (this.gedrueckt.has('d') ? 1 : 0) - (this.gedrueckt.has('a') ? 1 : 0);
    const confirm = this.feuern;
    this.feuern = false;
    const z = this.zielVon(ich);
    if (confirm) this.letzteZiele.set(ich, { ...z });
    const befehl = this.itemBefehle.shift();
    return {
      tankId: ich,
      move,
      angle: Math.round(z.winkel * 10),
      power: z.kraft,
      weaponId: this.waffeSichern(match.world.tank(ich)!),
      confirm,
      item: befehl?.item,
      itemX: befehl?.x,
      itemY: befehl?.y,
    };
  }
}

/** Rohre zeigen von Anfang an so, wie der Zielkreis voreingestellt ist. */
export function rohreAusrichten(m: Match): Match {
  for (const t of m.world.tanks) t.angle = Math.round(startZiel(t).winkel * 10);
  return m;
}

/** Punktestand für die Anzeige im Match: alle Panzer (im Training nur du), höchste Punkte zuerst. */
export function punkteZeilen(match: Match, spieler?: Spieler): PunkteZeile[] {
  const ich = spieler?.lokal ?? MENSCH;
  const tanks = match.world.tanks;
  // im Training schießt nur der Mensch, die Dummys stünden immer bei 0
  const training = match.modus === 'training';
  return tanks
    .filter((t) => !training || t.id === ich)
    .map((t) => ({
      name: spieler ? spieler.name(t, tanks.length, training) : nameVon(t, tanks.length, training),
      punkte: match.world.modus.punkte[t.id] ?? 0,
      farbe: PANZER_FARBEN[spieler ? spieler.seite(t) : seiteVon(t)],
      juggernaut: match.world.modus.juggernaut === t.id,
    }))
    .sort((a, b) => b.punkte - a.punkte);
}

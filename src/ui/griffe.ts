/**
 * Was ein Finger (oder die Maus) tun kann, als Griff für die Zeiger-Verwaltung: tippen und
 * wischen, einen Knopf halten, direkt oder relativ zielen.
 */
import { ZIEL_RADIUS, normWinkel, zielAusPunkt } from '../render/aim';
import { rohrDrehpunkt } from '../render/tank';
import type { App } from './app';
import { zielenMitMaus } from './eingabeMaus';
import { halteSchritte, winkelSchritt, zielPunkt, zielVerschieben } from './touchLogik';
import type { Griff, Punkt } from './zeiger';

export interface TippWahl {
  /** Ab diesem Weg (Welteinheiten) ist es kein Tippen mehr. */
  weg: number;
  /** Knopf unter dem Finger, für das Hervorheben, solange er drückt. */
  hover?: string | null;
  /** Beim Loslassen, wenn es ein Tippen war. */
  tipp?: () => void;
  /** Wischen: je voller Schrittweite einmal; dx/dy sind -1, 0 oder 1. */
  wisch?: { px: number; einmal?: boolean; tue: (dx: number, dy: number) => void };
  /** Langer Druck ohne Bewegung; danach löst das Loslassen nichts mehr aus. */
  lang?: { ms: number; tue: () => void };
}

/** Tippen (beim Loslassen), Wischen und langer Druck. */
export function tippGriff(app: App, start: Punkt, w: TippWahl): Griff {
  let bewegt = false;
  let erledigt = false;
  let anker = start;
  app.hover = w.hover ?? null;
  const ende = (): void => {
    app.hover = null;
  };
  return {
    bewegt(p) {
      if (!bewegt && Math.hypot(p.x - start.x, p.y - start.y) > w.weg) {
        bewegt = true;
        ende();
      }
      const s = w.wisch;
      if (!bewegt || !s || (s.einmal && erledigt)) return;
      const dx = p.x - anker.x;
      const dy = p.y - anker.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < s.px) return;
      erledigt = true;
      anker = p;
      if (Math.abs(dx) > Math.abs(dy)) s.tue(Math.sign(dx), 0);
      else s.tue(0, Math.sign(dy));
    },
    takt(dauer) {
      if (bewegt || erledigt || !w.lang || dauer < w.lang.ms) return;
      erledigt = true;
      ende();
      w.lang.tue();
    },
    los() {
      ende();
      if (!bewegt && !erledigt) w.tipp?.();
    },
    abbruch: ende,
  };
}

/** Fahren, solange der Finger liegt (wie die Tasten A und D). */
export function fahrGriff(app: App, id: string, taste: 'a' | 'd', haelt: () => boolean): Griff {
  app.spieler.gedrueckt.add(taste);
  const ende = (): void => {
    // ein zweiter Finger auf demselben Knopf fährt weiter
    if (!haelt()) app.spieler.gedrueckt.delete(taste);
  };
  return { knopf: id, los: ende, abbruch: ende };
}

/** Winkel oder Kraft fein verstellen: ein Schritt beim Tippen, beim Halten läuft es. */
export function feinGriff(app: App, id: string): Griff {
  const [art, r] = id.split(':');
  const dir = r === '+' ? 1 : -1;
  let gemacht = 0;
  const bis = (n: number): void => {
    while (gemacht < n) {
      gemacht++;
      if (!app.ichDran()) continue;
      const z = app.spieler.zielVon(app.spieler.lokal);
      if (art === 'winkel') z.winkel = normWinkel(z.winkel + dir * winkelSchritt(gemacht));
      else z.kraft = Math.max(0, Math.min(100, z.kraft + dir));
    }
  };
  bis(1);
  return { knopf: id, takt: (dauer) => bis(halteSchritte(dauer)) };
}

/** Zielen direkt: der Finger (oder die Maus) ist der Zielpunkt. */
export function zielGriff(app: App): Griff {
  const ende = (): void => {
    app.spieler.zielenAktiv = false;
  };
  app.spieler.zielenAktiv = true;
  return {
    bewegt(p) {
      // die Pause setzt zielenAktiv zurück, dann ist der Griff wirkungslos
      if (app.spieler.zielenAktiv) zielenMitMaus(app, p);
    },
    los: ende,
    abbruch: ende,
  };
}

/** Zielen relativ: die Bewegung verschiebt den bisherigen Zielpunkt um denselben Weg. */
export function relativGriff(app: App, start: Punkt, schwelle: number): Griff {
  const t = app.match.world.tank(app.spieler.lokal)!;
  const ansicht = app.spieler.ansicht(t);
  const mitte = rohrDrehpunkt(ansicht);
  const z = app.spieler.zielVon(t.id);
  let punkt = zielPunkt(mitte, z.winkel, z.kraft, ZIEL_RADIUS);
  let letzte = start;
  let zieht = false;
  const griff = zielGriff(app);
  return {
    ...griff,
    bewegt(p) {
      if (!app.spieler.zielenAktiv || !app.ichDran()) return;
      // ein bloßes Tippen mit etwas Zittern verstellt nichts
      if (!zieht && Math.hypot(p.x - start.x, p.y - start.y) < schwelle) return;
      zieht = true;
      punkt = zielVerschieben(punkt, { x: p.x - letzte.x, y: p.y - letzte.y }, mitte, ZIEL_RADIUS);
      letzte = p;
      Object.assign(z, zielAusPunkt(ansicht, punkt.x, punkt.y));
    },
  };
}

/** Im Map-Editor malen; null, wenn schon ein anderer Finger malt oder w über der Malfläche liegt. */
export function malGriff(app: App, w: Punkt): Griff | null {
  const editor = app.editor;
  if (!editor?.zeigerUnten(w)) return null;
  const ende = (): void => editor.zeigerOben();
  return { bewegt: (p) => editor.zeigerBewegt(p), los: ende, abbruch: ende };
}

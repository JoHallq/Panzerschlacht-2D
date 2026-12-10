import { TEXTE } from '../i18n/de';
import { BOT_LEVELS } from '../bot/bot';
import { SUB_ONE, wallTop } from '../sim/projectile';
import type { Tank } from '../sim/tank';
import { WORLD_H, WORLD_W } from '../sim/terrain';
import { weapon } from '../sim/weapons';
import { geschossZeichner, zeichneEffekt } from '../render/effekte';
import { EXPLOSION_TICKS, WALL_FLASH_TICKS } from '../sim/world';
import { ZAHL_DAUER } from '../app/schadenZahlen';
import { zeichneZielanzeige } from '../render/aim';
import { Hintergrund } from '../render/background';
import {
  zeichneAnzeige,
  zeichneBotStufe,
  zeichneName,
  zeichneSchadenszahl,
  zeichneZug,
} from '../render/hud';
import {
  PAUSE_KNOPF,
  ergebnisLayout,
  homeLayout,
  pauseLayout,
  zeichneErgebnis,
  zeichneHome,
  zeichnePause,
  zeichnePauseKnopf,
} from '../render/menu';
import { NEON } from '../render/neon';
import { zeichneKisten } from '../render/kisten';
import { zeichneObjekte } from '../render/objekte';
import { zeichnePunkte } from '../render/punkte';
import { zeichneSchild } from '../render/items';
import { zeichneBlase, zeichneChat } from '../render/chat';
import { LeistenAnsicht, PANEL_LAYOUT } from './leiste';
import {
  zeichneExplosion,
  zeichneGeschoss,
  zeichneLeben,
  zeichneSpur,
  zeichneWandblitz,
} from '../render/shot';
import type { Stage } from '../render/stage';
import { PANZER_FARBEN, zeichnePanzer, type PanzerAnsicht } from '../render/tank';
import { TerrainLayer } from '../render/terrainLayer';
import type { App } from './app';
import { punkteZeilen } from './spieler';

/** Lagen der Bedienelemente; die Eingabe braucht sie für die Treffer-Prüfung. */
export const LAYOUTS = {
  panel: PANEL_LAYOUT,
  home: homeLayout(
    BOT_LEVELS,
    BOT_LEVELS.map((l) => TEXTE.botStufen[l]),
  ),
  pause: pauseLayout(),
  ergebnis: ergebnisLayout(),
};

/** Zeichnet je nach Bildschirm Szene, Anzeigen, Leiste und Menüs. */
export class MatchAnsicht {
  private readonly hintergrund = new Hintergrund(WORLD_W, WORLD_H);
  private readonly gelaendeBild = new TerrainLayer(WORLD_W, WORLD_H);

  private readonly leiste = new LeistenAnsicht();

  constructor(private readonly stage: Stage) {}

  zeichne(app: App): void {
    const fokus = fokusPanzer(app);
    const fokusAnsicht = app.spieler.ansicht(fokus);
    this.stage.beginne();
    const c = this.stage.ctx;
    this.szene(c, app, fokus, fokusAnsicht);
    switch (app.bildschirm) {
      case 'home':
        zeichneHome(c, LAYOUTS.home, app.stufe, app.hover);
        break;
      case 'creator':
        app.creator?.zeichne(c, app.hover);
        break;
      case 'online':
        app.onlineMenue?.zeichne(c, app.hover);
        break;
      case 'lobby':
        app.lobby?.zeichne(c, app.hover);
        break;
      case 'match':
        this.anzeigen(c, app, fokus);
        break;
      case 'pause':
        this.anzeigen(c, app, fokus);
        zeichnePause(c, LAYOUTS.pause, app.hover);
        break;
      case 'ergebnis':
        this.ergebnis(c, app);
        break;
    }
    this.stage.beende();
  }

  private szene(
    c: CanvasRenderingContext2D,
    app: App,
    fokus: Tank,
    fokusAnsicht: PanzerAnsicht,
  ): void {
    const { match } = app;
    const welt = match.world;
    this.hintergrund.draw(c, this.stage.pxScale);
    this.gelaendeBild.draw(c, welt.terrain, this.stage.pxScale);

    // Spuren: deine letzte bleibt immer stehen, dazu die der Panzer, die gerade dran sind
    if (app.bildschirm !== 'home') {
      for (const id of new Set([app.spieler.lokal, ...match.active])) {
        for (const spur of welt.trails.get(id) ?? []) {
          const p = welt.projectiles.find((q) => q.trail === spur);
          zeichneSpur(
            c,
            spur,
            p && p.wait === 0 ? { x: p.x / SUB_ONE, y: p.y / SUB_ONE } : undefined,
          );
        }
      }
    }
    zeichneObjekte(c, welt.objekte, welt.tick);
    zeichneKisten(c, welt.objekte.kisten, welt.tick);
    const anzahl = welt.tanks.length;
    const training = match.modus === 'training';
    for (const t of welt.tanks) {
      if (t.exploded) continue;
      const a = t.id === fokus.id ? fokusAnsicht : app.spieler.ansicht(t);
      c.save();
      if (t.hp <= 0) c.globalAlpha = 0.3;
      zeichnePanzer(c, a);
      c.restore();
      if (t.hp <= 0) continue;
      if (t.schild) zeichneSchild(c, a.x, a.y - 10, welt.tick);
      const farbe = PANZER_FARBEN[a.seite];
      zeichneLeben(c, a.x, a.y - 34, t.hp / t.maxHp, farbe);
      if (app.bildschirm !== 'home') {
        const amZug = match.phase === 'plan' && match.active.includes(t.id);
        zeichneName(
          c,
          app.spieler.name(t, anzahl, training) + (welt.modus.juggernaut === t.id ? ' ★' : ''),
          a.x,
          a.y - 39,
          farbe,
          amZug,
        );
      }
    }
    this.blasen(c, app);
    for (const e of welt.effekte) zeichneEffekt(c, e, welt.tick);
    for (const p of welt.projectiles) {
      if (p.wait !== 0) continue;
      const eigen = geschossZeichner((weapon(p.weapon).bausteine ?? []).map((b) => b.art));
      if (eigen) eigen(c, p, welt.tick);
      else zeichneGeschoss(c, p.x / SUB_ONE, p.y / SUB_ONE);
    }
    for (const f of welt.wallFlashes) {
      zeichneWandblitz(
        c,
        f.side < 0 ? 3 : WORLD_W - 3,
        f.y,
        wallTop(welt.terrain, f.side),
        (welt.tick - f.tick) / WALL_FLASH_TICKS,
      );
    }
    for (const e of welt.explosions) {
      zeichneExplosion(c, e.x, e.y, e.r, (welt.tick - e.tick) / EXPLOSION_TICKS);
    }
    if (app.bildschirm !== 'home') {
      for (const z of app.zahlen.sichtbar()) {
        const t = welt.tank(z.tankId);
        if (!t || t.exploded) continue;
        const a = app.spieler.ansicht(t);
        const alter = welt.tick - z.start;
        const wert = z.text ?? z.wert;
        const farbe = z.text ? NEON.cyan : NEON.gelb;
        zeichneSchadenszahl(c, wert, a.x, a.y - z.reihe * 15, alter, alter / ZAHL_DAUER, farbe);
      }
    }
  }

  private anzeigen(c: CanvasRenderingContext2D, app: App, fokus: Tank): void {
    const { match, spieler } = app;
    if (match.phase === 'plan') {
      // Zielkreis: deiner, wenn du planst; sonst die der Bots, die gerade dran sind
      const ziele = match.isActive(spieler.lokal)
        ? [spieler.lokal]
        : match.active.filter((id) => spieler.istBot(id));
      for (const id of ziele) {
        const t = match.world.tank(id)!;
        zeichneZielanzeige(c, spieler.ansicht(t), spieler.zielVon(id), spieler.letztesZielVon(id));
      }
    }
    this.leiste.zeichne(c, app, fokus);
    zeichneAnzeige(c, match.round, match.world.wind);
    if (match.modus !== 'normal') {
      const titel = match.modus === 'training' ? TEXTE.schaden : TEXTE.punkte;
      zeichnePunkte(c, titel, punkteZeilen(match, spieler));
    }
    const zug = zugText(app);
    zeichneZug(
      c,
      WORLD_W,
      zug.text,
      zug.farbe,
      match.phase === 'plan' ? match.secondsLeft() : undefined,
    );
    if (app.art === 'schnell') {
      zeichneBotStufe(c, PAUSE_KNOPF.feld.x - 16, TEXTE.botStufe(TEXTE.botStufen[app.stufe]));
    }
    zeichnePauseKnopf(c, app.bildschirm === 'match' && app.hover === PAUSE_KNOPF.id);
    if (app.chat) zeichneChat(c, app.chat.offen, app.hover);
  }

  /** Sprechblasen des Schnell-Chats über den Panzern. */
  private blasen(c: CanvasRenderingContext2D, app: App): void {
    for (const b of app.chat?.sichtbar() ?? []) {
      const t = app.match.world.tank(b.tankId);
      if (!t || t.exploded) continue;
      const a = app.spieler.ansicht(t);
      zeichneBlase(c, b.text, a.x, a.y - 56, PANZER_FARBEN[a.seite], b.alpha);
    }
  }

  private ergebnis(c: CanvasRenderingContext2D, app: App): void {
    const { match, statistik } = app;
    const tanks = match.world.tanks;
    const sieger = match.winner;
    // dein Team (offline immer 0; online das Team des lokalen Panzers)
    const meins = app.spieler.ich().team;
    let titel: string = TEXTE.unentschieden;
    let farbe: string = NEON.gelb;
    const training = match.modus === 'training';
    if (training) {
      titel = TEXTE.trainingEnde;
      farbe = NEON.cyan;
    } else if (app.aufgegeben) {
      titel = TEXTE.aufgegeben;
      farbe = NEON.pink;
    } else if (sieger === meins) {
      titel = TEXTE.sieg;
      farbe = NEON.cyan;
    } else if (sieger >= 0) {
      titel = TEXTE.niederlage;
      farbe = NEON.pink;
    }
    let wer: string = TEXTE.unentschieden;
    // Aufgegeben: Im 1 gegen 1 gewinnt der Bot, sonst bleibt es bei Runden und Stufe
    if (training) wer = '';
    else if (app.aufgegeben) wer = tanks.length === 2 ? TEXTE.gewinnt(TEXTE.derBot) : '';
    else if (sieger === meins && match.ffa) wer = TEXTE.duGewinnst;
    else if (sieger >= 0 && match.ffa) {
      wer = TEXTE.gewinnt(
        app.spieler.name(
          tanks.find((t) => t.team === sieger)!,
          tanks.length,
        ),
      );
    } else if (sieger >= 0) wer = TEXTE.gewinnt(teamName(app, sieger));
    const stufe = app.art === 'schnell' ? TEXTE.botStufen[app.stufe] : undefined;

    // Spalten nach Platzierung der Teams, im Team nach id; wer aufgibt, landet hinten
    let platzierung = statistik.platzierung();
    if (app.aufgegeben) platzierung = [...platzierung.filter((t) => t !== meins), meins];
    const platz = (t: Tank): number => platzierung.indexOf(t.team) + 1;
    const reihe = [...tanks].sort((a, b) => platz(a) - platz(b) || a.id - b.id);
    const werte = (f: (t: Tank) => number | string): (number | string)[] => reihe.map(f);
    zeichneErgebnis(
      c,
      LAYOUTS.ergebnis,
      {
        titel,
        farbe,
        zeile: [wer, TEXTE.ergebnisZeile(match.round, stufe)].filter((x) => x).join(' · '),
        spalten: reihe.map((t) => ({
          name: app.spieler.name(t, tanks.length, training),
          farbe: PANZER_FARBEN[app.spieler.seite(t)],
        })),
        tabelle: [
          { name: TEXTE.platz, werte: werte((t) => `${platz(t)}.`) },
          ...(match.modus === 'normal'
            ? []
            : [
                {
                  name: TEXTE.zeilen.punkte,
                  werte: werte((t) => match.world.modus.punkte[t.id] ?? 0),
                },
              ]),
          { name: TEXTE.zeilen.schuesse, werte: werte((t) => statistik.von(t.id).schuesse) },
          { name: TEXTE.zeilen.treffer, werte: werte((t) => statistik.von(t.id).treffer) },
          { name: TEXTE.zeilen.ausgeteilt, werte: werte((t) => statistik.von(t.id).ausgeteilt) },
          { name: TEXTE.zeilen.eingesteckt, werte: werte((t) => statistik.von(t.id).eingesteckt) },
        ],
      },
      app.hover,
    );
  }
}

/** Der Panzer, dessen Werte Leiste und Treibstoff zeigen: deiner, wenn du dran bist, sonst der am Zug. */
export function fokusPanzer(app: App): Tank {
  const m = app.match;
  const ich = m.world.tank(app.spieler.lokal);
  if (ich && ich.hp > 0 && m.active.includes(ich.id)) return ich;
  return m.currentTank();
}

/** Name eines Teams: offline „DEIN TEAM“ für Team 0, online nach dem Buchstaben. */
function teamName(app: App, team: number): string {
  if (app.art === 'online') return TEXTE.teamsOnline[team] ?? '';
  return TEXTE.teams[team] ?? '';
}

/** Wer ist dran? Text und Farbe für die Anzeige oben in der Mitte. */
function zugText(app: App): { text: string; farbe: string } {
  const m = app.match;
  const dran = m.currentTank();
  const lokal = app.spieler.lokal;
  const farbe = PANZER_FARBEN[app.spieler.seite(dran)];
  if (m.isActive(lokal)) return { text: TEXTE.duBistDran, farbe: PANZER_FARBEN.self };
  if (m.phase === 'plan' && m.isLocked(lokal)) {
    return { text: TEXTE.warteAufAndere, farbe: PANZER_FARBEN.self };
  }
  if (m.turnMode === 'gleichzeitig') {
    if (m.ffa) return { text: TEXTE.alleZielen, farbe: NEON.cyan };
    return { text: TEXTE.istDran(teamName(app, dran.team)), farbe };
  }
  if (dran.id === lokal) return { text: TEXTE.duBistDran, farbe };
  return { text: TEXTE.istDran(app.spieler.name(dran, m.world.tanks.length)), farbe };
}

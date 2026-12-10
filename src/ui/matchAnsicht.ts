import { TEXTE } from '../i18n/de';
import { BOT_LEVELS } from '../bot/bot';
import { SUB_ONE, wallTop } from '../sim/projectile';
import { FUEL_MAX, type Tank } from '../sim/tank';
import { WORLD_H, WORLD_W } from '../sim/terrain';
import { weapon } from '../sim/weapons';
import { geschossZeichner, zeichneEffekt } from '../render/effekte';
import { EXPLOSION_TICKS, WALL_FLASH_TICKS } from '../sim/world';
import { zeichneZielanzeige } from '../render/aim';
import { Hintergrund } from '../render/background';
import {
  zeichneAnzeige,
  zeichneBotStufe,
  zeichneName,
  zeichneTreibstoff,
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
import { zeichnePunkte } from '../render/punkte';
import { panelLayout, zeichnePanel } from '../render/panel';
import { rasterLayout, type RasterLayout } from '../render/waffenRaster';
import { flugvorschau, ITEM_ARTEN } from '../sim/items';
import { waffenListe } from '../sim/vorrat';
import { zeichneHinweis, zeichneRadar, zeichneSchild } from '../render/items';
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
import { MENSCH, nameVon, punkteZeilen, seiteVon } from './spieler';

/** Lagen der Bedienelemente; die Eingabe braucht sie für die Treffer-Prüfung. */
export const LAYOUTS = {
  panel: panelLayout(WORLD_W, TEXTE.items.length),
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

  private radarSchluessel = '';
  private radarBahnen: number[][] = [];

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
      for (const id of new Set([MENSCH, ...match.active])) {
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
    const anzahl = welt.tanks.length;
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
          nameVon(t, anzahl) + (welt.modus.juggernaut === t.id ? ' ★' : ''),
          a.x,
          a.y - 39,
          farbe,
          amZug,
        );
      }
    }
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
  }

  private anzeigen(c: CanvasRenderingContext2D, app: App, fokus: Tank): void {
    const { match, spieler } = app;
    if (match.phase === 'plan') {
      // Zielkreis: deiner, wenn du planst; sonst die der Bots, die gerade dran sind
      const ziele = match.isActive(MENSCH)
        ? [MENSCH]
        : match.active.filter((id) => !spieler.istMensch(id));
      for (const id of ziele) {
        const t = match.world.tank(id)!;
        zeichneZielanzeige(c, spieler.ansicht(t), spieler.zielVon(id), spieler.letztesZielVon(id));
      }
    }
    this.radar(c, app, fokus);
    if (spieler.sprungBereit) zeichneHinweis(c, TEXTE.sprungHinweis, WORLD_W / 2, 140);
    const raster = rasterVon(app, fokus);
    const liste = waffenListe(fokus);
    zeichnePanel(c, LAYOUTS.panel, {
      leben: fokus.hp,
      maxLeben: fokus.maxHp,
      ruestung: fokus.armor,
      maxRuestung: fokus.maxArmor,
      farbe: PANZER_FARBEN[seiteVon(fokus)],
      itemNamen: TEXTE.items,
      itemAnzahl: fokus.items,
      itemTasten: TEXTE.itemTasten,
      itemAn: ITEM_ARTEN.map((art) =>
        art === 'schild'
          ? fokus.schild
          : art === 'radar'
            ? fokus.radar
            : art === 'sprung'
              ? spieler.sprungBereit
              : false,
      ),
      raster,
      waffen: {
        namen: liste.map((p) => weapon(p.id).name),
        anzahl: liste.map((p) => p.anzahl),
        gewaehlt: liste.findIndex((p) => p.id === spieler.waffeSichern(fokus)),
        aktiv: app.ichDran(),
        leer: TEXTE.keineWaffen,
      },
      aktiv: app.ichDran(),
      texte: {
        leben: TEXTE.leben,
        ruestung: TEXTE.ruestung,
        feuer: TEXTE.feuer,
        feuerTaste: TEXTE.feuerTaste,
      },
    });
    zeichneAnzeige(c, match.round, match.world.wind);
    if (match.modus !== 'normal') zeichnePunkte(c, TEXTE.punkte, punkteZeilen(match));
    zeichneTreibstoff(c, fokus.fuel / FUEL_MAX);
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
  }

  /** Item Radar: Flugbahn des nächsten Schusses vorab zeichnen (nur im Planen, nur für dich). */
  private radar(c: CanvasRenderingContext2D, app: App, fokus: Tank): void {
    const { match, spieler } = app;
    if (!fokus.radar || match.phase !== 'plan' || fokus.id !== MENSCH) return;
    const z = spieler.zielVon(fokus.id);
    const probe: Tank = {
      ...fokus,
      angle: Math.round(z.winkel * 10),
      power: z.kraft,
      weapon: spieler.waffeSichern(fokus),
    };
    const w = match.world;
    const schluessel = [probe.angle, probe.power, probe.weapon, fokus.x, fokus.y, w.wind]
      .concat(w.terrain.version)
      .join('|');
    if (schluessel !== this.radarSchluessel) {
      this.radarSchluessel = schluessel;
      this.radarBahnen = flugvorschau(w.terrain, w.tanks, w.wind, probe);
    }
    zeichneRadar(c, this.radarBahnen);
  }

  private ergebnis(c: CanvasRenderingContext2D, app: App): void {
    const { match, statistik } = app;
    const tanks = match.world.tanks;
    const sieger = match.winner;
    let titel: string = TEXTE.unentschieden;
    let farbe: string = NEON.gelb;
    if (app.aufgegeben) {
      titel = TEXTE.aufgegeben;
      farbe = NEON.pink;
    } else if (sieger === 0) {
      titel = TEXTE.sieg;
      farbe = NEON.cyan;
    } else if (sieger > 0) {
      titel = TEXTE.niederlage;
      farbe = NEON.pink;
    }
    let wer: string = TEXTE.unentschieden;
    // Aufgegeben: Im 1 gegen 1 gewinnt der Bot, sonst bleibt es bei Runden und Stufe
    if (app.aufgegeben) wer = tanks.length === 2 ? TEXTE.gewinnt(TEXTE.derBot) : '';
    else if (sieger === 0 && match.ffa) wer = TEXTE.duGewinnst;
    else if (sieger >= 0 && match.ffa) {
      wer = TEXTE.gewinnt(
        nameVon(
          tanks.find((t) => t.team === sieger)!,
          tanks.length,
        ),
      );
    } else if (sieger >= 0) wer = TEXTE.gewinnt(TEXTE.teams[sieger] ?? '');
    const stufe = app.art === 'schnell' ? TEXTE.botStufen[app.stufe] : undefined;

    // Spalten nach Platzierung der Teams, im Team nach id; wer aufgibt, landet hinten
    let platzierung = statistik.platzierung();
    if (app.aufgegeben) platzierung = [...platzierung.filter((t) => t !== 0), 0];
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
          name: nameVon(t, tanks.length),
          farbe: PANZER_FARBEN[seiteVon(t)],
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
  const ich = m.world.tank(MENSCH);
  if (ich && ich.hp > 0 && m.active.includes(MENSCH)) return ich;
  return m.currentTank();
}

/** Raster der Waffen des Panzers t in der Leiste (mit dem Blätterstand des Spielers). */
export function rasterVon(app: App, t: Tank): RasterLayout {
  return rasterLayout(LAYOUTS.panel.waffenBereich, waffenListe(t).length, app.spieler.waffenScroll);
}

/** Wer ist dran? Text und Farbe für die Anzeige oben in der Mitte. */
function zugText(app: App): { text: string; farbe: string } {
  const m = app.match;
  const dran = m.currentTank();
  const farbe = PANZER_FARBEN[seiteVon(dran)];
  if (m.isActive(MENSCH)) return { text: TEXTE.duBistDran, farbe: PANZER_FARBEN.self };
  if (m.phase === 'plan' && m.isLocked(MENSCH)) {
    return { text: TEXTE.warteAufAndere, farbe: PANZER_FARBEN.self };
  }
  if (m.turnMode === 'gleichzeitig') {
    if (m.ffa) return { text: TEXTE.alleZielen, farbe: NEON.cyan };
    return { text: TEXTE.istDran(TEXTE.teams[dran.team] ?? ''), farbe };
  }
  if (dran.id === MENSCH) return { text: TEXTE.duBistDran, farbe };
  return { text: TEXTE.istDran(nameVon(dran, m.world.tanks.length)), farbe };
}

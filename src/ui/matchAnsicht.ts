import { TEXTE } from '../i18n/de';
import { BOT_LEVELS } from '../bot/bot';
import { SUB_ONE, wallTop } from '../sim/projectile';
import { FUEL_MAX, type Tank } from '../sim/tank';
import { WORLD_H, WORLD_W } from '../sim/terrain';
import { WEAPONS } from '../sim/weapons';
import { EXPLOSION_TICKS, WALL_FLASH_TICKS } from '../sim/world';
import { zeichneZielanzeige } from '../render/aim';
import { Hintergrund } from '../render/background';
import { zeichneAnzeige, zeichneBotStufe, zeichneTreibstoff, zeichneZug } from '../render/hud';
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
import { panelLayout, zeichnePanel } from '../render/panel';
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
import { seiteVon } from './spieler';

const WAFFEN_NAMEN = WEAPONS.map((w) => w.name);

/** Lagen der Bedienelemente; die Eingabe braucht sie für die Treffer-Prüfung. */
export const LAYOUTS = {
  panel: panelLayout(WORLD_W, TEXTE.items.length, WEAPONS.length),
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

  constructor(private readonly stage: Stage) {}

  zeichne(app: App): void {
    const dran = app.match.currentTank();
    const dranAnsicht = app.spieler.ansicht(dran);
    this.stage.beginne();
    const c = this.stage.ctx;
    this.szene(c, app, dran, dranAnsicht);
    switch (app.bildschirm) {
      case 'home':
        zeichneHome(c, LAYOUTS.home, app.stufe, app.hover);
        break;
      case 'match':
        this.anzeigen(c, app, dran, dranAnsicht);
        break;
      case 'pause':
        this.anzeigen(c, app, dran, dranAnsicht);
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
    dran: Tank,
    dranAnsicht: PanzerAnsicht,
  ): void {
    const welt = app.match.world;
    this.hintergrund.draw(c, this.stage.pxScale);
    this.gelaendeBild.draw(c, welt.terrain, this.stage.pxScale);

    // Spur des letzten eigenen Schusses vom Panzer am Zug (bleibt, bis er erneut schießt)
    if (app.bildschirm !== 'home') {
      for (const spur of welt.trails.get(dran.id) ?? []) {
        const p = welt.projectiles.find((q) => q.trail === spur);
        zeichneSpur(
          c,
          spur,
          p && p.wait === 0 ? { x: p.x / SUB_ONE, y: p.y / SUB_ONE } : undefined,
        );
      }
    }
    for (const t of welt.tanks) {
      if (t.exploded) continue;
      const a = t.id === dran.id ? dranAnsicht : app.spieler.ansicht(t);
      c.save();
      if (t.hp <= 0) c.globalAlpha = 0.3;
      zeichnePanzer(c, a);
      c.restore();
      if (t.hp > 0) zeichneLeben(c, a.x, a.y - 34, t.hp / t.maxHp, PANZER_FARBEN[a.seite]);
    }
    for (const p of welt.projectiles) {
      if (p.wait === 0) zeichneGeschoss(c, p.x / SUB_ONE, p.y / SUB_ONE);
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

  private anzeigen(
    c: CanvasRenderingContext2D,
    app: App,
    dran: Tank,
    dranAnsicht: PanzerAnsicht,
  ): void {
    const { match, spieler } = app;
    if (match.phase === 'plan') {
      zeichneZielanzeige(c, dranAnsicht, spieler.zielVon(dran.id), spieler.letztesZielVon(dran.id));
    }
    zeichnePanel(c, LAYOUTS.panel, {
      leben: dran.hp,
      maxLeben: dran.maxHp,
      ruestung: dran.armor,
      maxRuestung: dran.maxArmor,
      farbe: PANZER_FARBEN[seiteVon(dran)],
      // Items kommen in Etappe 2, bis dahin hat niemand welche
      itemNamen: TEXTE.items,
      itemAnzahl: TEXTE.items.map(() => 0),
      waffenNamen: WAFFEN_NAMEN,
      waffe: spieler.waffeVon(dran.id),
      aktiv: app.ichDran(),
      texte: {
        leben: TEXTE.leben,
        ruestung: TEXTE.ruestung,
        feuer: TEXTE.feuer,
        feuerTaste: TEXTE.feuerTaste,
      },
    });
    zeichneAnzeige(c, match.round, match.world.wind);
    zeichneTreibstoff(c, dran.fuel / FUEL_MAX);
    zeichneZug(
      c,
      WORLD_W,
      TEXTE.istDran(TEXTE.teams[dran.team] ?? ''),
      PANZER_FARBEN[seiteVon(dran)],
      match.phase === 'plan' ? match.secondsLeft() : undefined,
    );
    zeichneBotStufe(c, PAUSE_KNOPF.feld.x - 16, TEXTE.botStufe(TEXTE.botStufen[app.stufe]));
    zeichnePauseKnopf(c, app.bildschirm === 'match' && app.hover === PAUSE_KNOPF.id);
  }

  private ergebnis(c: CanvasRenderingContext2D, app: App): void {
    const { match, statistik } = app;
    // Mensch ist Panzer 0 (Team 0), der Bot Panzer 1 (Team 1)
    const sieger = app.aufgegeben ? 1 : match.winner;
    const ich = statistik.von(0);
    const er = statistik.von(1);
    let titel: string = TEXTE.unentschieden;
    let farbe: string = NEON.gelb;
    if (app.aufgegeben) {
      titel = TEXTE.aufgegeben;
      farbe = NEON.pink;
    } else if (sieger === 0) {
      titel = TEXTE.sieg;
      farbe = NEON.cyan;
    } else if (sieger === 1) {
      titel = TEXTE.niederlage;
      farbe = NEON.pink;
    }
    const wer = sieger < 0 ? TEXTE.unentschieden : TEXTE.gewinnt(TEXTE.teams[sieger] ?? '');
    zeichneErgebnis(
      c,
      LAYOUTS.ergebnis,
      {
        titel,
        farbe,
        zeile: `${wer} · ${TEXTE.ergebnisZeile(match.round, TEXTE.botStufen[app.stufe])}`,
        tabelle: [
          [TEXTE.zeilen.schuesse, ich.schuesse, er.schuesse],
          [TEXTE.zeilen.treffer, ich.treffer, er.treffer],
          [TEXTE.zeilen.ausgeteilt, ich.ausgeteilt, er.ausgeteilt],
          [TEXTE.zeilen.eingesteckt, ich.eingesteckt, er.eingesteckt],
        ],
        farbeDu: PANZER_FARBEN.team,
        farbeBot: PANZER_FARBEN.enemy,
      },
      app.hover,
    );
  }
}

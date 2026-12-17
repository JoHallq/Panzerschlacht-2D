import { TEXTE } from '../i18n/de';
import { SUB_ONE, wallTop } from '../sim/projectile';
import type { Tank } from '../sim/tank';
import { WORLD_H, WORLD_W } from '../sim/terrain';
import { weapon } from '../sim/weapons';
import { geschossZeichner, zeichneEffekt } from '../render/effekte';
import { EXPLOSION_TICKS, WALL_FLASH_TICKS } from '../sim/world';
import { ZAHL_DAUER } from '../app/schadenZahlen';
import { zeichneTrickshots } from '../render/trickshot';
import { zeichneZielanzeige } from '../render/aim';
import { Hintergrund } from '../render/background';
import {
  zeichneAnzeige,
  zeichneBotStufe,
  zeichneName,
  zeichneSchadenszahl,
  zeichneZug,
} from '../render/hud';
import { zeichneHome } from '../render/home';
import { PAUSE_KNOPF, zeichnePause, zeichnePauseKnopf } from '../render/menu';
import { NEON } from '../render/neon';
import { zeichneKisten } from '../render/kisten';
import { Kettenspur } from '../render/kettenspur';
import type { Match } from '../sim/turn';
import { zeichneObjekte } from '../render/objekte';
import { zeichnePunkte } from '../render/punkte';
import { zeichneSchild } from '../render/items';
import { zeichneBlase, zeichneChat } from '../render/chat';
import { zeichneTutorialHinweis } from '../render/tutorial';
import { zeichneAbbruch, zeichneMatchHinweis } from '../render/hinweis';
import { LeistenAnsicht } from './leiste';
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
import { zeichneErgebnisBild, teamName } from './ergebnisAnsicht';
import { LAYOUTS } from './layouts';
import { profilKopf } from './profilScreen';
import { punkteZeilen } from './spieler';

export { LAYOUTS };

/** Zeichnet je nach Bildschirm Szene, Anzeigen, Leiste und Menüs. */
export class MatchAnsicht {
  private readonly hintergrund = new Hintergrund(WORLD_W, WORLD_H);
  private readonly gelaendeBild = new TerrainLayer(WORLD_W, WORLD_H);

  private readonly leiste = new LeistenAnsicht();
  /** Kettenspuren am Boden (Garage); nur Anzeige, aus den gezeichneten Positionen. */
  private readonly ketten = new Kettenspur();
  private kettenMatch: Match | null = null;

  constructor(private readonly stage: Stage) {}

  zeichne(app: App): void {
    const fokus = fokusPanzer(app);
    const fokusAnsicht = app.spieler.ansicht(fokus);
    this.stage.beginne();
    const c = this.stage.ctx;
    this.szene(c, app, fokus, fokusAnsicht);
    switch (app.bildschirm) {
      case 'home':
        zeichneHome(c, LAYOUTS.home, app.stufe, app.hover, profilKopf());
        break;
      case 'profil':
        app.profilScreen?.zeichne(c, app.hover);
        break;
      case 'creator':
        app.creator?.zeichne(c, app.hover);
        break;
      case 'garage':
        app.garage?.zeichne(c, app.hover, performance.now());
        break;
      case 'techtree':
        app.techTree?.zeichne(c, app.hover);
        break;
      case 'forschung':
        app.forschung?.zeichne(c, app.hover);
        break;
      case 'karriere':
        app.karriere?.zeichne(c, app.hover);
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
        zeichnePause(c, LAYOUTS.pause, app.hover, app.art === 'online');
        break;
      case 'abbruch':
        this.anzeigen(c, app, fokus);
        zeichneAbbruch(c, LAYOUTS.abbruch, app.online?.abbruchText() ?? '', app.hover);
        break;
      case 'ergebnis':
        zeichneErgebnisBild(c, app);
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

    // Spur: nur deine eigene (die letzte bleibt stehen, bis du wieder schießt)
    if (app.bildschirm !== 'home') {
      for (const spur of welt.trails.get(app.spieler.lokal) ?? []) {
        const p = welt.projectiles.find((q) => q.trail === spur);
        zeichneSpur(
          c,
          spur,
          p && p.wait === 0 ? { x: p.x / SUB_ONE, y: p.y / SUB_ONE } : undefined,
        );
      }
    }
    const jetzt = performance.now();
    if (this.kettenMatch !== match) {
      this.ketten.leeren();
      this.kettenMatch = match;
    }
    this.ketten.zeichne(c, jetzt);
    zeichneObjekte(c, welt.objekte, welt.tick);
    zeichneKisten(c, welt.objekte.kisten, welt.tick);
    const anzahl = welt.tanks.length;
    const training = match.modus === 'training';
    for (const t of welt.tanks) {
      if (t.exploded) continue;
      const a = t.id === fokus.id ? fokusAnsicht : app.spieler.ansicht(t);
      if (t.hp > 0) this.ketten.aufnehmen(t.id, a, jetzt);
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
        const farbe = z.krit ? NEON.pink : z.text ? NEON.cyan : NEON.gelb;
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
    zeichneTrickshots(c, app.zahlen.trickshots.sichtbar(match.world.tick), match.world.tick);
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
    const hinweis = app.online?.hinweis();
    if (hinweis) zeichneMatchHinweis(c, hinweis.zeile, hinweis.zusatz);
    const schritt = app.tutorial?.schritt();
    if (schritt && app.bildschirm === 'match') zeichneTutorialHinweis(c, schritt);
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
}

/** Der Panzer, dessen Werte Leiste und Treibstoff zeigen: deiner, wenn du dran bist, sonst der am Zug. */
export function fokusPanzer(app: App): Tank {
  const m = app.match;
  const ich = m.world.tank(app.spieler.lokal);
  if (ich && ich.hp > 0 && m.active.includes(ich.id)) return ich;
  return m.currentTank();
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

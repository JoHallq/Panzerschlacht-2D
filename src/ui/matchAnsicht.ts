import { UI } from '../render/stil';
import { TEXTE } from '../i18n/de';
import { SUB_ONE, wallTop } from '../sim/projectile';
import { WORLD_H, WORLD_W } from '../sim/terrain';
import { zeichneEffekt } from '../render/effekte';
import { biomVon } from '../render/biom';
import { LavaAnsicht } from '../render/lava';
import { Licht } from '../render/licht';
import { Nacht } from '../render/nacht';
import { zeichneGeschoss } from '../render/geschoss';
import { WALL_FLASH_TICKS } from '../sim/world';
import { ZAHL_DAUER } from '../app/schadenZahlen';
import { zeichneZielanzeige } from '../render/aim';
import { Hintergrund } from '../render/background';
import {
  zeichneName,
  zeichneSchadenszahl,
  zeichneSekunden,
  zeichneWind,
  zeichneZugPfeil,
} from '../render/hud';
import { zeichneHome } from '../render/home';
import { zeichneEinstellungen } from '../render/einstellungenBild';
import { zeichneReiter } from '../render/reiter';
import { zeichneSingleplayer } from '../render/singleplayer';
import { aktuellesProfil } from '../profil/aktuell';
import { offeneSeite, reiterFrei } from './menueWege';
import { PAUSE_KNOPF, zeichnePause, zeichnePauseKnopf } from '../render/menu';

import { zeichneKisten } from '../render/kisten';
import { Kettenspur } from '../render/kettenspur';
import type { Match } from '../sim/turn';
import { Partikeleffekte } from '../render/partikel/effekte';
import { zeichneObjekte } from '../render/objekte';
import { zeichnePunkte } from '../render/punkte';
import { zeichneSchild } from '../render/items';
import { zeichneBossSchild, zeichneBossSprung } from '../render/boss';
import { zeichneBossAnzeigen } from './bossAnsicht';
import { zeichneBlase, zeichneChat } from '../render/chat';
import { LEISTE_OBEN } from '../render/panelLayout';
import { zeichneTutorialHinweis } from '../render/tutorial';
import { zeichneAbbruch, zeichneMatchHinweis } from '../render/hinweis';
import { LeistenAnsicht } from './leiste';
import { zeichneExplosionen } from '../render/knall';
import { zeichneLeben, zeichneSpur, zeichneWandblitz } from '../render/shot';
import type { Stage } from '../render/stage';
import { PANZER_FARBEN, zeichnePanzer } from '../render/tank';
import { TerrainLayer } from '../render/terrainLayer';
import type { App, Bildschirm } from './app';
import type { ChatZustand } from './chatZustand';
import { zeichneFingerKnoepfe, zeichneVollbild } from './touchAnsicht';
import type { Zeiger } from './zeiger';
import { zeichneErgebnisBild } from './ergebnisAnsicht';
import { LAYOUTS } from './layouts';
import { profilKopf } from './profilScreen';
import { punkteZeilen } from './spieler';

export { LAYOUTS };

/** Hier gehört die Szene zum laufenden Match; in den Menüs ist sie nur Kulisse. */
const IM_SPIEL: readonly Bildschirm[] = ['match', 'pause', 'ergebnis', 'abbruch'];

/** Zeichnet je nach Bildschirm Szene, Anzeigen, Leiste und Menüs. */
export class MatchAnsicht {
  private readonly hintergrund = new Hintergrund(WORLD_W, WORLD_H);
  private readonly gelaendeBild = new TerrainLayer(WORLD_W, WORLD_H);

  private readonly leiste = new LeistenAnsicht();
  /** Kettenspuren am Boden (Garage); nur Anzeige, aus den gezeichneten Positionen. */
  private readonly ketten = new Kettenspur();
  private kettenMatch: Match | null = null;
  /** Partikel, Wackeln und Bewegung am Himmel; nur Anzeige. */
  private readonly partikel = new Partikeleffekte();
  private readonly lava = new LavaAnsicht();
  private readonly nacht = new Nacht();
  /** Nebel in der Luft und Licht der Schüsse auf Nebel und Boden. */
  private readonly licht = new Licht(WORLD_W, WORLD_H);

  constructor(private readonly stage: Stage) {}

  zeichne(app: App, zeiger?: Zeiger): void {
    this.stage.beginne();
    const c = this.stage.ctx;
    this.szene(c, app);
    switch (app.bildschirm) {
      case 'home':
        zeichneHome(c, LAYOUTS.home, app.startWahl, profilKopf());
        zeichneVollbild(c, app);
        break;
      case 'singleplayer':
        zeichneSingleplayer(c, LAYOUTS.singleplayer, app.stufe, app.hover);
        break;
      case 'einstellungen':
        zeichneEinstellungen(c, app.hover);
        zeichneVollbild(c, app);
        break;
      case 'profil':
        app.profilScreen?.zeichne(c, app.hover);
        break;
      case 'creator':
        app.creator?.zeichne(c, app.hover);
        break;
      case 'editor':
        app.editor?.zeichne(c, app.hover);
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
        this.anzeigen(c, app);
        zeichneFingerKnoepfe(c, app, zeiger);
        break;
      case 'pause':
        this.anzeigen(c, app);
        zeichnePause(c, LAYOUTS.pause, app.hover, app.art === 'online', app.match.round);
        zeichneVollbild(c, app);
        break;
      case 'abbruch':
        this.anzeigen(c, app);
        zeichneAbbruch(c, LAYOUTS.abbruch, app.online?.abbruchText() ?? '', app.hover);
        break;
      case 'ergebnis':
        zeichneErgebnisBild(c, app);
        break;
    }
    const seite = offeneSeite(app);
    if (seite) {
      c.save();
      if (!reiterFrei(app)) c.globalAlpha = 0.35;
      zeichneReiter(c, seite, app.hover, aktuellesProfil().muenzen);
      c.restore();
    }
    this.stage.beende();
  }

  private szene(c: CanvasRenderingContext2D, app: App): void {
    const { match } = app;
    const welt = match.world;
    this.partikel.aktualisiere(app, performance.now());
    // Wackeln trifft nur die Spielszene, nicht Anzeigen und Menüs
    c.save();
    this.partikel.wackle(c);
    this.hintergrund.draw(c, this.stage.pxScale, welt.umgebung);
    this.partikel.himmel(c);
    const biom = biomVon(welt.umgebung, app.art === 'karriere' ? app.mission : null);
    const lavaHoehe = this.lava.stand(welt, performance.now());
    this.licht.zeichneNebel(c, welt, biom, this.partikel.himmelZeit, lavaHoehe);
    this.gelaendeBild.draw(c, welt.terrain, this.stage.pxScale, biom);
    this.licht.zeichneBoden(c, this.gelaendeBild.cache);

    // Spur: nur deine eigene (die letzte bleibt stehen, bis du wieder schießt)
    if (IM_SPIEL.includes(app.bildschirm)) {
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
      const a = app.spieler.ansicht(t);
      if (t.hp > 0) this.ketten.aufnehmen(t.id, a, jetzt);
      c.save();
      if (t.hp <= 0) c.globalAlpha = 0.3;
      zeichnePanzer(c, a);
      c.restore();
      // Nacht: Name und Leben der Gegner bleiben verborgen
      if (t.hp <= 0 || (welt.umgebung === 'nacht' && a.seite === 'enemy')) continue;
      if (t.schild) zeichneSchild(c, a.x, a.y - 10, welt.tick);
      if (t.boss) {
        zeichneBossSchild(
          c,
          t.boss,
          a.x,
          a.y - 12,
          welt.tick,
          app.zahlen.boss.blitz(t.id, welt.tick),
        );
      }
      const farbe = PANZER_FARBEN[a.seite];
      // Boss: Name und Leben etwas höher, über der Schild-Hülle
      const hoch = t.boss ? 8 : 0;
      zeichneLeben(c, a.x, a.y - 34 - hoch, t.hp / t.maxHp, farbe);
      if (IM_SPIEL.includes(app.bildschirm)) {
        const amZug = match.phase === 'plan' && match.active.includes(t.id);
        zeichneName(
          c,
          app.spieler.name(t, anzahl, training) + (welt.modus.juggernaut === t.id ? ' ★' : ''),
          a.x,
          a.y - 39 - hoch,
          farbe,
          amZug,
        );
        if (amZug) zeichneZugPfeil(c, a.x, a.y - 54 - hoch, farbe, welt.tick);
      }
    }
    this.blasen(c, app);
    if (welt.umgebung === 'nacht') this.dunkel(c, app, jetzt);
    this.lava.zeichne(c, welt, jetzt);
    for (const s of app.zahlen.boss.spruenge(welt.tick)) zeichneBossSprung(c, s, welt.tick);
    for (const e of welt.effekte) zeichneEffekt(c, e, welt.tick);
    this.partikel.zeichne(c, true);
    for (const p of welt.projectiles) {
      if (p.wait === 0) zeichneGeschoss(c, p, welt.tick);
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
    zeichneExplosionen(c, welt.explosions, welt.tick);
    this.partikel.zeichne(c, false);
    if (IM_SPIEL.includes(app.bildschirm)) {
      for (const z of app.zahlen.sichtbar()) {
        const t = welt.tank(z.tankId);
        if (!t || t.exploded) continue;
        const a = app.spieler.ansicht(t);
        const alter = welt.tick - z.start;
        const wert = z.text ?? z.wert;
        const farbe = z.krit ? UI.rot : z.text ? UI.akzent : UI.gelb;
        zeichneSchadenszahl(c, wert, a.x, a.y - z.reihe * 15, alter, alter / ZAHL_DAUER, farbe);
      }
    }
    c.restore();
  }

  /** Die Nacht über alles bisher Gezeichnete; die Leuchtspuren liegen wieder darüber. */
  private dunkel(c: CanvasRenderingContext2D, app: App, jetzt: number): void {
    const welt = app.match.world;
    const ich = welt.tank(app.spieler.lokal);
    const a = ich && ich.hp > 0 ? app.spieler.ansicht(ich) : null;
    this.nacht.zeichne(c, welt, a && { x: a.x, y: a.y - 12 }, this.lava.stand(welt, jetzt));
    const fliegen = welt.projectiles.filter((p) => p.wait === 0);
    const eigene = welt.trails.get(app.spieler.lokal) ?? [];
    for (const spur of new Set([...eigene, ...fliegen.map((p) => p.trail)])) {
      const p = fliegen.find((q) => q.trail === spur);
      const kopf = p && { x: p.x / SUB_ONE, y: p.y / SUB_ONE };
      // zweimal: die Leuchtspur soll im Dunkeln deutlich sein
      zeichneSpur(c, spur, kopf);
      zeichneSpur(c, spur, kopf);
    }
  }

  private anzeigen(c: CanvasRenderingContext2D, app: App): void {
    const { match, spieler } = app;
    if (match.phase === 'plan') {
      // Zielkreis: deiner, wenn du planst; sonst die der Bots, die gerade dran sind
      const ziele = match.isActive(spieler.lokal)
        ? [spieler.lokal]
        : match.active.filter((id) => spieler.istBot(id));
      for (const id of ziele) {
        const t = match.world.tank(id)!;
        // in der Nacht verrät kein Zielkreis, wo der Gegner steht
        if (match.world.umgebung === 'nacht' && spieler.ansicht(t).seite === 'enemy') continue;
        zeichneZielanzeige(c, spieler.ansicht(t), spieler.zielVon(id), spieler.letztesZielVon(id));
      }
    }
    this.leiste.zeichne(c, app);
    this.ueberLeiste(c, app);
    zeichneWind(c, match.world.wind);
    this.lava.warnung(c, match, performance.now());
    if (match.modus !== 'normal') {
      const titel = match.modus === 'training' ? TEXTE.schaden : TEXTE.punkte;
      const runden = match.roundLimit > 0 ? `  ${match.round}/${match.roundLimit}` : '';
      zeichnePunkte(c, titel + runden, punkteZeilen(match, spieler));
    }
    zeichneBossAnzeigen(c, match, app.zahlen.boss);
    if (match.phase === 'plan') zeichneSekunden(c, WORLD_W / 2, match.secondsLeft());
    zeichnePauseKnopf(c, app.bildschirm === 'match' && app.hover === PAUSE_KNOPF.id);
    if (app.chat) this.chat(c, app, app.chat);
    const hinweis = app.online?.hinweis();
    if (hinweis) zeichneMatchHinweis(c, hinweis.zeile, hinweis.zusatz);
    const schritt = app.tutorial?.schritt();
    if (schritt && app.bildschirm === 'match') zeichneTutorialHinweis(c, schritt);
  }

  /** Panzer tief unten lägen unter der Leiste: sie werden darüber noch einmal gezeichnet. */
  private ueberLeiste(c: CanvasRenderingContext2D, app: App): void {
    const welt = app.match.world;
    for (const t of welt.tanks) {
      if (t.exploded || t.hp <= 0) continue;
      const a = app.spieler.ansicht(t);
      if (a.y <= LEISTE_OBEN || (welt.umgebung === 'nacht' && a.seite === 'enemy')) continue;
      zeichnePanzer(c, a);
    }
  }

  /** Eingabefeld mit Verlauf; zu nur frische Nachrichten, deren Sprechblase man nicht sieht. */
  private chat(c: CanvasRenderingContext2D, app: App, chat: ChatZustand): void {
    const { match, spieler } = app;
    const nachrichten = chat.offen
      ? chat.verlauf().map((n) => ({ ...n, alpha: 1 }))
      : chat.sichtbar().filter((n) => !this.blaseSichtbar(app, n.tankId));
    const zeilen = nachrichten.map(({ tankId, text, alpha }) => {
      const t = match.world.tank(tankId)!;
      const name = spieler.name(t, match.world.tanks.length);
      return { name, text, alpha, farbe: PANZER_FARBEN[spieler.seite(t)] };
    });
    zeichneChat(c, chat.offen ? chat.entwurf : null, zeilen, app.hover);
  }

  /** Explodierte Panzer haben keine Blase, und nachts verriete sie, wo der Gegner steht. */
  private blaseSichtbar(app: App, tankId: number): boolean {
    const welt = app.match.world;
    const t = welt.tank(tankId);
    if (!t || t.exploded) return false;
    return welt.umgebung !== 'nacht' || app.spieler.seite(t) !== 'enemy';
  }

  /** Sprechblasen des Chats über den Panzern. */
  private blasen(c: CanvasRenderingContext2D, app: App): void {
    for (const b of app.chat?.sichtbar() ?? []) {
      if (!this.blaseSichtbar(app, b.tankId)) continue;
      const a = app.spieler.ansicht(app.match.world.tank(b.tankId)!);
      zeichneBlase(c, b.text, a.x, a.y - 56, PANZER_FARBEN[a.seite], b.alpha);
    }
  }
}

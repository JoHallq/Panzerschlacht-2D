/**
 * Die Leiste unten im Match: sammelt die Daten für render/panel.ts (Leben, Items, Waffen-Raster)
 * und zeichnet dazu die Radar-Vorschau und den Sprung-Hinweis.
 */
import { TEXTE } from '../i18n/de';
import { zeichneHinweis, zeichneRadar } from '../render/items';
import { panelLayout, zeichnePanel } from '../render/panel';
import { PANZER_FARBEN } from '../render/tank';
import { rasterLayout, type RasterLayout } from '../render/waffenRaster';
import { ITEM_ARTEN, flugvorschau } from '../sim/items';
import { FUEL_MAX, type Tank } from '../sim/tank';
import { WORLD_W } from '../sim/terrain';
import { waffenListe } from '../sim/vorrat';
import { weapon } from '../sim/weapons';
import type { App } from './app';
import { MENSCH, seiteVon } from './spieler';

export const PANEL_LAYOUT = panelLayout(WORLD_W, TEXTE.items.length);

/** Raster der Waffen des Panzers t in der Leiste (mit dem Blätterstand des Spielers). */
export function rasterVon(app: App, t: Tank): RasterLayout {
  return rasterLayout(PANEL_LAYOUT.waffenBereich, waffenListe(t).length, app.spieler.waffenScroll);
}

export class LeistenAnsicht {
  /** Die Radar-Vorschau wird nur neu gerechnet, wenn sich Ziel, Waffe, Gelände oder Wind ändern. */
  private radarSchluessel = '';
  private radarBahnen: number[][] = [];

  zeichne(c: CanvasRenderingContext2D, app: App, fokus: Tank): void {
    const { spieler } = app;
    this.radar(c, app, fokus);
    if (spieler.sprungBereit) zeichneHinweis(c, TEXTE.sprungHinweis, WORLD_W / 2, 140);
    const liste = waffenListe(fokus);
    const gewaehlt = liste.findIndex((p) => p.id === spieler.waffeSichern(fokus));
    const platz = liste[gewaehlt];
    zeichnePanel(c, PANEL_LAYOUT, {
      leben: fokus.hp,
      maxLeben: fokus.maxHp,
      ruestung: fokus.armor,
      maxRuestung: fokus.maxArmor,
      treibstoff: Math.round((100 * fokus.fuel) / FUEL_MAX),
      // die Leiste des Gegners bleibt zu, nur deine klappt auf
      offen: fokus.id === MENSCH ? spieler.leisteOffen : null,
      waffeName: platz ? weapon(platz.id).name : TEXTE.keineWaffen,
      waffeAnzahl: !platz ? '' : platz.anzahl === 0 ? '∞' : `×${platz.anzahl}`,
      farbe: PANZER_FARBEN[seiteVon(fokus)],
      itemNamen: TEXTE.items,
      itemAnzahl: fokus.items,
      itemTasten: TEXTE.itemTasten,
      // Schild und Radar wirken schon, der Sprung wartet auf sein Ziel
      itemAn: ITEM_ARTEN.map(
        (art) =>
          (art === 'schild' && fokus.schild) ||
          (art === 'radar' && fokus.radar) ||
          (art === 'sprung' && spieler.sprungBereit),
      ),
      raster: rasterVon(app, fokus),
      waffen: {
        namen: liste.map((p) => weapon(p.id).name),
        anzahl: liste.map((p) => p.anzahl),
        gewaehlt,
        aktiv: app.ichDran(),
        leer: TEXTE.keineWaffen,
      },
      aktiv: app.ichDran(),
      texte: {
        leben: TEXTE.leben,
        ruestung: TEXTE.ruestung,
        treibstoff: TEXTE.treibstoff,
        waffen: TEXTE.waffeKnopf,
        items: TEXTE.itemsKnopf,
        feuer: TEXTE.feuer,
        feuerTaste: TEXTE.feuerTaste,
      },
    });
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
}

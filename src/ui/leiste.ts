/**
 * Die Leiste unten im Match: sammelt die Daten für render/panel.ts (Leben, Items, Waffen-Raster)
 * und zeichnet dazu die Radar-Vorschau und den Sprung-Hinweis.
 */
import { TEXTE } from '../i18n/de';
import { TOUCH_TEXTE } from '../i18n/touch';
import { istTouch } from '../render/touchModus';
import { zeichneHinweis, zeichneRadar } from '../render/items';
import { panelLayout, zeichnePanel } from '../render/panel';
import { rasterLayout, type RasterLayout } from '../render/waffenRaster';
import { ITEM_ARTEN, flugvorschau } from '../sim/items';
import type { Tank } from '../sim/tank';
import { WORLD_W } from '../sim/terrain';
import { waffenListe } from '../sim/vorrat';
import { WEAPONS, weapon } from '../sim/weapons';
import { berechneFortschritt } from '../app/fortschritt';
import { aktuellesProfil } from '../profil/aktuell';
import { familieVon } from '../profil/forschung';
import { STUFEN } from '../render/panelLayout';
import type { App } from './app';

export const PANEL_LAYOUT = panelLayout(WORLD_W, TEXTE.items.length);

/** Raster der Waffen des Panzers t in der Leiste (mit dem Blätterstand des Spielers). */
export function rasterVon(app: App, t: Tank): RasterLayout {
  return rasterLayout(PANEL_LAYOUT.waffenBereich, waffenListe(t).length, app.spieler.waffenScroll);
}

/** Die Stufe (0 bis 3) der Familie der gewählten Waffe: ihre id, falls sie im Vorrat liegt. */
export function stufeImVorrat(t: Tank, gewaehlt: number, stufe: number): number | undefined {
  const id = familieVon(gewaehlt)?.ids.find((i) => WEAPONS[i]!.stufe === stufe + 1);
  return waffenListe(t).find((p) => p.id === id)?.id;
}

export class LeistenAnsicht {
  /** Die Radar-Vorschau wird nur neu gerechnet, wenn sich Ziel, Waffe, Gelände oder Wind ändern. */
  private radarSchluessel = '';
  private radarBahnen: number[][] = [];

  /** Zeigt immer deinen eigenen Panzer, auch wenn ein anderer dran ist. */
  zeichne(c: CanvasRenderingContext2D, app: App): void {
    const { spieler } = app;
    const ich = app.match.world.tank(spieler.lokal)!;
    this.radar(c, app, ich);
    if (spieler.sprungBereit)
      zeichneHinweis(
        c,
        istTouch() ? TOUCH_TEXTE.sprungHinweis : TEXTE.sprungHinweis,
        WORLD_W / 2,
        140,
      );
    const liste = waffenListe(ich);
    const gewaehlt = liste.findIndex((p) => p.id === spieler.waffeSichern(ich));
    const platz = liste[gewaehlt];
    const stufen = platz ? (familieVon(platz.id)?.ids ?? []).map((id) => WEAPONS[id]!.stufe) : [];
    zeichnePanel(c, PANEL_LAYOUT, {
      leben: ich.hp,
      maxLeben: ich.maxHp,
      ruestung: ich.armor,
      maxRuestung: ich.maxArmor,
      treibstoff: Math.round((100 * ich.fuel) / ich.fuelMax),
      xp: this.xp(app),
      offen: spieler.leisteOffen,
      waffe: platz?.id ?? -1,
      waffeName: platz ? weapon(platz.id).name : TEXTE.keineWaffen,
      waffeAnzahl: platz?.anzahl ?? 0,
      stufen: Array.from({ length: STUFEN }, (_, i) => ({
        gibtEs: stufen.includes(i + 1),
        da: platz !== undefined && stufeImVorrat(ich, platz.id, i) !== undefined,
      })),
      stufe: platz ? weapon(platz.id).stufe - 1 : -1,
      itemNamen: TEXTE.items,
      itemAnzahl: ich.items,
      itemTasten: TEXTE.itemTasten,
      // Schild und Radar wirken schon, der Sprung wartet auf sein Ziel
      itemAn: ITEM_ARTEN.map(
        (art) =>
          (art === 'schild' && ich.schild) ||
          (art === 'radar' && ich.radar) ||
          (art === 'sprung' && spieler.sprungBereit),
      ),
      raster: rasterVon(app, ich),
      waffen: {
        ids: liste.map((p) => p.id),
        namen: liste.map((p) => weapon(p.id).name),
        anzahl: liste.map((p) => p.anzahl),
        gewaehlt,
        aktiv: app.ichDran(),
        leer: TEXTE.keineWaffen,
      },
      aktiv: app.ichDran(),
      texte: {
        waffen: TEXTE.waffeKnopf,
        items: TEXTE.itemsKnopf,
        feuer: TEXTE.feuer,
        xp: TEXTE.matchXp,
      },
    });
  }

  /** XP, die du in diesem Match schon gesammelt hast; im Training gibt es keine. */
  private xp(app: App): number | null {
    const { modus } = app.match;
    if (modus === 'training') return null;
    return berechneFortschritt(app.statistik, modus, app.spieler.lokal, aktuellesProfil()).xp;
  }

  /** Item Radar: Flugbahn des nächsten Schusses vorab zeichnen (nur im Planen, nur für dich). */
  private radar(c: CanvasRenderingContext2D, app: App, ich: Tank): void {
    const { match, spieler } = app;
    if (!ich.radar || match.phase !== 'plan' || ich.id !== spieler.lokal) return;
    const z = spieler.zielVon(ich.id);
    const probe: Tank = {
      ...ich,
      angle: Math.round(z.winkel * 10),
      power: z.kraft,
      weapon: spieler.waffeSichern(ich),
    };
    const w = match.world;
    const schluessel = [probe.angle, probe.power, probe.weapon, ich.x, ich.y, w.wind]
      .concat(w.terrain.version)
      .join('|');
    if (schluessel !== this.radarSchluessel) {
      this.radarSchluessel = schluessel;
      this.radarBahnen = flugvorschau(w.terrain, w.tanks, w.wind, probe);
    }
    zeichneRadar(c, this.radarBahnen);
  }
}

/** Maus im Match (Leiste, Zielkreis, Waffen und Items); getrennt von eingabe.ts. */
import { imZielkreis, zielAusPunkt } from '../render/aim';
import { imAufgeklappten, panelTreffer } from '../render/panel';
import { waffenListe } from '../sim/vorrat';
import type { App } from './app';
import { rasterVon } from './leiste';
import { LAYOUTS } from './layouts';

/** Zielkreis des lokalen Panzers mit der Maus verstellen (Punkt w in Welteinheiten). */
export function zielenMitMaus(app: App, w: { x: number; y: number }): void {
  if (!app.ichDran()) return;
  const t = app.match.world.tank(app.spieler.lokal)!;
  Object.assign(app.spieler.zielVon(t.id), zielAusPunkt(app.spieler.ansicht(t), w.x, w.y));
}

/** Linksklick im Match außerhalb von Knöpfen (w in Welteinheiten). */
export function mausImMatch(app: App, w: { x: number; y: number }): void {
  const ich = app.match.world.tank(app.spieler.lokal)!;
  const sp = app.spieler;
  const raster = rasterVon(app, ich);
  const p = panelTreffer(LAYOUTS.panel, raster, sp.leisteOffen, w.x, w.y);
  if (p) {
    if (p.art === 'waffenKnopf' || p.art === 'itemsKnopf') {
      // WAFFEN und ITEMS klappen auf und zu, auch wenn du nicht dran bist (nur ansehen)
      const art = p.art === 'waffenKnopf' ? 'waffen' : 'items';
      sp.leisteOffen = sp.leisteOffen === art ? null : art;
      return;
    }
    if (!app.ichDran()) return;
    if (p.art === 'waffe') {
      const id = waffenListe(ich)[p.index]?.id;
      if (id !== undefined) sp.waffeWaehlen(sp.lokal, id);
      sp.leisteOffen = null;
    } else if (p.art === 'item') {
      if ((ich.items[p.index] ?? 0) > 0) sp.itemWaehlen(p.index);
      sp.leisteOffen = null;
    } else if (p.art === 'feuer') {
      sp.feuern = true;
      sp.leisteOffen = null;
    }
    return;
  }
  // ein Klick neben das Aufgeklappte klappt es zu (und zielt nicht gleich)
  if (sp.leisteOffen) {
    const drin = imAufgeklappten(LAYOUTS.panel, raster, sp.leisteOffen, w.x, w.y);
    if (!drin) sp.leisteOffen = null;
    return;
  }
  if (app.ichDran() && imZielkreis(app.spieler.ansicht(ich), w.x, w.y)) {
    if (app.spieler.sprungBereit) {
      app.spieler.sprungZu(w.x, w.y);
      return;
    }
    app.spieler.zielenAktiv = true;
    zielenMitMaus(app, w);
  }
}

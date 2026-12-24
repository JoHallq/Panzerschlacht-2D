/** Maus im Match (Leiste, Zielkreis, Waffen und Items); getrennt von eingabe.ts. */
import { klang } from '../audio/klang';
import { imZielkreis, zielAusPunkt } from '../render/aim';
import { imAufgeklappten, panelTreffer, type PanelTreffer } from '../render/panel';
import { CHAT_FELD } from '../render/chat';
import { waffenListe } from '../sim/vorrat';
import type { App } from './app';
import { abstand } from './zeiger';
import { PANEL_LAYOUT, rasterVon, stufeImVorrat } from './leiste';

/** Zielkreis des lokalen Panzers mit der Maus verstellen (Punkt w in Welteinheiten). */
export function zielenMitMaus(app: App, w: { x: number; y: number }): void {
  if (!app.ichDran()) return;
  const t = app.match.world.tank(app.spieler.lokal)!;
  Object.assign(app.spieler.zielVon(t.id), zielAusPunkt(app.spieler.ansicht(t), w.x, w.y));
}

/** Ein Treffer in der Leiste (Klick oder Tippen). */
export function panelAktion(app: App, p: PanelTreffer): void {
  const ich = app.match.world.tank(app.spieler.lokal)!;
  const sp = app.spieler;
  // der Schuss hat seinen eigenen Klang
  if (p.art !== 'feuer') klang.klick();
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
  } else if (p.art === 'stufe') {
    const id = stufeImVorrat(ich, sp.waffeSichern(ich), p.index);
    if (id !== undefined) sp.waffeWaehlen(sp.lokal, id);
  } else if (p.art === 'item') {
    if ((ich.items[p.index] ?? 0) > 0) sp.itemWaehlen(p.index);
    sp.leisteOffen = null;
  } else if (p.art === 'feuer') {
    sp.feuern = true;
    sp.leisteOffen = null;
  }
}

/** Linksklick im Match außerhalb von Knöpfen (w in Welteinheiten); true = ab jetzt wird gezielt. */
export function mausImMatch(app: App, w: { x: number; y: number }): boolean {
  // ein Klick neben das offene Chatfeld schließt es nur
  if (app.chat?.offen) {
    if (abstand(CHAT_FELD, w.x, w.y) > 0) app.chat.schliessen();
    return false;
  }
  const ich = app.match.world.tank(app.spieler.lokal)!;
  const sp = app.spieler;
  const raster = rasterVon(app, ich);
  const p = panelTreffer(PANEL_LAYOUT, raster, sp.leisteOffen, w.x, w.y);
  if (p) {
    panelAktion(app, p);
    return false;
  }
  // ein Klick neben das Aufgeklappte klappt es zu (und zielt nicht gleich)
  if (sp.leisteOffen) {
    const drin = imAufgeklappten(PANEL_LAYOUT, raster, sp.leisteOffen, w.x, w.y);
    if (!drin) sp.leisteOffen = null;
    return false;
  }
  if (app.ichDran() && imZielkreis(app.spieler.ansicht(ich), w.x, w.y)) {
    if (app.spieler.sprungBereit) {
      app.spieler.sprungZu(w.x, w.y);
      return false;
    }
    zielenMitMaus(app, w);
    return true;
  }
  return false;
}

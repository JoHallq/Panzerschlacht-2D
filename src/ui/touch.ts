/**
 * Was ein Finger auslöst, je nach Bildschirm. Knöpfe zählen auch knapp daneben; ausgelöst wird beim
 * Loslassen, damit Wischen und langer Druck möglich sind. Gehalten (Fahren, Feinverstellung) und
 * gezielt wird sofort.
 */
import { imZielkreis } from '../render/aim';
import type { Knopf } from '../render/menu';
import { MAL_AB_Y } from '../render/editor';
import { TOUCH_KNOEPFE } from '../render/touch';
import { istTouch } from '../render/touchModus';
import { imAufgeklappten, type PanelTreffer } from '../render/panel';
import { LEISTE_OBEN } from '../render/panelLayout';
import { CHAT_FELD } from '../render/chat';
import { imRaster } from '../render/waffenRaster';
import { waffenListe } from '../sim/vorrat';
import type { App } from './app';
import { bildschirmKnoepfe, knopfGeklickt } from './eingabeBildschirme';
import { panelAktion } from './eingabeMaus';
import { fahrGriff, feinGriff, malGriff, relativGriff, tippGriff, zielGriff } from './griffe';
import { PANEL_LAYOUT, rasterVon } from './leiste';
import {
  FINGER_PX,
  LANGDRUCK_MS,
  TIPP_PX,
  WISCH_SEITE_PX,
  WISCH_ZEILE_PX,
  ZIEH_PX,
} from './touchLogik';
import { abstand, naechsterKnopf, type Griff, type Punkt, type Zeiger } from './zeiger';

/** Die Zusatzknöpfe im Match gibt es nur im Touch-Modus und wenn du dran bist. */
export function touchKnoepfe(app: App): readonly Knopf[] {
  // beim Schreiben sind sie im Weg
  if (app.chat?.offen) return [];
  return istTouch() && app.ichDran() && app.match.phase === 'plan' ? TOUCH_KNOEPFE : [];
}

/** FEUERN, WAFFEN mit den Stufen, ITEMS und das Aufgeklappte als Knöpfe mit ids „panel:art:index“. */
function panelZiele(app: App): Knopf[] {
  const l = PANEL_LAYOUT;
  const ich = app.match.world.tank(app.spieler.lokal)!;
  const ziele: Knopf[] = [
    { id: 'panel:feuer', feld: l.feuer, text: '' },
    { id: 'panel:waffenKnopf', feld: l.waffenKnopf, text: '' },
    { id: 'panel:waffenKnopf', feld: l.bild, text: '' },
    { id: 'panel:waffenKnopf', feld: l.name, text: '' },
    { id: 'panel:itemsKnopf', feld: l.itemsKnopf, text: '' },
    ...l.stufen.map((feld, i) => ({ id: `panel:stufe:${i}`, feld, text: '' })),
  ];
  if (app.spieler.leisteOffen === 'waffen') {
    for (const k of rasterVon(app, ich).kacheln) {
      ziele.push({ id: `panel:waffe:${k.index}`, feld: k.feld, text: '' });
    }
  } else if (app.spieler.leisteOffen === 'items') {
    l.items.forEach((feld, i) => ziele.push({ id: `panel:item:${i}`, feld, text: '' }));
  }
  return ziele;
}

function alsPanelTreffer(id: string): PanelTreffer {
  const [, art, index] = id.split(':');
  return { art, index: Number(index) } as PanelTreffer;
}

/** Griff im Match; radius, weg und zieh in Welteinheiten. */
function imMatch(app: App, zeiger: Zeiger, w: Punkt, px: (n: number) => number): Griff | null {
  const chat = app.chat;
  if (chat?.offen) {
    // im Feld öffnet das Tippen die Tastatur (eingabe.ts), daneben schließt es den Chat
    if (abstand(CHAT_FELD, w.x, w.y) === 0) return null;
    return tippGriff(app, w, { weg: px(TIPP_PX), tipp: () => chat.schliessen() });
  }
  const sp = app.spieler;
  const ich = app.match.world.tank(sp.lokal)!;
  const ziele = [...bildschirmKnoepfe(app), ...panelZiele(app), ...touchKnoepfe(app)];
  const k = naechsterKnopf(ziele, w.x, w.y, px(FINGER_PX));
  const offen = sp.leisteOffen;
  const raster = rasterVon(app, ich);
  if (k?.id.startsWith('fahren:')) {
    const taste = k.id.endsWith('+') ? 'd' : 'a';
    return fahrGriff(app, k.id, taste, () => zeiger.haelt(k.id));
  }
  if (k && (k.id.startsWith('winkel:') || k.id.startsWith('kraft:'))) return feinGriff(app, k.id);
  const tipp = k
    ? (): void => {
        if (k.id.startsWith('panel:')) panelAktion(app, alsPanelTreffer(k.id));
        else knopfGeklickt(app, k.id);
      }
    : undefined;
  // das Waffen-Raster blättert beim Wischen (wie das Mausrad)
  if (offen === 'waffen' && imRaster(raster, w.x, w.y)) {
    return tippGriff(app, w, {
      weg: px(TIPP_PX),
      tipp,
      wisch: {
        px: px(WISCH_ZEILE_PX),
        tue: (_, dy) => {
          if (dy) sp.waffenBlaettern(-dy, waffenListe(ich).length);
        },
      },
    });
  }
  if (k) return tippGriff(app, w, { weg: px(TIPP_PX), hover: k.id, tipp });
  if (offen) {
    // neben das Aufgeklappte getippt: zuklappen und nicht gleich zielen
    if (imAufgeklappten(PANEL_LAYOUT, raster, offen, w.x, w.y)) return null;
    return tippGriff(app, w, { weg: px(TIPP_PX), tipp: () => (sp.leisteOffen = null) });
  }
  if (!app.ichDran() || sp.zielenAktiv) return null;
  if (sp.sprungBereit) {
    if (!imZielkreis(sp.ansicht(ich), w.x, w.y)) return null;
    return tippGriff(app, w, { weg: px(TIPP_PX), tipp: () => sp.sprungZu(w.x, w.y) });
  }
  // auf der Leiste selbst wird nicht gezielt
  if (w.y >= LEISTE_OBEN) return null;
  if (imZielkreis(sp.ansicht(ich), w.x, w.y)) {
    const griff = zielGriff(app);
    griff.bewegt?.(w);
    return griff;
  }
  return relativGriff(app, w, px(ZIEH_PX));
}

/** Griff für einen neu aufgesetzten Finger; scale = CSS-Pixel je Welteinheit. */
export function fingerGriff(app: App, zeiger: Zeiger, w: Punkt, scale: number): Griff | null {
  const px = (n: number): number => n / scale;
  if (app.bildschirm === 'match') return imMatch(app, zeiger, w, px);
  // auf der Malfläche des Map-Editors zählt nur das Malen, nicht ein Knopf in der Nähe
  if (app.bildschirm === 'editor' && w.y >= MAL_AB_Y) return malGriff(app, w);
  const k = naechsterKnopf(bildschirmKnoepfe(app), w.x, w.y, px(FINGER_PX));
  const tipp = k ? () => knopfGeklickt(app, k.id) : undefined;
  if (app.bildschirm === 'karriere') {
    // die Weltkarte lässt sich seitlich wischen
    return tippGriff(app, w, {
      weg: px(TIPP_PX),
      hover: k?.id,
      tipp,
      wisch: {
        px: px(WISCH_SEITE_PX),
        einmal: true,
        tue: (dx) => {
          if (dx) app.karriere?.schiebe(dx < 0 ? 1 : -1);
        },
      },
    });
  }
  if (app.bildschirm !== 'forschung') {
    return k ? tippGriff(app, w, { weg: px(TIPP_PX), hover: k.id, tipp }) : null;
  }
  return tippGriff(app, w, {
    weg: px(TIPP_PX),
    hover: k?.id,
    tipp,
    // wischen blättert die Seite, lange drücken wirkt wie der Rechtsklick (Waffe ausschließen)
    wisch: {
      px: px(WISCH_SEITE_PX),
      einmal: true,
      tue: (dx, dy) => {
        app.forschung?.taste(dx + dy < 0 ? 'ArrowRight' : 'ArrowLeft');
      },
    },
    lang: k?.id.startsWith('waffe:')
      ? { ms: LANGDRUCK_MS, tue: () => app.forschung?.rechtsklick(k.id) }
      : undefined,
  });
}

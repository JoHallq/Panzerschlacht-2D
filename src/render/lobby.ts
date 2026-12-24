/** Bildschirm „Lobby“: Zeichnen. Das Layout steht in lobbyLayout.ts. */
import { UI } from './stil';
import { CREATOR_TEXTE } from '../i18n/creator';
import { LOBBY_TEXTE as T } from '../i18n/online';
import { RECHTS, LINKS, WELT_X } from './creatorLayout';
import { mitte, text, zeichneGedimmt, zeichneZeilen } from './creator';
import type { LobbyLayout } from './lobbyLayout';
import { abdunkeln, leuchtText, zeichneKnopf } from './menu';

export { lobbyLayout, type LobbyLayout } from './lobbyLayout';

export function zeichneLobby(
  c: CanvasRenderingContext2D,
  l: LobbyLayout,
  code: string,
  hover: string | null,
): void {
  abdunkeln(c, 0.55);
  c.save();
  c.fillStyle = 'rgba(5, 14, 27, 0.72)';
  c.fillRect(40, 30, 1520, 840);
  c.strokeStyle = UI.akzent;
  c.globalAlpha = 0.35;
  c.lineWidth = 1;
  c.strokeRect(40, 30, 1520, 840);
  c.restore();
  text(c, T.codeKopf, 800, 62, 13, UI.akzent, 'center', 0.85);
  leuchtText(c, code, 800, 128, 64, UI.gelb, 14);
  text(c, T.kopfEinstellungen, LINKS, 150, 13, UI.akzent, 'left', 0.85);
  text(c, T.kopfTeilnehmer, RECHTS, 150, 13, UI.akzent, 'left', 0.85);
  text(c, CREATOR_TEXTE.kopfObjekte, RECHTS, 584, 13, UI.violett, 'left', 0.85);
  text(c, CREATOR_TEXTE.kopfWelt, WELT_X, 584, 13, UI.violett, 'left', 0.85);
  zeichneZeilen(c, l.zeilen);

  for (const t of l.teilnehmer) {
    const my = t.y + 22;
    c.save();
    c.fillStyle = t.farbe;
    c.fillRect(RECHTS, t.y + 8, 30, 28);
    c.restore();
    text(c, t.name, RECHTS + 44, my, 15, t.ich ? '#ffffff' : '#dfe6f5', 'left', 0.95);
    if (t.team) text(c, t.team, mitte(t.teamFeld), my, 14, t.farbe, 'center');
    if (t.mensch) {
      const farbe = t.host ? UI.akzent : t.bereit ? UI.gruen : '#6a7085';
      text(
        c,
        (t.bereit && !t.host ? '✓ ' : '') + t.status,
        mitte(t.statusFeld),
        my,
        14,
        farbe,
        'center',
      );
    } else {
      text(c, t.status, mitte(t.statusFeld), my, 14, '#ffffff', 'center');
    }
  }

  if (l.hinweis) text(c, l.hinweis, 800, 752, 18, UI.rot, 'center');
  for (const k of l.knoepfe) {
    const haupt = k.id === 'starten' || k.id === 'bereit';
    if (haupt && !l.hauptAktiv) {
      zeichneGedimmt(c, k);
      continue;
    }
    const gross = haupt || k.id === 'zurueck';
    zeichneKnopf(c, k, {
      hover: hover === k.id,
      voll: (haupt && k.id === 'starten') || (k.id === 'bereit' && l.hauptAn),
      groesse: gross ? 28 : k.text.length > 1 ? 15 : 24,
    });
  }
}

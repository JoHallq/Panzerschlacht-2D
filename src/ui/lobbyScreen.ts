/**
 * Der Bildschirm „Lobby“: setzt Klicks und Tasten in Änderungen um. Der Host ändert die Einstellungen
 * und die Plätze (LobbyHost), der Gast schickt nur Wünsche (LobbyGast). Layout und Zeichnen:
 * render/lobby.ts und lobbyLayout.ts.
 */
import { BOT_LEVELS } from '../bot/bot';
import { LOBBY_TEXTE } from '../i18n/online';
import { LobbyGast, LobbyHost, type LobbyQuelle } from '../net/lobby';
import { mapAusCode } from '../sim/maps';
import { lobbyLayout, zeichneLobby, type LobbyLayout } from '../render/lobby';
import type { Knopf } from '../render/menu';
import { Creator } from './creator';
import { MAP_CODE_MAX, MAX_TEAMS } from './einstellungen';

export type LobbyAktion = 'zurueck' | null;

const ZURUECK: Knopf = {
  id: 'zurueck',
  feld: { x: 480, y: 780, b: 240, h: 70 },
  text: LOBBY_TEXTE.zurueck,
  taste: LOBBY_TEXTE.tasteEsc,
};

function reihum(wert: number, richtung: number, n: number): number {
  return (wert + richtung + n) % n;
}

export class LobbyScreen {
  constructor(readonly quelle: LobbyQuelle) {
    // Test-Hook für tools/zweiBrowser.mjs: nur mit ?testhook in der Adresse
    if (typeof location !== 'undefined' && new URLSearchParams(location.search).has('testhook')) {
      (globalThis as { __panzerLobby?: LobbyQuelle }).__panzerLobby = quelle;
    }
  }

  get code(): string {
    return this.quelle.zustand?.code ?? '';
  }

  /** Layout, solange der Zustand da ist (der Gast wartet auf die erste Nachricht des Hosts). */
  layout(): LobbyLayout | null {
    const z = this.quelle.zustand;
    return z ? lobbyLayout(z, this.quelle.ich, this.quelle.istHost) : null;
  }

  knoepfe(): Knopf[] {
    return this.layout()?.knoepfe ?? [ZURUECK];
  }

  private host(): LobbyHost | null {
    return this.quelle instanceof LobbyHost ? this.quelle : null;
  }
  private gast(): LobbyGast | null {
    return this.quelle instanceof LobbyGast ? this.quelle : null;
  }

  klick(id: string): LobbyAktion {
    if (!this.knoepfe().some((k) => k.id === id)) return null;
    const z = this.quelle.zustand;
    const host = this.host();
    const gast = this.gast();
    if (id === 'zurueck') return 'zurueck';
    if (!z) return null;
    if (id === 'starten') host?.start();
    else if (id === 'bereit') gast?.wunsch({ bereit: !gast.istBereit() });
    else if (id === 'bot+') host?.botDazu();
    else if (id.startsWith('weg:')) host?.botWeg(Number(id.slice(4)));
    else if (id.startsWith('team:')) {
      const [, i, r] = id.split(':');
      const dir = r === '+' ? 1 : -1;
      const platz = z.plaetze[Number(i)];
      if (!platz) return null;
      const team = reihum(platz.team, dir, MAX_TEAMS);
      if (host) host.teamSetzen(Number(i), team);
      else gast?.wunsch({ team });
    } else if (id.startsWith('stufe:')) {
      const [, i, r] = id.split(':');
      const platz = z.plaetze[Number(i)];
      if (platz?.stufe) {
        const n = reihum(BOT_LEVELS.indexOf(platz.stufe), r === '+' ? 1 : -1, BOT_LEVELS.length);
        host?.stufeSetzen(Number(i), BOT_LEVELS[n]!);
      }
    } else if (host) this.einstellungAendern(host, id);
    return null;
  }

  /** Eine Änderung aus einem Einstellungs-Knopf; Training und „Alle Waffen“ gibt es online nicht. */
  private einstellungAendern(host: LobbyHost, id: string): void {
    const editor = new Creator(structuredClone(host.zustand.einstellungen));
    for (let i = 0; i < 2; i++) {
      editor.aendere(id);
      if (editor.e.spielart !== 'training' && editor.e.waffen !== 'alle') break;
    }
    host.einstellungenSetzen(editor.e);
  }

  taste(key: string): LobbyAktion {
    const host = this.host();
    // Map-Code tippen (Host, wenn die Map-Art „Map-Code“ ist)
    const e = host?.zustand.einstellungen;
    if (host && e?.mapArt === 'code') {
      if (key === 'Backspace') return this.codeAendern(host, e.mapCode.slice(0, -1));
      if (/^[a-zA-Z0-9-]$/.test(key)) return this.einfuegen(key) ?? null;
    }
    if (key === 'Escape') return 'zurueck';
    if (key === 'Enter') return this.klick(host ? 'starten' : 'bereit');
    return null;
  }

  private codeAendern(host: LobbyHost, mapCode: string): null {
    host.einstellungenSetzen({ ...host.zustand.einstellungen, mapCode });
    return null;
  }

  /** Text (Tippen oder Strg+V) in den Map-Code; nur Host und nur bei Map-Art „Map-Code“. */
  einfuegen(text: string): null {
    const host = this.host();
    const e = host?.zustand.einstellungen;
    if (!host || !e || e.mapArt !== 'code') return null;
    const sauber = text.toUpperCase().replace(/[^A-Z0-9-]/g, '');
    const neu = mapAusCode(sauber) ? sauber : e.mapCode + sauber;
    return this.codeAendern(host, neu.slice(0, MAP_CODE_MAX));
  }

  zeichne(c: CanvasRenderingContext2D, hover: string | null): void {
    const l = this.layout();
    if (l) zeichneLobby(c, l, this.code, hover);
  }
}

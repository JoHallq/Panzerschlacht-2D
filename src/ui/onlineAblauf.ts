/**
 * Weg vom Home-Bildschirm ins Online-Match (3.2): Online-Menü, Verbindung über die Fabrik, Lobby
 * und der Start des Matches. Der Ablauf selbst im Match steckt in onlineMatch.ts.
 */
import { ONLINE_TEXTE } from '../i18n/online';
import { aktuellesProfil } from '../profil/aktuell';
import { poolDesProfils } from '../profil/forschung';
import { LobbyGast, LobbyHost, type LobbyQuelle } from '../net/lobby';
import type { StartDaten } from '../net/protokoll';
import type { Transport } from '../net/transport';
import type { App } from './app';
import { LobbyScreen } from './lobbyScreen';
import { OnlineMenue } from './onlineMenue';
import { OnlineSpiel, wiedereinstiegErlaubt } from './onlineMatch';

/** Übersetzt die Fehlerkennung der Fabrik in den angezeigten Text. */
function fehlerText(e: unknown): string {
  const f = ONLINE_TEXTE.fehler;
  const k = e instanceof Error ? e.message : '';
  return k === 'nichtVerfuegbar' ? f.nichtVerfuegbar : k === 'nichtGefunden' ? f.nichtGefunden : k;
}

export class OnlineAblauf {
  private netz: { quelle: LobbyQuelle; transport: Transport } | null = null;

  constructor(private readonly app: App) {}

  /** Vom Home-Bildschirm ins Online-Menü. */
  zumOnline(): void {
    this.app.onlineMenue = new OnlineMenue();
    this.app.bildschirm = 'online';
  }

  /** MATCH ERÖFFNEN: Fabrik öffnet ein Match, dann kommt die Lobby (ich bin Host). */
  async hosten(): Promise<void> {
    const menue = this.app.onlineMenue;
    if (!menue) return;
    menue.verbinde(true);
    try {
      const { code, transport } = await this.app.fabrik.hosten(menue.meinName());
      this.lobbyOeffnen(
        new LobbyHost(
          transport,
          code,
          this.app.einstellungen,
          menue.meinName(),
          aktuellesProfil().techtree,
          aktuellesProfil().aussehen,
          poolDesProfils(),
        ),
        transport,
      );
    } catch (e) {
      menue.verbinde(false, fehlerText(e));
    }
  }

  /** BEITRETEN mit dem eingegebenen Code. */
  async beitreten(): Promise<void> {
    const menue = this.app.onlineMenue;
    if (!menue) return;
    menue.verbinde(true);
    try {
      const transport = await this.app.fabrik.beitreten(menue.code, menue.meinName());
      this.lobbyOeffnen(
        new LobbyGast(
          transport,
          aktuellesProfil().techtree,
          aktuellesProfil().aussehen,
          poolDesProfils(),
        ),
        transport,
      );
    } catch (e) {
      menue.verbinde(false, fehlerText(e));
    }
  }

  private lobbyOeffnen(quelle: LobbyQuelle, transport: Transport): void {
    const app = this.app;
    this.netz = { quelle, transport };
    app.lobby = new LobbyScreen(quelle);
    quelle.beiStart((daten) => this.matchStarten(daten, transport));
    quelle.beiAenderung(() => this.lobbyPruefen(quelle));
    app.bildschirm = 'lobby';
    app.hover = null;
  }

  /** Gast: abgelehnt oder Host weg bringt ihn zurück ins Online-Menü, mit Hinweis. */
  private lobbyPruefen(quelle: LobbyQuelle): void {
    if (!(quelle instanceof LobbyGast) || this.app.bildschirm !== 'lobby') return;
    const grund = quelle.abgelehnt
      ? (ONLINE_TEXTE.fehler.abgelehnt[quelle.abgelehnt] ?? quelle.abgelehnt)
      : quelle.hostWeg
        ? ONLINE_TEXTE.fehler.hostWeg
        : null;
    if (!grund) return;
    this.lobbyVerlassen();
    this.zumOnline();
    this.app.onlineMenue?.verbinde(false, grund);
  }

  /** ZURÜCK aus der Lobby: Verbindung schließen, zurück zum Home-Bildschirm. */
  lobbyVerlassen(): void {
    this.beenden();
    this.app.bildschirm = 'home';
    this.app.hover = null;
  }

  /** Lobby → Match: baut das Match aus den Startdaten (auf allen Browsern gleich) und startet es. */
  matchStarten(daten: StartDaten, transport?: Transport): void {
    const app = this.app;
    const t = transport ?? this.netz?.transport;
    if (!t) return;
    app.spielBeenden();
    const o = new OnlineSpiel(daten, t, (d) => app.datenUebernehmen(d));
    // Host: ab jetzt nimmt der Handschlag nur noch Wiederkehrer dieses Matches an
    if (this.netz?.quelle instanceof LobbyHost)
      t.annahme = (peer, hallo) => (wiedereinstiegErlaubt(peer, hallo.name) ? null : 'laeuft');
    app.online = o;
    app.chat = o.chat;
    app.art = 'online';
    app.datenUebernehmen(o.daten);
    app.aufgegeben = false;
    app.lobby = null;
    app.bildschirm = 'match';
    app.hover = null;
  }

  /** Verbindung und Lobby schließen (Transport mit). */
  beenden(): void {
    this.netz?.quelle.schliessen();
    this.netz = null;
    this.app.lobby = null;
  }
}

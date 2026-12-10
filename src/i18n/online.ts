/** Texte für Online-Menü, Lobby und Schnell-Chat (Etappe 3). */

/** Die festen Chat-Sätze (Index = Wert in der Nachricht `chat`, Tasten 1 bis 8). */
export const CHAT_SAETZE = [
  'Viel Glück!',
  'Guter Schuss!',
  'Glück gehabt!',
  'Oha!',
  'Sorry!',
  'Danke!',
  'Gleich knallt’s!',
  'Gutes Spiel!',
] as const;

export const CHAT_TEXTE = {
  titel: 'SCHNELL-CHAT',
  schliessen: 'ESC SCHLIESSEN',
  knopf: 'CHAT',
  taste: 'T',
} as const;

export const ONLINE_TEXTE = {
  knopfHome: 'ONLINE',
  tasteHome: 'O',
  titel: 'ONLINE SPIELEN',
  eroeffnen: 'MATCH ERÖFFNEN',
  beitreten: 'BEITRETEN',
  codeKopf: 'MATCH-CODE EINGEBEN',
  codeHinweis: 'Tasten A–Z und 2–9, Strg+V fügt ein',
  loeschen: '⌫',
  los: 'BEITRETEN',
  zurueck: 'ZURÜCK',
  tasteEsc: 'ESC',
  tasteEnter: 'ENTER',
  verbinde: 'VERBINDE …',
  nameKopf: 'DEIN NAME',
  nameHinweis: 'Bis 12 Zeichen: A–Z, 0–9, Leerzeichen',
  nameHinweisWahl: 'Tippen oder anklicken zum Ändern',
  leerzeichen: 'LEER',
  fertig: 'FERTIG',
  fehler: {
    nichtVerfuegbar: 'Online ist noch nicht verbunden',
    nichtGefunden: 'Match nicht gefunden',
    codeKurz: 'Der Code hat 5 Zeichen',
    abgelehnt: {
      version: 'Andere Spielversion',
      voll: 'Das Match ist voll',
      laeuft: 'Das Match läuft schon',
    } as Record<string, string>,
    hostWeg: 'Der Host ist weg',
    keinNetz: 'Keine Verbindung zum Vermittler',
    keineAntwort: 'Keine Antwort vom Host',
    keineDirekt: 'Keine Direktverbindung zum Host',
    hostZu: 'Der Host hat die Verbindung beendet',
  },
} as const;

export const LOBBY_TEXTE = {
  codeKopf: 'MATCH-CODE',
  kopfEinstellungen: 'EINSTELLUNGEN',
  kopfTeilnehmer: 'TEILNEHMER',
  host: 'HOST',
  bot: 'BOT',
  bereit: 'BEREIT',
  nichtBereit: 'BEREIT',
  starten: 'STARTEN',
  zurueck: 'ZURÜCK',
  tasteEnter: 'ENTER',
  tasteEsc: 'ESC',
  botPlus: '+ BOT',
  entfernen: '✕',
  nurHost: 'Nur der Host ändert die Einstellungen',
  warteAufBereit: 'Warte, bis alle bereit sind',
  gastHinweis: 'Warte auf den Start durch den Host',
  teamNamen: ['TEAM A', 'TEAM B', 'TEAM C', 'TEAM D'],
  spielerNr: (n: number) => `SPIELER ${n}`,
  hinweise: {
    keinGegner: 'Mindestens zwei Teams nötig',
    codeUngueltig: 'Map-Code ungültig',
  },
} as const;

/** Hinweise im laufenden Online-Match (Warten, Abbruch, Wiedereinstieg). */
export const MATCH_TEXTE = {
  warteAuf: (namen: string) => `WARTE AUF ${namen} …`,
  gibtAufIn: (sekunden: number) => `GIBT IN ${sekunden} S AUF`,
  holtNach: 'SPIELSTAND WIRD NACHGEHOLT …',
  hostWartet: 'VERBINDUNG ZUM HOST WEG …',
  abbruchTitel: 'MATCH ABGEBROCHEN',
  zurueck: 'ZURÜCK INS MENÜ',
  tasteZurueck: 'ENTER',
  pauseTitel: 'MENÜ',
  pauseHinweis: 'Das Match läuft weiter',
  abbruch: {
    pruefsumme: 'Die Spielstände weichen ab',
    eingabe: 'Unmögliche Eingabe empfangen',
    version: 'Andere Spielversion',
    'host-weg': 'Der Host ist weg',
    getrennt: 'Verbindung zu lange weg',
    voll: 'Das Match ist voll',
    laeuft: 'Das Match läuft schon',
  } as Record<string, string>,
} as const;

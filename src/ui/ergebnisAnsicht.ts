/** Ergebnis-Bildschirm: Titel, Sieger und Tabelle (offline und online). */
import { TEXTE } from '../i18n/de';
import { TRICK_TEXTE } from '../i18n/trickshot';
import { LAYOUTS } from './layouts';
import { NEON } from '../render/neon';
import { PANZER_FARBEN } from '../render/tank';
import { zeichneErgebnis, type ErgebnisLayout } from '../render/menu';
import { zeichneMissionsErgebnis } from '../render/karriereErgebnis';
import { KARRIERE_TEXTE } from '../i18n/karriere';
import { zeichneFortschritt } from '../render/profilAnzeige';
import { weapon } from '../sim/weapons';
import type { Tank } from '../sim/tank';
import type { App } from './app';

/** Name eines Teams: offline „DEIN TEAM“ für Team 0, online nach dem Buchstaben. */
export function teamName(app: App, team: number): string {
  if (app.art === 'online') return TEXTE.teamsOnline[team] ?? '';
  return TEXTE.teams[team] ?? '';
}

/** Im Karriere-Match heißt der zweite Knopf WEITER und führt zurück zur Weltkarte. */
export function ergebnisLayoutFuer(app: App): ErgebnisLayout {
  const l = LAYOUTS.ergebnis;
  if (app.art !== 'karriere') return l;
  return { ...l, menue: { ...l.menue, text: KARRIERE_TEXTE.weiter } };
}

export function zeichneErgebnisBild(c: CanvasRenderingContext2D, app: App): void {
  // online gewinnt, wer übrig bleibt; „aufgegeben“ als Titel gibt es nur gegen den Bot
  const offlineAufgegeben = app.aufgegeben && app.art !== 'online';
  const { match, statistik } = app;
  const tanks = match.world.tanks;
  const sieger = match.winner;
  // dein Team (offline immer 0; online das Team des lokalen Panzers)
  const meins = app.spieler.ich().team;
  let titel: string = TEXTE.unentschieden;
  let farbe: string = NEON.gelb;
  const training = match.modus === 'training';
  if (training) {
    titel = TEXTE.trainingEnde;
    farbe = NEON.cyan;
  } else if (offlineAufgegeben) {
    titel = TEXTE.aufgegeben;
    farbe = NEON.pink;
  } else if (sieger === meins) {
    titel = TEXTE.sieg;
    farbe = NEON.cyan;
  } else if (sieger >= 0) {
    titel = TEXTE.niederlage;
    farbe = NEON.pink;
  }
  let wer: string = TEXTE.unentschieden;
  // Aufgegeben: Im 1 gegen 1 gewinnt der Bot, sonst bleibt es bei Runden und Stufe
  if (training) wer = '';
  else if (offlineAufgegeben) wer = tanks.length === 2 ? TEXTE.gewinnt(TEXTE.derBot) : '';
  else if (sieger === meins && match.ffa) wer = TEXTE.duGewinnst;
  else if (sieger >= 0 && match.ffa) {
    wer = TEXTE.gewinnt(
      app.spieler.name(
        tanks.find((t) => t.team === sieger)!,
        tanks.length,
      ),
    );
  } else if (sieger >= 0) wer = TEXTE.gewinnt(teamName(app, sieger));
  const stufe = app.art === 'schnell' ? TEXTE.botStufen[app.stufe] : undefined;

  // Spalten nach Platzierung der Teams, im Team nach id; wer aufgibt, landet hinten
  let platzierung = statistik.platzierung();
  if (offlineAufgegeben) platzierung = [...platzierung.filter((t) => t !== meins), meins];
  const platz = (t: Tank): number => platzierung.indexOf(t.team) + 1;
  const reihe = [...tanks].sort((a, b) => platz(a) - platz(b) || a.id - b.id);
  const werte = (f: (t: Tank) => number | string): (number | string)[] => reihe.map(f);
  zeichneErgebnis(
    c,
    ergebnisLayoutFuer(app),
    {
      titel,
      farbe,
      zeile: [wer, TEXTE.ergebnisZeile(match.round, stufe)].filter((x) => x).join(' · '),
      spalten: reihe.map((t) => ({
        name: app.spieler.name(t, tanks.length, training),
        farbe: PANZER_FARBEN[app.spieler.seite(t)],
      })),
      tabelle: [
        { name: TEXTE.platz, werte: werte((t) => `${platz(t)}.`) },
        ...(match.modus === 'normal'
          ? []
          : [
              {
                name: TEXTE.zeilen.punkte,
                werte: werte((t) => match.world.modus.punkte[t.id] ?? 0),
              },
            ]),
        { name: TEXTE.zeilen.schuesse, werte: werte((t) => statistik.von(t.id).schuesse) },
        { name: TEXTE.zeilen.treffer, werte: werte((t) => statistik.von(t.id).treffer) },
        { name: TRICK_TEXTE.zeile, werte: werte((t) => statistik.von(t.id).trickshots) },
        { name: TEXTE.zeilen.ausgeteilt, werte: werte((t) => statistik.von(t.id).ausgeteilt) },
        { name: TEXTE.zeilen.eingesteckt, werte: werte((t) => statistik.von(t.id).eingesteckt) },
      ],
    },
    app.hover,
  );
  if (app.mission && app.missionErgebnis)
    zeichneMissionsErgebnis(c, app.mission, app.missionErgebnis);
  if (app.fortschritt) {
    zeichneFortschritt(c, app.fortschritt, training, (id) => weapon(id).name);
  }
}

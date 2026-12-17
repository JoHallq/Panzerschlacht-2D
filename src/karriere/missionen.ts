/**
 * Missionsdaten der Karriere (4.6, Teil 1): 3 Gebiete mit je 5 Missionen. Jede Mission ist ein
 * fertiges Match aus den Einstellungen des Game Creators (bereinigt, damit sie immer gültig sind);
 * der Mensch ist Panzer 0 in Team 0, die Bots folgen in der Reihenfolge der Liste. Die Schwierigkeit
 * steigt über die Gebiete. Die Texte sind eigene.
 */
import type { BotLevel } from '../bot/bot';
import type { BossSetup } from '../sim/bossTypen';
import { bereinigen, type BotEintrag, type Einstellungen } from '../ui/einstellungen';

export type GebietId = 'wueste' | 'eis' | 'vulkan';

export interface Gebiet {
  id: GebietId;
  name: string;
  /** Faktor auf die Münzen je Stern (Wüste 1, Eis 1,5, Vulkan 2), in Zehnteln. */
  muenzenFaktor10: number;
}

export const GEBIETE: readonly Gebiet[] = [
  { id: 'wueste', name: 'WÜSTE', muenzenFaktor10: 10 },
  { id: 'eis', name: 'EISLAND', muenzenFaktor10: 15 },
  { id: 'vulkan', name: 'VULKAN', muenzenFaktor10: 20 },
];

export interface Mission {
  /** Eindeutige id, auch Schlüssel im Profil (profil.karriere). */
  id: string;
  /** Index in GEBIETE. */
  gebiet: number;
  /** Platz im Gebiet, 0 bis 4. */
  nr: number;
  name: string;
  text: string;
  einstellungen: Einstellungen;
  /** Für den 3. Stern: gewonnen in höchstens so vielen Runden (bei Punkte-Missionen unbenutzt). */
  runden3: number;
  /** Die Tutorial-Mission mit den eingeblendeten Hinweisen. */
  tutorial?: boolean;
  /** Boss-Mission: der erste Bot (Panzer 1) ist dieser Boss. */
  boss?: BossSetup;
}

/** Münzen für das erstmalige Erreichen von Stern 1, 2, 3 (im Gebiet Wüste). */
export const MUENZEN_JE_STERN = [20, 30, 50] as const;
/** Sterne im vorigen Gebiet, damit sich das nächste öffnet. */
export const STERNE_FUER_GEBIET = 8;
export const MISSIONEN_JE_GEBIET = 5;

const bot = (team: number, stufe: BotLevel): BotEintrag => ({ team, stufe });

interface Rohdaten {
  name: string;
  text: string;
  runden3: number;
  tutorial?: boolean;
  /** Nur die Abweichungen vom Standard der Missionen. */
  e: Partial<Einstellungen>;
}

/** Standard aller Missionen: 1 gegen 1, einzelne Züge, Items und Kisten an, Rundenlimit 15. */
function einstellung(e: Partial<Einstellungen>): Einstellungen {
  return bereinigen({
    modus: 'teams',
    zugsystem: 'gleichzeitig',
    zugzeit: 30,
    rundenLimit: true,
    runden: 15,
    leben: 1,
    bots: [bot(1, 'mittel')],
    mapArt: 'karte',
    wind: true,
    windMax: 6,
    bumper: false,
    felder: false,
    portale: false,
    waffen: 'eigen',
    items: true,
    kisten: true,
    techtree: true,
    ...e,
  });
}

function gebiet(g: number, daten: Rohdaten[]): Mission[] {
  const id = GEBIETE[g]!.id;
  return daten.map((d, nr) => ({
    id: `${id}-${nr + 1}`,
    gebiet: g,
    nr,
    name: d.name,
    text: d.text,
    runden3: d.runden3,
    tutorial: d.tutorial,
    einstellungen: einstellung(d.e),
  }));
}

// Map-Indizes (sim/maps.ts): 0 Hügelland, 1 Ebene, 2 Dünen, 3 Gebirge, 4 Schlucht, 5 Plateau,
// 6 Doppelberg, 7 Senke, 8 Gipfel

export const MISSIONEN: readonly Mission[] = [
  ...gebiet(0, [
    {
      name: 'ERSTE SCHÜSSE',
      text: 'Ein ruhiger Tag in der Ebene und ein Gegner, der noch übt. Lerne Zielen, Kraft und Feuer.',
      runden3: 6,
      tutorial: true,
      e: {
        zugsystem: 'einzeln',
        bots: [bot(1, 'leicht')],
        mapIndex: 1,
        seed: 11,
        runden: 12,
        wind: false,
        items: false,
        kisten: false,
      },
    },
    {
      name: 'DÜNENJAGD',
      text: 'Hinter den Dünen lauert ein leichter Gegner. Ein leichter Wind schiebt deine Schüsse.',
      runden3: 7,
      e: { bots: [bot(1, 'leicht')], mapIndex: 2, seed: 23, windMax: 4 },
    },
    {
      name: 'OASENWACHE',
      text: 'Zwei Wächter teilen sich die Oase. Wer zuerst trifft, hat es leichter.',
      runden3: 9,
      e: {
        modus: 'ffa',
        bots: [bot(1, 'leicht'), bot(2, 'leicht')],
        mapIndex: 0,
        seed: 31,
        runden: 20,
      },
    },
    {
      name: 'SANDSTURM',
      text: 'Der Wind hat aufgedreht. Plane jeden Schuss mit ein und zeig es einem ebenbürtigen Gegner.',
      runden3: 8,
      e: { bots: [bot(1, 'mittel')], mapIndex: 2, seed: 47, windMax: 14 },
    },
    {
      name: 'KARAWANE',
      text: 'Du und ein Verbündeter gegen zwei Plünderer auf dem Plateau.',
      runden3: 10,
      e: {
        bots: [bot(0, 'leicht'), bot(1, 'mittel'), bot(1, 'mittel')],
        mapIndex: 5,
        seed: 52,
        leben: 2,
        windMax: 8,
        runden: 25,
      },
    },
  ]),
  ...gebiet(1, [
    {
      name: 'ERSTER FROST',
      text: 'Im Gebirge weht ein kalter Wind. Die Berge geben Deckung, aber auch dem Gegner.',
      runden3: 8,
      e: { bots: [bot(1, 'mittel')], mapIndex: 3, seed: 61, windMax: 8 },
    },
    {
      name: 'GLATTEIS',
      text: 'Die Schlucht ist vereist, Beschleunigungsfelder verdoppeln den Schaden. Nutze sie.',
      runden3: 8,
      e: { bots: [bot(1, 'mittel')], mapIndex: 4, seed: 68, windMax: 10, felder: true },
    },
    {
      name: 'EISBRECHER',
      text: 'Zwei Gegner auf dem Doppelberg und Bumper, die Geschosse zurückwerfen.',
      runden3: 10,
      e: {
        bots: [bot(1, 'mittel'), bot(1, 'mittel')],
        mapIndex: 6,
        seed: 74,
        leben: 2,
        windMax: 10,
        bumper: true,
        runden: 25,
      },
    },
    {
      name: 'SCHNEEGESTÖBER',
      text: 'Punkte statt Treffer: Sammle mindestens anderthalbmal so viele Punkte wie jeder Gegner.',
      runden3: 12,
      e: {
        spielart: 'punkte',
        modus: 'ffa',
        bots: [bot(1, 'mittel'), bot(2, 'mittel')],
        mapIndex: 8,
        seed: 82,
        windMax: 12,
        runden: 12,
      },
    },
    {
      name: 'GEFRORENER GIPFEL',
      text: 'Ganz oben wartet ein harter Gegner. Der Wind ist stark, die Felder sind heiß begehrt.',
      runden3: 9,
      e: {
        bots: [bot(1, 'schwer')],
        mapIndex: 8,
        seed: 89,
        leben: 2,
        windMax: 14,
        felder: true,
        bumper: true,
      },
    },
  ]),
  ...gebiet(2, [
    {
      name: 'ASCHEREGEN',
      text: 'Heiße Asche, harte Gegner. Ein schwerer Bot kennt die Hügel besser als du.',
      runden3: 8,
      e: { bots: [bot(1, 'schwer')], mapIndex: 0, seed: 91, windMax: 12 },
    },
    {
      name: 'LAVAFELDER',
      text: 'Portale verbinden die Ufer der Schlucht. Zwei Gegner jagen dich quer durchs Feld.',
      runden3: 11,
      e: {
        modus: 'ffa',
        bots: [bot(1, 'mittel'), bot(2, 'schwer')],
        mapIndex: 4,
        seed: 97,
        leben: 2,
        windMax: 12,
        felder: true,
        portale: true,
        runden: 25,
      },
    },
    {
      name: 'FEUERPROBE',
      text: 'Ein mittlerer Verbündeter und du gegen zwei schwere Gegner am Doppelberg.',
      runden3: 12,
      e: {
        bots: [bot(0, 'mittel'), bot(1, 'schwer'), bot(1, 'schwer')],
        mapIndex: 6,
        seed: 103,
        leben: 2,
        windMax: 14,
        bumper: true,
        runden: 30,
      },
    },
    {
      name: 'GLUTWETTSTREIT',
      text: 'Alle gegen alle um die meisten Punkte. Portale und Bumper machen jede Bahn unberechenbar.',
      runden3: 12,
      e: {
        spielart: 'punkte',
        modus: 'ffa',
        bots: [bot(1, 'schwer'), bot(2, 'mittel'), bot(3, 'mittel')],
        mapIndex: 7,
        seed: 109,
        windMax: 14,
        bumper: true,
        portale: true,
        runden: 12,
      },
    },
    {
      name: 'SCHLOTFEUER',
      text: 'Der Krater ruft. Zwei schwere Gegner, starker Wind, glühende Felder: das Finale des Gebiets.',
      runden3: 10,
      e: {
        modus: 'ffa',
        bots: [bot(1, 'schwer'), bot(2, 'schwer')],
        mapIndex: 8,
        seed: 113,
        leben: 3,
        windMax: 16,
        felder: true,
        bumper: true,
        runden: 30,
      },
    },
  ]),
];

export function missionVon(id: string): Mission | undefined {
  return MISSIONEN.find((m) => m.id === id);
}

export function missionenImGebiet(g: number): Mission[] {
  return MISSIONEN.filter((m) => m.gebiet === g);
}

/**
 * Missionsdaten der Karriere (4.6): 5 Gebiete mit je 5 Missionen und als 6. einem Boss
 * (bossMissionen.ts; Mond und Nacht: missionenMondNacht.ts). Jede Mission ist ein fertiges Match aus den Einstellungen des Game Creators (bereinigt, damit sie immer gültig sind);
 * der Mensch ist Panzer 0 in Team 0, die Bots folgen in der Reihenfolge der Liste. Die Schwierigkeit
 * steigt über die Gebiete. Die Texte sind eigene.
 */
import type { BotLevel } from '../bot/bot';
import type { BossSetup } from '../sim/bossTypen';
import type { Umgebungsart } from '../sim/umgebung';
import { BOSS_MISSIONEN } from './bossMissionen';
import { MOND_MISSIONEN, NACHT_MISSIONEN } from './missionenMondNacht';
import { BOSS_TEXTE } from '../i18n/boss';
import { bereinigen, type BotEintrag, type Einstellungen } from '../ui/einstellungen';

export type GebietId = 'wueste' | 'eis' | 'vulkan' | 'mond' | 'nacht';

export interface Gebiet {
  id: GebietId;
  name: string;
  /** Faktor auf die Münzen je Stern (Wüste 1, Eis 1,5, Vulkan 2, Mond 2,5, Nacht 3), in Zehnteln. */
  muenzenFaktor10: number;
  /** Gegner ziehen hier nur Waffen bis zu dieser Stufe (Verbündete aus allen). */
  gegnerStufe: number;
  /** Umgebung aller Missionen des Gebiets; fehlt = normal. */
  umgebung?: Umgebungsart;
}

export const GEBIETE: readonly Gebiet[] = [
  { id: 'wueste', name: 'WÜSTE', muenzenFaktor10: 10, gegnerStufe: 1 },
  { id: 'eis', name: 'EISLAND', muenzenFaktor10: 15, gegnerStufe: 2 },
  { id: 'vulkan', name: 'VULKAN', muenzenFaktor10: 20, gegnerStufe: 3 },
  { id: 'mond', name: 'MOND', muenzenFaktor10: 25, gegnerStufe: 3, umgebung: 'mond' },
  { id: 'nacht', name: 'NACHT', muenzenFaktor10: 30, gegnerStufe: 3, umgebung: 'nacht' },
];

export interface Mission {
  /** Eindeutige id, auch Schlüssel im Profil (profil.karriere). */
  id: string;
  /** Index in GEBIETE. */
  gebiet: number;
  /** Platz im Gebiet, 0 bis 5 (5 = Boss). */
  nr: number;
  name: string;
  text: string;
  einstellungen: Einstellungen;
  /** Für den 3. Stern: gewonnen in höchstens so vielen Runden (bei Punkte-Missionen unbenutzt). */
  runden3: number;
  /** Startleben der Gegner in Prozent (fehlt = 100); macht harte Missionen etwas leichter. */
  gegnerLeben?: number;
  /** Die Tutorial-Mission mit den eingeblendeten Hinweisen. */
  tutorial?: boolean;
  /** Boss-Mission: der erste Bot (Panzer 1) ist dieser Boss. */
  boss?: BossSetup;
}

/** Münzen für das erstmalige Erreichen von Stern 1, 2, 3 (im Gebiet Wüste). */
export const MUENZEN_JE_STERN = [20, 30, 50] as const;
/** Sterne im vorigen Gebiet, damit sich das nächste öffnet. */
export const STERNE_FUER_GEBIET = 8;
export const MISSIONEN_JE_GEBIET = 6;

const bot = (team: number, stufe: BotLevel): BotEintrag => ({ team, stufe });

export interface Rohdaten {
  name: string;
  text: string;
  runden3: number;
  gegnerLeben?: number;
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

/** Was die Umgebung eines Gebiets an jeder seiner Missionen ändert (auf dem Mond kein Wind). */
function umgebungVon(g: number): Partial<Einstellungen> {
  const umgebung = GEBIETE[g]!.umgebung;
  return umgebung ? { umgebung, wind: umgebung !== 'mond' } : {};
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
    gegnerLeben: d.gegnerLeben,
    tutorial: d.tutorial,
    einstellungen: einstellung({ ...umgebungVon(g), ...d.e }),
  }));
}

// Map-Indizes (sim/maps.ts): 0 Hügelland, 1 Ebene, 2 Dünen, 3 Gebirge, 4 Schlucht, 5 Plateau,
// 6 Doppelberg, 7 Senke, 8 Gipfel, 9 Sägezahn, 10 Schräge

const GRUNDMISSIONEN: readonly Mission[] = [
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
      runden3: 16,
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
      text: 'Der Wind hat aufgedreht und trägt jeden Schuss davon. Zwei Gegner kämpfen mit demselben Sturm.',
      runden3: 13,
      e: {
        modus: 'ffa',
        bots: [bot(1, 'leicht'), bot(2, 'leicht')],
        mapIndex: 2,
        seed: 47,
        windMax: 10,
      },
    },
    {
      name: 'KARAWANE',
      text: 'Du und ein Verbündeter gegen zwei Plünderer auf dem Plateau.',
      runden3: 24,
      e: {
        bots: [bot(0, 'mittel'), bot(1, 'leicht'), bot(1, 'mittel')],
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
      runden3: 13,
      gegnerLeben: 80,
      e: { bots: [bot(1, 'mittel')], mapIndex: 3, seed: 61, windMax: 8 },
    },
    {
      name: 'GLATTEIS',
      text: 'Die Schlucht ist vereist, Beschleunigungsfelder verdoppeln den Schaden. Nutze sie.',
      runden3: 10,
      gegnerLeben: 80,
      e: { bots: [bot(1, 'mittel')], mapIndex: 4, seed: 68, windMax: 8, felder: true },
    },
    {
      name: 'EISBRECHER',
      text: 'Jeder gegen jeden auf dem Doppelberg, mit Bumpern, die Geschosse zurückwerfen.',
      runden3: 24,
      e: {
        modus: 'ffa',
        bots: [bot(1, 'leicht'), bot(2, 'mittel')],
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
      text: 'Wer am Ende die meisten Punkte hat, gewinnt. Wer anderthalbmal so viele hat wie der beste Gegner, bekommt den 2. Stern.',
      runden3: 12,
      e: {
        spielart: 'punkte',
        modus: 'ffa',
        bots: [bot(1, 'leicht'), bot(2, 'mittel')],
        mapIndex: 8,
        seed: 82,
        windMax: 12,
        runden: 12,
      },
    },
    {
      name: 'GEFRORENER GIPFEL',
      text: 'Ganz oben wartet ein zäher Gegner. Der Wind ist stark, die Felder sind heiß begehrt.',
      runden3: 14,
      gegnerLeben: 75,
      e: {
        bots: [bot(1, 'mittel')],
        mapIndex: 8,
        seed: 89,
        leben: 2,
        windMax: 12,
        felder: true,
      },
    },
  ]),
  ...gebiet(2, [
    {
      name: 'ASCHEREGEN',
      text: 'Heiße Asche, starker Wind. Dein Gegner kennt die Hügel besser als du.',
      runden3: 13,
      gegnerLeben: 80,
      e: { bots: [bot(1, 'mittel')], mapIndex: 0, seed: 91, windMax: 12 },
    },
    {
      name: 'LAVAFELDER',
      text: 'Portale verbinden die Ufer der Schlucht. Zwei Gegner jagen dich quer durchs Feld.',
      runden3: 24,
      gegnerLeben: 75,
      e: {
        modus: 'ffa',
        bots: [bot(1, 'leicht'), bot(2, 'mittel')],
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
      text: 'Ein starker Verbündeter und du gegen zwei Gegner am Doppelberg.',
      runden3: 28,
      e: {
        bots: [bot(0, 'schwer'), bot(1, 'mittel'), bot(1, 'mittel')],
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
        bots: [bot(1, 'leicht'), bot(2, 'mittel')],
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
      text: 'Der Krater ruft. Zwei Gegner, starker Wind, glühende Felder: das Finale des Gebiets.',
      runden3: 20,
      gegnerLeben: 75,
      e: {
        modus: 'ffa',
        bots: [bot(1, 'mittel'), bot(2, 'mittel')],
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
  ...gebiet(3, MOND_MISSIONEN),
  ...gebiet(4, NACHT_MISSIONEN),
];

/** Die Boss-Missionen: 1 gegen 1, einzelne Züge, der Gegner ist der Boss. */
const BOSSE: Mission[] = BOSS_MISSIONEN.map((b) => ({
  id: `${GEBIETE[b.gebiet]!.id}-6`,
  gebiet: b.gebiet,
  nr: 5,
  name: BOSS_TEXTE.name[b.boss.art],
  text: b.text,
  runden3: b.runden3,
  boss: b.boss,
  einstellungen: einstellung({
    zugsystem: 'einzeln',
    bots: [bot(1, b.stufe)],
    ...umgebungVon(b.gebiet),
    ...b.e,
  }),
}));

/** Alle Missionen, nach Gebiet und Platz geordnet. */
export const MISSIONEN: readonly Mission[] = [...GRUNDMISSIONEN, ...BOSSE].sort(
  (a, b) => a.gebiet - b.gebiet || a.nr - b.nr,
);

export function missionVon(id: string): Mission | undefined {
  return MISSIONEN.find((m) => m.id === id);
}

export function missionenImGebiet(g: number): Mission[] {
  return MISSIONEN.filter((m) => m.gebiet === g);
}

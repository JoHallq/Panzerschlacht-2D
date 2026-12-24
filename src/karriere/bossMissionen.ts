/**
 * Die fünf Boss-Missionen, je die 6. Mission eines Gebiets. 1 gegen 1, einzelne
 * Züge, feste Map und fester Seed. Der Boss ist der erste Bot (Panzer 1); die Werte steigen von
 * Gebiet zu Gebiet. missionen.ts macht daraus Missionen.
 */
import type { BotLevel } from '../bot/bot';
import type { BossSetup } from '../sim/bossTypen';
import type { Einstellungen } from '../ui/einstellungen';

export interface BossRohdaten {
  /** Index in GEBIETE. */
  gebiet: number;
  text: string;
  runden3: number;
  boss: BossSetup;
  stufe: BotLevel;
  /** Nur die Abweichungen vom Standard der Missionen. */
  e: Partial<Einstellungen>;
}

export const BOSS_MISSIONEN: readonly BossRohdaten[] = [
  {
    gebiet: 0,
    text: 'Ein Panzer so groß wie ein Hügel. Solange sein Schild steht, prallt alles ab.',
    runden3: 21,
    boss: { art: 'koloss', leben: 220, schild: 60 },
    stufe: 'mittel',
    e: { mapIndex: 5, seed: 201, leben: 2, windMax: 8, runden: 30 },
  },
  {
    gebiet: 1,
    text: 'Der Riese des ewigen Eises. Wen er trifft, friert fest und kommt kaum noch voran.',
    runden3: 16,
    boss: { art: 'frost', leben: 270, schild: 30 },
    stufe: 'mittel',
    e: { mapIndex: 3, seed: 202, leben: 2, windMax: 10, runden: 30 },
  },
  {
    gebiet: 2,
    text: 'Der Herr der Glut. Wird er verwundet, tobt er und schießt doppelt so oft.',
    runden3: 11,
    boss: { art: 'lava', leben: 400, schild: 55 },
    stufe: 'mittel',
    e: { mapIndex: 8, seed: 203, leben: 3, windMax: 12, felder: true, runden: 35 },
  },
  {
    gebiet: 3,
    text: 'Er bleibt nie lange an einem Ort. Nach jedem zweiten Zug springt er woandershin.',
    runden3: 22,
    boss: { art: 'krater', leben: 380, schild: 40 },
    stufe: 'mittel',
    e: { mapIndex: 7, seed: 204, leben: 2, runden: 30 },
  },
  {
    gebiet: 4,
    text: 'Er lebt von deinen Wunden: Die Hälfte des Schadens, den er dir zufügt, heilt ihn.',
    runden3: 22,
    boss: { art: 'nacht', leben: 270, schild: 40 },
    stufe: 'mittel',
    e: { mapIndex: 0, seed: 205, leben: 2, windMax: 8, runden: 30 },
  },
];

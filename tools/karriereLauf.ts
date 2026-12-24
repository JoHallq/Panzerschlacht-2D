/**
 * Eine Partie der Karriere, gespielt von Bots (auch Panzer 0). Wird von karriereMessung.mjs
 * gebündelt und in mehreren Prozessen gestartet; jede Aufgabe kommt als Nachricht und wird mit dem
 * Ergebnis beantwortet. Die Maps sind fest; die Läufe unterscheiden sich nur dadurch, dass der
 * Zufall der Simulation (Wind, Kisten, Nachschub, Krits, Zielfehler) vorher weitergedreht wird.
 * Grenze: Bots zielen genauer als Menschen, nutzen aber weder Trickschüsse noch Deckung gezielt.
 */
import { BotPlayer, type BotLevel } from '../src/bot/bot';
import { MISSIONEN } from '../src/karriere/missionen';
import { matchDerMission } from '../src/karriere/missionsMatch';
import { laufAusMatch, sterneBerechnen } from '../src/karriere/sterne';
import { eigenerPool } from '../src/profil/forschung';
import { neuesProfil, type Profil } from '../src/profil/profil';
import type { Input } from '../src/sim/world';
import { WEAPONS } from '../src/sim/weapons/index';

export interface Aufgabe {
  id: string;
  stufe: BotLevel;
  /** frisch = neues Profil; mittel = alle Stufe-II-Waffen und je 10 Punkte im Tech-Tree. */
  profil: 'frisch' | 'mittel';
  k: number;
}

/** Danach gilt eine Partie als „endet nie“. */
const TICKS_MAX = 60 * 60 * 40;

function profilVon(art: Aufgabe['profil']): Profil {
  const p = neuesProfil();
  if (art === 'mittel') {
    p.techtree = { chassis: 10, ketten: 10, waffe: 10 };
    p.freigeschaltet = WEAPONS.filter((w) => w.stufe === 2).map((w) => w.id);
  }
  return p;
}

function spiele(a: Aufgabe) {
  const m = MISSIONEN.find((x) => x.id === a.id);
  if (!m) throw new Error(`Mission ${a.id} gibt es nicht`);
  const profil = profilVon(a.profil);
  const match = matchDerMission(m, profil.techtree, eigenerPool(profil));
  for (let i = 0; i < 1 + a.k * 7; i++) match.world.rng.nextU32();
  const bots = match.world.tanks.map(
    (t) =>
      new BotPlayer(
        t.id,
        t.id === 0 ? a.stufe : (m.einstellungen.bots[t.id - 1]?.stufe ?? 'mittel'),
      ),
  );
  let ticks = 0;
  while (match.phase !== 'over' && ticks++ < TICKS_MAX) {
    const eingaben: Input[] = [];
    for (const b of bots) {
      const e = b.input(match);
      if (e) eingaben.push(e);
    }
    match.step(eingaben);
  }
  const l = laufAusMatch(match, 0, false);
  return {
    gewonnen: l.gewonnen,
    runden: l.runden,
    sterne: sterneBerechnen(m, l),
    endet: match.phase === 'over',
  };
}

process.on('message', (a: Aufgabe) => process.send!(spiele(a)));

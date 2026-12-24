// Messung der Bot-Trefferquoten (2.0). Läuft nicht mit; zum Messen .skip entfernen und
// `npx vitest run tests/bot-messung.test.ts --silent=false` starten (etwa 2 Minuten).
import { describe, it } from 'vitest';
import { planShot, withAimError, type BotLevel } from '../src/bot/bot';
import { Rng } from '../src/sim/rng';
import { tankCol, tankFoot } from '../src/sim/tank';
import { World } from '../src/sim/world';

const LEVELS: BotLevel[] = ['leicht', 'mittel', 'schwer', 'unmoeglich'];

function schuss(w: World, level: BotLevel) {
  const rng = new Rng((w.hash() ^ Math.imul(1, 0x9e3779b9)) >>> 0);
  return withAimError(w, 0, planShot(w, 0), level, rng);
}

/** Schießt einmal, wartet bis Ruhe. Treffer, wenn der Gegner Schaden nahm. */
function feuere(w: World, level: BotLevel): boolean {
  const p = schuss(w, level);
  const ziel = w.tanks[1]!;
  ziel.hp = ziel.maxHp;
  w.step([
    { tankId: 0, move: 0, angle: p.angle, power: p.power, weaponId: p.weaponId, confirm: true },
  ]);
  for (let i = 0; i < 5000 && !w.isQuiet(); i++) w.step();
  const treffer = ziel.hp < ziel.maxHp;
  ziel.hp = ziel.maxHp;
  w.tanks[0]!.hp = w.tanks[0]!.maxHp;
  return treffer;
}

function welt(seed: number, col: number): World {
  const w = World.create(seed, [
    { team: 0, col: 130 },
    { team: 1, col },
  ]);
  w.wind = 0; // wie im Übungsmatch
  return w;
}

/** Ein Loch wie nach einem Knallerbsen-Treffer unter dem Gegner. */
function grube(w: World): void {
  const t = w.tanks[1]!;
  w.terrain.carve(tankCol(t), tankFoot(t), 18);
  w.step();
  for (let i = 0; i < 3000 && !w.isQuiet(); i++) w.step();
}

describe.skip('Messung', { timeout: 900000 }, () => {
  it('Trefferquoten', () => {
    const erste = Array.from({ length: 30 }, (_, i) => 1000 + i * 37);
    const serie = Array.from({ length: 8 }, (_, i) => 5000 + i * 53);
    const zeilen: string[] = [];
    for (const level of LEVELS) {
      let a = 0;
      for (const s of erste) if (feuere(welt(s, 1470), level)) a++;
      const proAbstand: string[] = [];
      let b = 0;
      let n = 0;
      for (const col of [1470, 1000, 650]) {
        let bb = 0;
        let nn = 0;
        for (const s of serie) {
          const w = welt(s, col);
          grube(w);
          for (let k = 0; k < 6; k++) {
            nn++;
            if (feuere(w, level)) bb++;
          }
        }
        proAbstand.push(`${col - 130} px: ${Math.round((100 * bb) / nn)} %`);
        b += bb;
        n += nn;
      }
      zeilen.push(
        `${level}: erster Schuss ${Math.round((100 * a) / erste.length)} % (${a}/${erste.length}); ` +
          `Grube, 6 Schüsse in Folge: ${Math.round((100 * b) / n)} % (${b}/${n}; ${proAbstand.join(', ')})`,
      );
    }
    console.log('\n' + zeilen.join('\n'));
  });
});

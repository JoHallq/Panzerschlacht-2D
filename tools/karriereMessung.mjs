/**
 * Misst die Siegquoten der Karriere: bündelt tools/karriereLauf.ts und spielt die Partien in
 * mehreren Prozessen gleichzeitig (Bot statt Mensch). Eine Partie dauert grob 5 bis 30 Sekunden.
 *
 * Aufruf: node tools/karriereMessung.mjs [ids mit Komma | alle] [Läufe je Zeile, Standard 8] [Stufe, Standard mittel] [Profil frisch|mittel]
 * Gleichzeitige Prozesse: Kerne minus 4, änderbar mit PROZESSE.
 */
import { fork } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { availableParallelism, constants, setPriority, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const ALLE = ['wueste', 'eis', 'vulkan', 'mond', 'nacht'].flatMap((g) =>
  [1, 2, 3, 4, 5, 6].map((n) => `${g}-${n}`),
);
const [idsArg = 'alle', nArg = '8', stufe = 'mittel', profil = 'frisch'] = process.argv.slice(2);
const ids = idsArg === 'alle' ? ALLE : idsArg.split(',');
const N = Number(nArg);
const PROZESSE = Number(process.env.PROZESSE ?? Math.max(1, availableParallelism() - 4));

const ordner = mkdtempSync(join(tmpdir(), 'karriere-'));
const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..');
await build({
  configFile: false,
  logLevel: 'error',
  root: wurzel,
  build: { ssr: join(wurzel, 'tools/karriereLauf.ts'), outDir: ordner, minify: false },
});
const programm = join(
  ordner,
  readdirSync(ordner).find((f) => /\.m?js$/.test(f)),
);

// lange Missionen (Vulkan) zuerst, damit am Ende keine allein nachläuft
const jobs = [];
for (const id of [...ids].reverse())
  for (let k = 0; k < N; k++) jobs.push({ id, stufe, profil, k });
const ergebnisse = new Map(ids.map((id) => [id, []]));
const start = Date.now();

function arbeiter() {
  return new Promise((fertig, fehler) => {
    const p = fork(programm);
    try {
      setPriority(p.pid, constants.priority.PRIORITY_BELOW_NORMAL);
    } catch {
      // nur Rücksicht auf den Rest des Rechners
    }
    let job;
    const weiter = () => {
      job = jobs.shift();
      if (job) p.send(job);
      else p.disconnect();
    };
    p.on('message', (e) => {
      ergebnisse.get(job.id).push(e);
      weiter();
    });
    p.on('exit', (code) => (code ? fehler(new Error(`Abbruch bei ${job?.id}`)) : fertig()));
    weiter();
  });
}

try {
  await Promise.all(Array.from({ length: Math.min(PROZESSE, jobs.length) }, arbeiter));
} finally {
  rmSync(ordner, { recursive: true, force: true });
}
for (const [id, r] of ergebnisse) {
  const siege = r.filter((x) => x.gewonnen);
  const sterne = [1, 2, 3].map((s) => r.filter((x) => x.sterne === s).length);
  const nie = r.filter((x) => !x.endet).length;
  console.log(
    id.padEnd(9),
    `Sieg ${Math.round((100 * siege.length) / r.length)}%`.padEnd(10),
    `Sterne 1/2/3: ${sterne.join('/')}`.padEnd(23),
    `Runden der Siege: ${siege
      .map((x) => x.runden)
      .sort((a, b) => a - b)
      .join(' ')}`,
    nie ? `ENDET NIE ${nie}` : '',
  );
}
console.log(
  `n=${N}, Bot ${stufe}, Profil ${profil}, ${Math.round((Date.now() - start) / 1000)} s, ${PROZESSE} Prozesse`,
);

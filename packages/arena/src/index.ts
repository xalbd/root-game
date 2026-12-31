import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { Worker } from 'node:worker_threads';
import { type Result, share } from './match.ts';
import type { Job } from './play.ts';

/* Plays the bots as they are now against those of another commit, and says who wins how often. */

const { values } = parseArgs({
  options: {
    against: { type: 'string', default: 'origin/main' },
    games: { type: 'string', default: '200' },
    /** The first game. Other games are other deals, so what was tuned on some can be tested on others. */
    from: { type: 'string', default: '0' },
    effort: { type: 'string', default: '100' },
    as: { type: 'string' },
    factions: { type: 'string', default: 'marquise,eyrie,alliance,vagabond' },
    threads: { type: 'string', default: String(availableParallelism()) },
  },
});
const factions = values.factions.split(',');
const first = Number(values.from);
const end = first + Number(values.games);

const root = resolve(import.meta.dirname, '../../..');
const source = 'packages/engine/src';
const temporary = mkdtempSync(join(tmpdir(), 'arena-'));
process.on('exit', () => rmSync(temporary, { recursive: true, force: true }));
const git = (...args: string[]) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();

/** The engine imports nothing from outside its folder, so its files are all it takes. */
function engineOf(commit: string): string {
  const archive = join(temporary, 'engine.tar');
  git('archive', '-o', archive, commit, source, 'packages/engine/package.json');
  execFileSync('tar', ['-xf', 'engine.tar'], { cwd: temporary });
  return join(temporary, source);
}

const job: Job = {
  tested: pathToFileURL(join(root, source)).href,
  other: pathToFileURL(engineOf(values.against)).href,
  factions,
  effort: Number(values.effort),
  ...(values.as && { as: values.as }),
};
const results: Result[] = [];
let next = first;

await Promise.all(
  Array.from(
    { length: Math.min(Number(values.threads), end - first) },
    () =>
      new Promise<void>((done, fail) => {
        const worker = new Worker(new URL('./play.ts', import.meta.url), { workerData: job });
        const goOn = () => {
          if (next < end) worker.postMessage(next++);
          else worker.terminate().then(() => done(), fail);
        };
        worker.on('error', fail);
        worker.on('message', (r: Result) => {
          results.push(r);
          goOn();
        });
        goOn();
      }),
  ),
);

const percent = (x: number) => `${Math.round(100 * x)}%`;
const mean = (of: (r: Result) => number) => results.reduce((sum, r) => sum + of(r), 0) / results.length;
const line = (name: string, some: Result[]) => {
  const { won, margin } = share(some);
  const points = some.reduce((sum, r) => sum + r.score, 0) / some.length;
  console.log(
    `${name.padEnd(12)} ${percent(won).padStart(4)} ± ${percent(margin)} of ${some.length}, ${points.toFixed(1)} points`,
  );
};
console.log(`Bots of this folder against those of ${git('rev-parse', '--short', values.against)}.`);
if (!values.as) {
  console.log(`Equally good bots win ${percent(1 / factions.length)}.\n`);
  line('All', results);
}
for (const f of values.as ? [values.as] : factions)
  line(
    f,
    results.filter((r) => r.faction === f),
  );
console.log(
  `\n${mean((r) => r.turns).toFixed(0)} turns a game, ${mean((r) => r.pace).toFixed(0)} ms a decision`,
);

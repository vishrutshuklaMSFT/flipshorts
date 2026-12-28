// Runs the replay cases on older versions, taken from git, and on the code in this folder. Writes RESULTS.md.
// node replay/compare-versions.mjs
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { cases, replay } from './cases.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const git = (...args) => execFileSync('git', args, { cwd: root, maxBuffer: 1 << 26 });
const older = [['1.8.12', '4dd494b'], ['1.8.13', '32543f5'], ['1.9.0', '8913761']];
const temporary = mkdtempSync(join(tmpdir(), 'flipshorts-replay-'));

async function load(folder) {
  const version = JSON.parse(readFileSync(join(folder, 'manifest.json'), 'utf8')).version;
  const module = (name) => import(pathToFileURL(join(folder, name)).href);
  return { version, ...await module('workflow.js'), ...await module('followup.js').catch(() => ({})) };
}

try {
  writeFileSync(join(temporary, 'package.json'), '{"type":"module"}');
  const versions = [];
  for (const [version, commit] of older) {
    const folder = join(temporary, version);
    mkdirSync(folder);
    for (const path of git('ls-tree', '--name-only', commit, 'FlipShorts/').toString().split('\n').filter((name) => /\.(?:js|json)$/.test(name))) {
      writeFileSync(join(folder, path.split('/').at(-1)), git('show', `${commit}:${path}`));
    }
    versions.push(await load(folder));
    if (versions.at(-1).version !== version) throw new Error(`${commit} is not ${version}`);
  }
  versions.push(await load(join(root, 'FlipShorts')));

  const outcomes = [];
  for (const version of versions) {
    // Without a review, only FlipShorts' own code can catch a mistake.
    const alone = await replay(version, 'blind');
    const reviewed = await replay(version, 'scripted');
    outcomes.push(cases.map(({ avoided, noticed, control }) => {
      if (control) return avoided(alone) && avoided(reviewed) ? 'Kept' : '**Changed**';
      if (avoided(alone)) return 'Caught by code';
      const seen = noticed?.(alone) ? 'Flagged by code. ' : '';
      return avoided(reviewed) ? `${seen}Fixed only if Gemini’s review finds it` : `${seen}**Not caught**`;
    }));
  }
  const table = [`| Case | ${versions.map(({ version }) => version).join(' | ')} |`, `|---|${versions.map(() => '---|').join('')}`,
    ...cases.map(({ title }, i) => `| ${title} | ${outcomes.map((column) => column[i]).join(' | ')} |`)].join('\n');
  writeFileSync(join(root, 'replay', 'RESULTS.md'), `# Replay results by version

The mistakes found by hand in the real run of Dec 22, 2026, replayed on each version. Made by \`node replay/compare-versions.mjs\`.

${table}

- **Caught by code**: FlipShorts removes or corrects it by itself, whatever Gemini says.
- **Fixed only if Gemini’s review finds it**: the review in this replay is scripted. It proves that FlipShorts acts on a review that names the problem. It does not prove that Gemini would name it. Only a real run can show that.
- **Not caught**: this version has no step that could catch it.
- **Kept**: a good card that no check changed or flagged, with and without the scripted review.

Search results and cards come from [the complete log](../run-logs/catch-me-up-since.txt). The lawsuit’s title and description were taken from [its page](https://www.technology.org/2026/11/17/california-sues-openai-ai-agents-hugging-face-attack-bonta/), because the real run did not find it.
`);
  console.log(table);
} finally { rmSync(temporary, { recursive: true, force: true }); }

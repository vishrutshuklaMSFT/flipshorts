// Runs the replay cases on older versions, taken from git, and on the code in this folder. Writes RESULTS.md.
// node replay/compare-versions.mjs
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { cases, replay, runs } from './cases.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const git = (...args) => execFileSync('git', args, { cwd: root, maxBuffer: 1 << 26 });
const older = [['1.8.12', '4dd494b'], ['1.8.13', '32543f5'], ['1.9.0', '8913761'], ['1.9.1', '8142c30'], ['1.9.2', 'f5405ea']];
const temporary = mkdtempSync(join(tmpdir(), 'flipshorts-replay-'));

async function load(folder) {
  const version = JSON.parse(readFileSync(join(folder, 'manifest.json'), 'utf8')).version;
  const module = (name) => import(pathToFileURL(join(folder, name)).href);
  return { version, ...await module('workflow.js'), ...await module('followup.js').catch(() => ({})), ...await module('checks.js').catch(() => ({})) };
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

  const tables = {};
  for (const [name, run] of Object.entries(runs)) {
    // The second run was made with 1.9.1, and its cards need the labels that 1.9.0 introduced.
    const tested = versions.filter(({ approvedSearches }) => name === 'first' || approvedSearches);
    const columns = [];
    for (const version of tested) {
      // Without a useful question or review, only FlipShorts' own code can catch a mistake.
      const alone = await replay(version, run, 'blind');
      const asked = await replay(version, run, 'blind', true);
      const reviewed = await replay(version, run, 'scripted');
      columns.push(cases[name].map(({ avoided, noticed, control, alone: byCode }) => {
        if (control) return avoided(alone) && avoided(reviewed) ? 'Kept' : '**Changed**';
        if (avoided(alone)) return 'Caught by code';
        const seen = noticed?.(alone) ? 'Flagged by code. ' : '';
        if (byCode) return `${seen}**Not caught**`;
        const ways = [avoided(asked) && 'asks the question first', avoided(reviewed) && 'finds it in the review'].filter(Boolean);
        return seen + (ways.length ? `Fixed only if Gemini ${ways.join(' or ')}` : '**Not caught**');
      }));
    }
    tables[name] = [`| Case | ${tested.map(({ version }) => version).join(' | ')} |`, `|---|${tested.map(() => '---|').join('')}`,
      ...cases[name].map(({ title }, i) => `| ${title} | ${columns.map((column) => column[i]).join(' | ')} |`)].join('\n');
  }
  writeFileSync(join(root, 'replay', 'RESULTS.md'), `# Replay results by version

The mistakes found by hand in two real runs on one article, replayed on each version. Made by \`node replay/compare-versions.mjs\`.

## Run of Dec 22, 2026

${tables.first}

## Run of Dec 28, 2026, made with v1.9.1

${tables.second}

## How to read this

- **Caught by code**: FlipShorts prevents or corrects it by itself, whatever Gemini says.
- **Flagged by code**: FlipShorts points it out to the reviewer and marks the card if nobody corrects it.
- **Fixed only if Gemini asks the question first**: the question is scripted. It proves that a question written before the search leads to the missing news, whatever the review says. It does not prove that Gemini would ask it.
- **Fixed only if Gemini finds it in the review**: the review is scripted. It proves that FlipShorts acts on a review that names the problem, not that Gemini would name it.
- **Not caught**: this version has no step that could catch it.
- **Kept**: a card without a known problem that no check changed or marked, with and without the scripted review.

Only a real run can show what Gemini does. Search results and cards come from the complete logs of [the first run](../run-logs/catch-me-up-since.txt) and [the second](../run-logs/catch-me-up-since-v1.9.1.txt). The lawsuit’s title and description were taken from [its page](https://www.technology.org/2026/11/17/california-sues-openai-ai-agents-hugging-face-attack-bonta/), because neither run found it.
`);
  console.log(`${tables.first}\n\n${tables.second}`);
} finally { rmSync(temporary, { recursive: true, force: true }); }

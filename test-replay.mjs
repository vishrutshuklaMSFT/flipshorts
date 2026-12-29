// The mistakes found by hand in two real runs, as tests. No key and no network. See replay/cases.mjs.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as checks from './FlipShorts/checks.js';
import * as followup from './FlipShorts/followup.js';
import { searchPrompt } from './FlipShorts/searches.js';
import { runWorkflow } from './FlipShorts/workflow.js';
import { cardFor, cases, lawsuit, replay, runs } from './replay/cases.mjs';

const current = { runWorkflow, ...followup, ...checks };
const alone = {}, reviewed = {};
for (const [name, run] of Object.entries(runs)) {
  alone[name] = await replay(current, run, 'blind');
  reviewed[name] = await replay(current, run, 'scripted');
  for (const { id, title, avoided, alone: byCode } of cases[name]) test(`${name} run, ${id}: ${title}`, () => assert(avoided(byCode ? alone[name] : reviewed[name])));
}

test('first run: code alone drops card 5 and flags card 6, and leaves the rest to Gemini', () => {
  const { cards, record, tests } = alone.first;
  assert.deepEqual([runs.first.cards.length, cards.length, cardFor(alone.first, runs.first.sources.S5)], [7, 6, undefined]);
  assert.deepEqual([Object.values(record.flagged), Object.values(record.cut)], [['July 2026'], []]);
  assert.deepEqual(tests, { source: 'Passed', newer: 'Passed', linked: 'Fixed', date: 'Fixed', repeat: 'Passed', claims: 'Passed', story: 'Passed', questions: 'Warning', earlier: 'Warning' });
  assert.equal(reviewed.first.cards.length, 7);
  assert.deepEqual([reviewed.first.record.corrected.claims.length, reviewed.first.tests.earlier], [2, 'Fixed']);
});

test('second run: the review that failed for real can no longer pass, and the cut-off sentences are marked', () => {
  const { cards, record, tests, queries } = alone.second;
  assert.deepEqual([tests.questions, tests.claims, queries.length], ['Warning', 'Warning', 3]);
  assert.deepEqual(Object.values(record.cut).sort(), ['discovering and exploiting', 'follow-on technical', 'long-lived auth']);
  assert.equal(cards.filter(({ problem }) => problem === 'cut').length, 3);
  assert.equal(cardFor(alone.second, runs.second.sources.S9).story, 'related', 'only a review can change the label');
  assert.deepEqual([reviewed.second.tests.claims, reviewed.second.cards.length], ['Fixed', 8]);
});

test('second run: a question written before the search survives a review that ignores it', async () => {
  const asked = await replay(current, runs.second, 'blind', true);
  assert.deepEqual([asked.queries.at(-1), asked.tests.questions], [lawsuit.search, 'Passed']);
  assert.deepEqual(asked.record.questions.map(({ question, late }) => [question, late]), [[lawsuit.question, true]]);
});

test('without a review, the cards stay and Gemini’s tests are not run', async () => {
  for (const [name, count] of [['first', 6], ['second', 5]]) {
    const { cards, tests: { claims, story, questions } } = await replay(current, runs[name], 'failed');
    assert.deepEqual([cards.length, claims, story, questions], [count, 'Not run', 'Not run', 'Not run']);
  }
});

test('no prompt mentions anything from this article', () => {
  const prompts = [searchPrompt, followup.timelinePrompt, ...[{}, { locked: false }, { again: true }].map(followup.reviewerPrompt)].join(' ');
  assert.doesNotMatch(prompts, /openai|hugging|california|lawsuit|legal|regulat|EIM1|swarm|exploit|tailscale|elastic|sandbox|benchmark/i);
});

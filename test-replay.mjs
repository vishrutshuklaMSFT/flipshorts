// The mistakes found by hand in three real runs, as tests. No key and no network. See replay/cases.mjs.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as checks from './FlipShorts/checks.js';
import * as followup from './FlipShorts/followup.js';
import { questionsPrompt, themePrompt } from './FlipShorts/searches.js';
import { runWorkflow } from './FlipShorts/workflow.js';
import { cardFor, cases, lawsuit, replay, runs } from './replay/cases.mjs';

const current = { runWorkflow, ...followup, ...checks };
const alone = {}, reviewed = {};
for (const [name, run] of Object.entries(runs)) {
  if (run.recheck) {
    // Gemini's own cards and reviews. Nothing is scripted.
    reviewed[name] = await replay(current, run, 'recorded');
    for (const { id, title, avoided } of cases[name]) test(`${name} run, ${id}: ${title}`, () => assert(avoided(reviewed[name])));
    continue;
  }
  alone[name] = await replay(current, run, 'blind');
  reviewed[name] = await replay(current, run, 'scripted');
  for (const { id, title, avoided, alone: byCode } of cases[name]) test(`${name} run, ${id}: ${title}`, () => assert(avoided(byCode ? alone[name] : reviewed[name])));
}

test('first run: code alone drops card 5 and flags card 6, and leaves the rest to Gemini', () => {
  const { cards, record, tests } = alone.first;
  assert.deepEqual([runs.first.cards.length, cards.length, cardFor(alone.first, runs.first.sources.S5)], [7, 6, undefined]);
  assert.deepEqual([Object.values(record.flagged), record.settled], [['July 2026'], []]);
  assert.deepEqual(tests, { source: 'Passed', newer: 'Passed', linked: 'Fixed', date: 'Fixed', repeat: 'Passed', claims: 'Passed', story: 'Passed', questions: 'Warning', earlier: 'Warning' });
  assert.equal(reviewed.first.cards.length, 7);
  assert.deepEqual([reviewed.first.record.settled.filter(({ how }) => how === 'corrected').length, reviewed.first.tests.earlier], [2, 'Fixed']);
});

test('second run: the review that failed for real can no longer pass, and cards that rest on half a sentence go', () => {
  const { cards, record, tests, queries } = alone.second;
  assert.deepEqual([tests.questions, tests.claims, queries.length], ['Warning', 'Fixed', 4], 'a question whose only card went is open again, and is searched');
  assert.deepEqual(record.settled.map(({ how, reasons, heading }) => [how, ...reasons, heading]), ['Tailscale Role in Hugging Face Breach', 'Elastic Defend Analysis', 'ExploitGym and Model Capabilities'].map((heading) => ['removed', 'cut', heading]));
  assert.deepEqual(cards.map(({ heading }) => heading), ['Workload Identity Federation Updates', 'Hugging Face Security Incident Overview']);
  assert.deepEqual([reviewed.second.tests.claims, reviewed.second.cards.length], ['Fixed', 8]);
});

test('third run: every card is confirmed, quotes its source or is gone', () => {
  const { cards, record, tests } = reviewed.third;
  assert.deepEqual(record.settled.map(({ id, how, reasons }) => [id, how, reasons.join('+')]), [['T2', 'removed', 'claims+story+incomplete'], ['T1', 'quoted', 'incomplete'], ['T3', 'corrected', 'claims+story'], ['T4', 'quoted', 'quote'],
    ['T5', 'removed', 'cut'], ['T6', 'removed', 'claims+incomplete'], ['T7', 'removed', 'quote'], ['T8', 'quoted', 'quote'], ['T9', 'quoted', 'quote']]);
  const card = (id) => cardFor(reviewed.third, runs.third.sources[id]);
  assert.equal(card('S4').copy, 'METR and Redwood Research published their account of July’s Hugging Face breach.');
  assert.match(card('S7').copy, /^A California complaint details how .+ other AI labs report too\.$/);
  assert(cards.every(({ copy }) => /\.$/.test(copy)));
  assert.deepEqual([record.questions.map(({ answeredBy }) => answeredBy), tests.questions, tests.claims], [['', 'T8', ''], 'Warning', 'Fixed']);
});

test('second run: a question written before the search survives a review that ignores it', async () => {
  const asked = await replay(current, runs.second, 'blind', true);
  assert(asked.queries.includes(lawsuit.search));
  const [first] = asked.record.questions;
  assert.deepEqual([first.question, first.late, cardFor(asked, lawsuit).id], [lawsuit.question, true, first.answeredBy]);
});

test('without a review, the cards that pass the code checks stay and Gemini’s tests are not run', async () => {
  for (const [name, count] of [['first', 6], ['second', 2]]) {
    const { cards, tests: { claims, story, questions } } = await replay(current, runs[name], 'failed');
    assert.deepEqual([cards.length, claims, story, questions], [count, 'Not run', 'Not run', 'Not run']);
  }
});

test('no prompt mentions anything from this article', () => {
  const prompts = [themePrompt, questionsPrompt, ...[{}, { pages: true }].map(followup.timelinePrompt), ...[{}, { locked: false }, { again: true }, { pages: true }].map(followup.reviewerPrompt)].join(' ');
  assert.doesNotMatch(prompts, /openai|hugging|california|lawsuit|legal|regulat|EIM1|swarm|exploit|tailscale|elastic|sandbox|benchmark/i);
});

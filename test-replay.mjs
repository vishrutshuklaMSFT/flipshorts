// The mistakes found by hand in four real runs, as tests. No key and no network. See replay/cases.mjs.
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
  if (!Object.keys(run.findings).length) {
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
  assert.deepEqual(tests, { source: 'Passed', newer: 'Passed', linked: 'Fixed', date: 'Fixed', repeat: 'Passed', event: 'Passed', fresh: 'Passed', claims: 'Passed', story: 'Passed', questions: 'Warning', missed: 'Passed', earlier: 'Warning' });
  assert.equal(reviewed.first.cards.length, 6);
  assert.deepEqual([reviewed.first.record.settled.filter(({ how }) => how === 'corrected').length, reviewed.first.tests.fresh, cardFor(reviewed.first, runs.first.sources.S6)], [2, 'Fixed', undefined], 'the July attack is not December news');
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
  assert.deepEqual(record.settled.map(({ id, how, reasons }) => [id, how, reasons.join('+')]), [['T2', 'removed', 'claims+story+incomplete'], ['T1', 'quoted', 'incomplete'], ['T3', 'corrected', 'claims+story'], ['T4', 'quoted', 'proof'],
    ['T5', 'removed', 'cut'], ['T6', 'removed', 'claims+incomplete'], ['T7', 'removed', 'proof'], ['T8', 'removed', 'distant']]);
  const card = (id) => cardFor(reviewed.third, runs.third.sources[id]);
  assert.equal(card('S4').copy, 'METR and Redwood Research published their account of July’s Hugging Face breach.');
  assert.match(card('S7').copy, /^A California complaint details how .+ other AI labs report too\.$/);
  assert(cards.every(({ copy }) => /\.$/.test(copy)));
  assert.deepEqual([record.questions.map(({ answeredBy }) => answeredBy), tests.questions, tests.claims], [['', '', ''], 'Warning', 'Fixed']);
  assert.deepEqual([cardFor(reviewed.third, runs.third.sources.S8), record.unmatched], [undefined, []], 'a card about price plans is not about this article, and no answer was lost');
});

test('fourth run: code alone stops the reworded searches, and a review that names the faults gets them fixed', async () => {
  // Gemini's real reviews approved every card. No code can tell that they were wrong, so with them only the searches change.
  const real = await replay(current, runs.fourth, 'recorded');
  assert.deepEqual([real.record.settled, real.cards.length, real.tests.claims, real.tests.event, real.queries.length], [[], 6, 'Passed', 'Passed', 4]);
  const { cards, record, tests } = reviewed.fourth;
  assert.deepEqual(record.settled.map(({ id, how, reasons }) => [id, how, reasons.join('+')]), [['T3', 'corrected', 'claims'], ['T2', 'corrected', 'claims+turned'], ['T4', 'removed', 'distant'], ['T6', 'corrected', 'claims+onesided']]);
  const lawsuitOnly = cardFor(reviewed.fourth, runs.fourth.sources.S13);
  assert.deepEqual([lawsuitOnly.heading, lawsuitOnly.copy, lawsuitOnly.headline, lawsuitOnly.story], [runs.fourth.sources.S13.title, '', true, 'same']);
  assert.deepEqual([cardFor(reviewed.fourth, runs.fourth.sources.S1), tests.missed, record.questions.map(({ answeredBy }) => answeredBy), cards.length], [undefined, 'Fixed', ['', '', 'T5'], 6], 'a malware campaign that has only the subject in common is left out');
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
  assert.doesNotMatch(prompts, /openai|hugging|california|lawsuit|legal|regulat|EIM1|swarm|exploit|tailscale|elastic|sandbox|benchmark|attorney|subpoena|\bsue|malware|artex|jfrog|revoke|wiki|fortune/i);
});

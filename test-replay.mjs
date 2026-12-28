// The mistakes found by hand in a real run, as tests. No key and no network. See replay/cases.mjs.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { testResults } from './FlipShorts/checks.js';
import * as followup from './FlipShorts/followup.js';
import { searchPrompt } from './FlipShorts/searches.js';
import { runWorkflow } from './FlipShorts/workflow.js';
import { cardFor, cases, realCards, replay } from './replay/cases.mjs';

const current = { runWorkflow, ...followup };
const reviewed = await replay(current, 'scripted');
const alone = await replay(current, 'blind');
const verdicts = ({ record, cards }) => Object.fromEntries(testResults(record, cards).map(({ id, result }) => [id, result]));

for (const { id, title, avoided } of cases) test(`${id}: ${title}`, () => assert(avoided(reviewed)));

test('code alone drops card 5 and flags card 6, and leaves the rest to Gemini', () => {
  assert.equal(realCards.length, 7);
  assert.deepEqual([alone.cards.length, cardFor(alone, 'S5')], [6, undefined]);
  assert.deepEqual(Object.values(alone.record.flagged), ['July 2026']);
  assert.deepEqual(verdicts(alone), { source: 'Passed', newer: 'Passed', linked: 'Fixed', date: 'Fixed', repeat: 'Passed', claims: 'Passed', story: 'Passed', questions: 'Passed', earlier: 'Warning' });
});

test('a review that finds the mistakes changes only the cards it names', () => {
  assert.equal(reviewed.cards.length, 7);
  assert.deepEqual(verdicts(reviewed), { source: 'Passed', newer: 'Passed', linked: 'Fixed', date: 'Fixed', repeat: 'Passed', claims: 'Fixed', story: 'Fixed', questions: 'Fixed', earlier: 'Fixed' });
  assert.deepEqual(reviewed.record.corrected.claims.length, 2);
});

test('without a review, the cards stay and Gemini’s tests are not run', async () => {
  const failed = await replay(current, 'failed');
  assert.equal(failed.cards.length, 6);
  const { claims, story, questions, earlier } = verdicts(failed);
  assert.deepEqual([claims, story, questions, earlier], ['Not run', 'Not run', 'Not run', 'Warning']);
});

test('no prompt mentions anything from this article', () => {
  const prompts = [searchPrompt, followup.timelinePrompt, followup.reviewPrompt(true), followup.recheckPrompt(true)].join(' ');
  assert.doesNotMatch(prompts, /openai|hugging|california|lawsuit|legal|regulat|EIM1|swarm|exploit/i);
});

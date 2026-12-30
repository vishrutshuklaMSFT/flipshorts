import { formatCost, usageFields } from './diagnostics.js';
import { codeBlock, formatJsonSource } from './json-display.js';
import { add, seconds } from './messages.js';

export const stepKinds = {
  model: ['Model call', 'A request to Gemini or its answer'],
  thinking: ['Thinking', 'Gemini’s summary of its thinking, not the full thinking'],
  'tool-call': ['Tool call', 'An action Gemini asked for'],
  'tool-result': ['Tool result', 'What that action returned'],
  search: ['Web search', 'TinyFish network traffic'],
  plugin: ['Plugin', 'FlipShorts’ own code'],
  error: ['Error', 'A step that failed']
};
const recordLimit = 200;
const noSummary = 'Gemini sent no thinking summary for this call.';
export const notesOff = 'Thinking summaries were not requested for this run. To get them, turn on Show Gemini’s notes in Settings.';

export function pill(parent, kind) {
  const label = add(parent, 'span', stepKinds[kind][0], 'step-pill');
  label.dataset.kind = kind;
  return label;
}

export function legend(parent) {
  const details = add(parent, 'details', '', 'step-legend');
  add(details, 'summary', 'What the labels mean');
  const list = add(details, 'dl');
  for (const [kind, [, meaning]] of Object.entries(stepKinds)) {
    pill(add(list, 'dt'), kind);
    add(list, 'dd', meaning);
  }
}

function thinkingText({ summary, cut, thinkingTokens }) {
  return [summary || noSummary, cut ? '[Cut at 20,000 characters.]' : '',
    Number.isInteger(thinkingTokens) ? `Thinking tokens: ${thinkingTokens.toLocaleString('en-US')}` : 'Thinking tokens: not reported'].filter(Boolean).join('\n\n');
}

// What a step holds, as shown on screen and in the text export.
function contents({ kind, stage, data }) {
  if (kind === 'thinking') return { text: thinkingText(data), json: false };
  if (stage === 'draft') return { text: formatJsonSource(data.text) ?? data.text, json: true };
  return { text: JSON.stringify(data, null, 2), json: true };
}

// The steps of one run, grouped by turn. Repeated drafts of one answer share a step.
export function createSteps(parent) {
  const list = add(parent, 'div', '', 'steps');
  let events, steps, dropped, openAll;
  const queue = [];
  let working = false;
  // Coloring waits its turn, so opening every step of a long run does not freeze the panel.
  function work() {
    const end = performance.now() + 10;
    while (queue.length && performance.now() < end) queue.shift()();
    if (queue.length) requestAnimationFrame(work);
    else working = false;
  }
  function color(step) {
    if (step.colored || step.live || !step.entry.open) return;
    step.colored = true;
    queue.push(() => { if (step.entry.isConnected) step.block.show(step.content.text, step.content.json); });
    if (!working) {
      working = true;
      requestAnimationFrame(work);
    }
  }
  function fill(step) {
    step.content = contents(step.event);
    step.colored = false;
    step.block.show(step.content.text, false);
    color(step);
  }
  function settle(step) {
    if (!step?.live) return;
    step.live = false;
    fill(step);
  }
  const drafts = ({ times }) => `${times.length} ${times.length === 1 ? 'update' : 'updates'}, +${seconds(times[0])} to +${seconds(times.at(-1))}`;
  function clear() {
    list.replaceChildren();
    events = [];
    steps = [];
    dropped = 0;
    queue.length = 0;
  }
  clear();
  return {
    get events() { return events; },
    get steps() { return steps; },
    get dropped() { return dropped; },
    clear,
    add(event) {
      const last = steps.at(-1);
      // The end of the run is always kept, so a long trace still shows how it finished.
      if (events.length >= recordLimit && event.stage !== 'outcome') {
        dropped++;
        return;
      }
      events.push(event);
      if (event.stage === 'draft' && last?.event.stage === 'draft' && last.event.title === event.title) {
        last.event = event;
        last.times.push(event.ms);
        last.count.textContent = ` · ${drafts(last)}`;
        last.members.push(event);
        if (last.entry.open) fill(last);
        return;
      }
      settle(last);
      let group = list.lastElementChild;
      if (group?.dataset.group !== event.group) {
        group = add(list, 'section', '', 'step-group');
        group.dataset.group = event.group;
        add(group, 'h2', event.group);
      }
      const entry = add(group, 'details', '', 'options step');
      entry.dataset.kind = event.kind;
      const summary = add(entry, 'summary');
      pill(summary, event.kind);
      const line = add(summary, 'span', '', 'step-line');
      add(line, 'span', event.early ? 'before the run' : `+${seconds(event.ms)}`, 'step-time');
      add(line, 'span', ` ${event.actor} · `, 'step-actor');
      add(line, 'strong', event.title);
      const count = add(line, 'span', '', 'step-count');
      const type = event.kind === 'tool-call' || event.kind === 'tool-result' ? `${stepKinds[event.kind][0]} ` : '';
      const block = codeBlock(entry, `${type}${event.title}${/JSON|summary/.test(event.title) ? '' : ' JSON'}`);
      const step = { event, entry, block, count, times: [event.ms], members: [event], live: event.stage === 'draft' };
      steps.push(step);
      if (step.live) count.textContent = ` · ${drafts(step)}`;
      entry.addEventListener('toggle', () => (step.live ? entry.open && fill(step) : color(step)));
      fill(step);
      if (openAll !== undefined) entry.open = openAll;
    },
    finish() { settle(steps.at(-1)); },
    // The step that shows a recorded event, for highlighting it during replay.
    entryFor(event) { return steps.find(({ members }) => members.includes(event))?.entry; },
    setAll(open) {
      openAll = open;
      for (const { entry } of steps) entry.open = open;
    },
    export() {
      return steps.map(({ event, times }, i) => {
        const { text } = contents(event);
        if (event.stage !== 'draft') return { ...event, text };
        // The same turn can fail and be asked again, so only what comes next in it counts.
        const next = steps.slice(i + 1).find(({ event: { stage, kind, group } }) => group === event.group && (stage === 'response' || kind === 'error'))?.event;
        const answered = next?.stage === 'response';
        return { ...event, note: `Streamed drafts: ${drafts({ times })}. ${answered ? 'The full response follows.' : next?.stage === 'retry' ? 'The answer was interrupted, and this draft was discarded.' : 'No full response arrived. This is the last draft.'}`,
          text: answered ? '' : text };
      });
    }
  };
}

const version = () => globalThis.chrome?.runtime?.getManifest?.().version ?? 'unknown';
const rule = (mark) => mark.repeat(72);

// How long a reader waited, on one line. What did not happen in this run is left out.
export const timesLine = ({ first, ready, background } = {}) => [first && `First card in ${seconds(first.ms)}`, ready && `Cards ready in ${seconds(ready.ms)}${ready.waited > 0 ? ', without the countdown' : ''}`, background && `${seconds(background)} more in the background`].filter(Boolean).join(' · ');

// The whole run as plain text, holding the same redacted content as the screen.
export function runText({ tab, title, url, model, started, duration, usage, cost, outcome, notes, steps, dropped = 0, waited = 0, tests = '', retries, pages = '', times: { first, ready, background } = {}, busy = false }) {
  const counts = Object.entries(usageFields).flatMap(([key, label]) => Number.isInteger(usage?.[key]) ? [`${label} ${usage[key].toLocaleString('en-US')}`] : []);
  const reached = (moment) => `${seconds(moment.ms)}${moment.waited > 0 ? ` (not counting ${seconds(moment.waited)} waiting for you, such as the countdown)` : ''}`;
  const head = ['FLIPSHORTS RUN HISTORY', '', `FlipShorts version: ${version()}`,
    `Tab: ${tab}`, `Article: ${title}`, `URL: ${url}`, `Model: ${model ?? 'Not reached'}`,
    `Started: ${new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'long' }).format(started)}`,
    ...(first ? [`First card in ${reached(first)}`] : []), ...(ready ? [`Cards ready in ${reached(ready)}`] : []), ...(background ? [`In the background after that: ${seconds(background)}`] : []),
    `Duration: ${Number.isFinite(duration) ? seconds(duration) : 'In progress'}${busy ? ' so far, with work still going on in the background' : background ? ' in total, including the background work' : ''}${waited > 0 ? ` (not counting ${seconds(waited)} waiting for you)` : ''}`,
    ...(retries ? [`Retries: ${retries}`] : []),
    ...(pages ? [`Source pages: ${pages}`] : []),
    `Tokens: ${counts.length ? counts.join(', ') : 'Not reported'}`,
    `Estimated cost: ${Number.isFinite(cost) ? `${formatCost(cost)} (Standard list price, not an actual charge)` : 'Unavailable'}`,
    `Outcome: ${outcome || 'In progress'}`,
    ...(notes ? [] : [notesOff]), ...(tests ? ['', tests] : [])];
  const body = steps.flatMap(({ kind, actor, title: name, ms, early, note, text }, i) => ['', rule('='),
    `STEP ${i + 1} of ${steps.length} | ${stepKinds[kind][0].toUpperCase()} | ${actor} | ${early ? 'before the run' : `+${seconds(ms)}`} | ${name}`, rule('-'),
    ...[note, text].filter(Boolean)]);
  const tail = dropped ? ['', rule('='), `${dropped} later ${dropped === 1 ? 'step was' : 'steps were'} not recorded. FlipShorts keeps the first ${recordLimit} events of a run and its end.`] : [];
  return [...head, ...body, ...tail, ''].join('\n');
}

export function addUsage(total, usage) {
  if (!usage) return total;
  const sum = { ...total };
  for (const key of Object.keys(usageFields)) if (Number.isInteger(usage[key])) sum[key] = (sum[key] ?? 0) + usage[key];
  return sum;
}

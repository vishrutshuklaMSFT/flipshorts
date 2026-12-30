import { answerLimit, requestCaptureLimit, requestSchema, validationRules } from './contract.js';
import { formatCost, pricingPage, usageFields, usagePage } from './diagnostics.js';
import { copyText } from './clipboard.js';
import { codeBlock, formatJsonSource, formattedJsonNote, rawJsonNote } from './json-display.js';
import { add, seconds, showMessage } from './messages.js';
import { addUsage, legend, notesOff, pill, runText, stepKinds } from './steps.js';

const $ = (id) => document.getElementById(id);
const elapsed = (value) => value == null ? 'Not reached' : seconds(value);
const checkNames = {
  terminal: 'Stream completion', parse: 'Full JSON parse', incremental: 'Streaming and preview checks',
  schema: 'Provider schema', local: 'Additional deck and language rules'
};
const checkStates = {
  Passed: ['✓', 'Pass', 'pass'],
  Failed: ['×', 'Fail', 'fail'],
  Skipped: ['–', 'Skipped', 'skipped'],
  'Not verified': ['!', 'Unverified', 'unverified'],
  'Not completed': ['–', 'Incomplete', 'skipped'],
  Pending: ['…', 'Pending', 'pending']
};

function showCheck(item, outcome = 'Pending') {
  const [label, detail] = outcome.split(' — ', 2);
  const [icon, name, status] = checkStates[label] ?? checkStates.Pending;
  item.badge.dataset.status = status;
  item.icon.textContent = icon;
  item.label.textContent = name;
  item.detail.textContent = detail ?? '';
  item.detail.hidden = !detail;
}

function addStep(parent, kind, actor, title, className = '') {
  const details = add(parent, 'details', '', `options step ${className}`.trim());
  const summary = add(details, 'summary');
  const label = pill(summary, kind);
  const line = add(summary, 'span', '', 'step-line');
  add(line, 'span', `${actor} · `, 'step-actor');
  add(line, 'strong', title);
  details.dataset.kind = kind;
  return { details, setKind(value) {
    details.dataset.kind = label.dataset.kind = value;
    label.textContent = stepKinds[value][0];
  } };
}

function showAnswer(item) {
  const showingRaw = item.rawMode || item.formatted === undefined;
  item.mode.hidden = item.formatted === undefined;
  item.mode.setAttribute('aria-pressed', String(showingRaw));
  item.answer.show((showingRaw ? item.captureText : item.formatted) ?? '', item.complete);
  item.answerNote.textContent = item.formatHint || (showingRaw ? rawJsonNote : formattedJsonNote);
}

function createPromptView(section, attempt, simulated) {
  const { details } = addStep(section, simulated ? 'plugin' : 'model', simulated ? 'FlipShorts' : 'Gemini',
    simulated ? 'Prompt used by local simulation' : 'Prompt sent to Gemini', 'debug-prompt');
  const status = add(details, 'p', 'Request body not dispatched yet.', 'hint debug-prompt-status');
  const content = add(details, 'div', '', 'debug-prompt-content');
  content.hidden = true;
  const mode = add(content, 'button', 'Request JSON', 'json-mode');
  mode.type = 'button';
  mode.setAttribute('aria-pressed', 'false');
  const note = add(content, 'p', simulated ? 'Request JSON includes the fictional fixture text. No API key or headers are shown.'
    : 'Request JSON includes the full extracted article. The API key and headers are not shown.', 'hint');
  note.id = `request-note-${attempt}`;
  mode.setAttribute('aria-describedby', note.id);
  const readable = add(content, 'section', '', 'debug-prompt-readable');
  readable.id = `prompt-readable-${attempt}`;
  add(readable, 'h3', 'Prompt', 'debug-prompt-heading');
  const language = add(readable, 'p', '', 'hint debug-prompt-language');
  const sourceTitle = add(readable, 'p', '', 'hint debug-prompt-title');
  const system = add(readable, 'pre', '', 'debug-raw debug-prompt-system');
  system.tabIndex = 0;
  system.setAttribute('aria-label', 'System instructions');
  const article = add(readable, 'details', '', 'debug-prompt-article');
  add(article, 'summary', simulated ? 'Fixture source text' : 'Extracted article text');
  const prose = add(article, 'pre', '', 'debug-raw debug-prompt-prose');
  prose.tabIndex = 0;
  const block = codeBlock(content, `attempt ${attempt} request JSON`, 'debug-request-json');
  const json = block.box;
  json.id = `request-json-${attempt}`;
  json.hidden = true;
  block.pre.setAttribute('aria-label', 'Formatted request JSON');
  mode.setAttribute('aria-controls', `${readable.id} ${json.id}`);
  let body, launched = false, source;
  function showPrompt() {
    if (!details.open || typeof body !== 'string' || source) return;
    const request = JSON.parse(body);
    source = JSON.parse(request.contents[0].parts[0].text);
    language.textContent = `Output language: ${source.outputLanguage}`;
    sourceTitle.textContent = `Article title: ${source.title}`;
    system.textContent = request.systemInstruction.parts[0].text;
  }
  details.addEventListener('toggle', showPrompt);
  article.addEventListener('toggle', () => { prose.textContent = article.open ? source?.text ?? '' : ''; });
  mode.addEventListener('click', () => {
    const showJson = json.hidden;
    mode.setAttribute('aria-pressed', String(showJson));
    readable.hidden = showJson;
    json.hidden = !showJson;
    block.show(showJson ? formatJsonSource(body) ?? body : '');
    block.pre.scrollTo(0, 0);
  });
  return {
    details,
    get launched() { return launched; },
    get text() { return typeof body === 'string' ? formatJsonSource(body) ?? body : 'The request body exceeds the debug capture limit.'; },
    capture(value) {
      if (launched || (value !== null && (typeof value !== 'string' || value.length > requestCaptureLimit))) return;
      launched = true;
      body = value;
      status.textContent = simulated ? 'Local simulation only. Nothing was sent to Gemini.'
        : 'Passed to Chrome for dispatch. Provider receipt is not confirmed here.';
      if (body === null) status.textContent += ' The body exceeds the debug capture limit.';
      else content.hidden = false;
      showPrompt();
    },
    finish() {
      if (!launched) status.textContent = simulated ? 'The local fixture did not run. Nothing was sent to Gemini.'
        : 'No request body was dispatched for this attempt.';
    }
  };
}

// Shorts keeps its own run here. The other tabs hand over theirs through `other`, which is empty while Shorts is selected.
export function createDebugView({ simulateFailure, beforeOpen, afterClose, article, other }) {
  const panel = $('debug-panel');
  const bar = $('debug-bar');
  const reader = $('reader-body');
  const trigger = $('debug-toggle');
  const simulate = $('debug-simulate');
  const reports = new Map();
  let simulated, active, started, startedAt, duration, outcome, model, notes, readerScroll = 0, revealError = false, openAll, tab = '', copyTimer;
  const panelScroll = new Map();
  const schema = codeBlock($('debug-schema-slot'), 'Gemini response JSON Schema');
  schema.pre.id = 'debug-schema';
  schema.show(JSON.stringify(requestSchema, null, 2));
  $('debug-pricing').href = pricingPage;
  $('debug-usage').href = usagePage;
  showMessage($('debug-about'), 'info', 'Shows the latest run only. Output stays in this reader’s memory and may contain information from the article.');
  showMessage($('debug-status'), 'info', 'No run yet.');
  legend($('debug-legend'));

  function tally() {
    const costs = [...reports.values()].map(({ cost }) => cost);
    const cost = simulated ? 'Not applicable (simulation)' : active ? 'Pending' : costs.length && costs.every(Number.isFinite)
      ? formatCost(costs.reduce((total, value) => total + value, 0)) : 'Unavailable';
    if (active) showMessage($('debug-total'), 'progress', 'Total elapsed: In progress');
    else showMessage($('debug-total'), 'detail', `Total elapsed: ${elapsed(duration)} · Combined estimate: ${cost}`, { icon: 'time' });
  }

  function createAttempt(attempt) {
    const section = add($('debug-attempts'), 'section', '', 'debug-attempt');
    section.dataset.attempt = attempt;
    add(section, 'h2', `Attempt ${attempt}${simulated ? ' · Simulated' : ''}`);
    const timing = add(section, 'p', '', 'debug-timing');
    const usage = add(section, 'p', '', 'debug-tokens');
    const price = add(section, 'p', '', 'debug-cost');
    const rate = add(section, 'p', '', 'hint');
    const retry = add(section, 'p', '', 'debug-retry');
    retry.hidden = true;
    const prompt = createPromptView(section, attempt, simulated);
    const thinking = addStep(section, 'thinking', 'Gemini', 'Thinking summary', 'debug-thinking');
    thinking.details.hidden = true;
    const thought = codeBlock(thinking.details, `attempt ${attempt} thinking summary`);
    const { details: output } = addStep(section, simulated ? 'plugin' : 'model', simulated ? 'FlipShorts' : 'Gemini', simulated ? 'Full fixture answer' : 'Full model answer');
    const checked = addStep(section, 'plugin', 'FlipShorts', 'Validation rules and results');
    const validation = checked.details;
    validation.open = true;
    const results = Object.fromEntries(Object.entries(checkNames).map(([key, label]) => {
      const item = add(validation, 'div', '', 'debug-check');
      const header = add(item, 'div', '', 'debug-check-header');
      add(header, 'strong', label);
      const badge = add(header, 'span', '', 'debug-badge');
      const icon = add(badge, 'span', '');
      icon.setAttribute('aria-hidden', 'true');
      const result = { badge, icon, label: add(badge, 'span', ''), detail: add(item, 'p', '', 'debug-result') };
      showCheck(result);
      return [key, result];
    }));
    const rulebook = add(validation, 'details', '', 'debug-rulebook');
    add(rulebook, 'summary', 'What these checks validate');
    for (const [key, label] of Object.entries(checkNames)) {
      const rule = add(rulebook, 'p', '', 'hint');
      add(rule, 'strong', `${label}: `);
      rule.append(validationRules[key]);
    }
    const captureStatus = add(output, 'p', '', 'hint debug-capture');
    const controls = add(output, 'div', '', 'json-view-options');
    const answerNote = add(controls, 'p', '', 'hint debug-answer-note');
    const mode = add(controls, 'button', 'Raw JSON', 'json-mode debug-answer-mode');
    mode.type = 'button';
    mode.setAttribute('aria-label', `Raw JSON for attempt ${attempt}`);
    const answer = codeBlock(output, `attempt ${attempt} answer JSON`, 'debug-answer');
    answer.pre.id = `debug-answer-${attempt}`;
    answer.pre.setAttribute('aria-label', `Answer text, attempt ${attempt}`);
    mode.setAttribute('aria-controls', answer.pre.id);
    const item = { timing, usage, price, rate, retry, prompt, thinking, thought, checked, answer, captureStatus, answerNote, mode, results, cost: null,
      steps: [prompt.details, thinking.details, output, validation], at: performance.now() - started };
    if (openAll !== undefined) for (const step of item.steps) step.open = openAll;
    mode.addEventListener('click', () => {
      item.rawMode = !item.rawMode;
      showAnswer(item);
      answer.pre.scrollTo(0, 0);
    });
    reports.set(attempt, item);
    return item;
  }

  function thinkingText({ summary, cut, tokens }) {
    return [summary?.trim() || (active ? 'Waiting for Gemini…' : 'Gemini sent no thinking summary for this call.'), cut ? '[Cut at 20,000 characters.]' : '',
      Number.isInteger(tokens) ? `Thinking tokens: ${tokens.toLocaleString('en-US')}` : active ? '' : 'Thinking tokens: not reported'].filter(Boolean).join('\n\n');
  }
  function showThinking(item) {
    item.thinking.details.hidden = !notes || simulated || !item.prompt.launched;
    if (!item.thinking.details.hidden) item.thought.show(thinkingText(item), false);
  }

  function shortsRun() {
    if (startedAt === undefined) return null;
    const steps = [];
    let usage = {}, cost = 0;
    for (const [attempt, item] of reports) {
      const { report, prompt } = item;
      const actor = simulated ? 'FlipShorts' : 'Gemini';
      const kind = simulated ? 'plugin' : 'model';
      const end = item.at + (report?.elapsedMs ?? 0);
      usage = addUsage(usage, report?.usage);
      cost = Number.isFinite(cost) && Number.isFinite(report?.cost) ? cost + report.cost : NaN;
      if (prompt.launched) steps.push({ kind, actor, title: `Attempt ${attempt} · Request JSON`, ms: item.at, text: prompt.text,
        note: item.retry.hidden ? '' : item.retry.textContent });
      if (!item.thinking.details.hidden) steps.push({ kind: 'thinking', actor, title: `Attempt ${attempt} · Thinking summary`, ms: end, text: thinkingText(item) });
      if (report) steps.push({ kind, actor, title: `Attempt ${attempt} · Response and metrics`, ms: end,
        note: [item.timing, item.usage, item.price, item.captureStatus].map(({ textContent }) => textContent).filter(Boolean).join('\n'), text: item.formatted ?? item.captureText ?? '' });
      const checks = Object.entries(item.results).map(([key, { label, detail }]) => `${checkNames[key]}: ${label.textContent}${detail.textContent ? ` (${detail.textContent})` : ''}`);
      steps.push({ kind: item.checked.details.dataset.kind, actor: 'FlipShorts', title: `Attempt ${attempt} · Validation`, ms: end, text: checks.join('\n') });
    }
    if (outcome) steps.push({ kind: outcome.kind === 'error' ? 'error' : 'plugin', actor: 'FlipShorts', title: 'Run ended', ms: duration, text: outcome.text });
    return runText({ tab: 'Shorts please!', title: simulated ? 'Local test fixture' : article()?.title, url: simulated ? 'None (local simulation)' : article()?.source,
      model: simulated ? 'None (local simulation)' : model, started: startedAt, duration, usage, cost: simulated ? NaN : cost, outcome: outcome?.text, notes: notes || simulated, steps });
  }

  async function copyRun() {
    const text = (other() ?? { text: shortsRun }).text();
    const box = $('debug-copy-box');
    box.hidden = true;
    const report = (kind, message) => {
      clearTimeout(copyTimer);
      showMessage($('debug-copy-note'), kind, message);
      if (kind !== 'error') copyTimer = setTimeout(() => showMessage($('debug-copy-note'), 'info'), 2500);
    };
    if (!text) {
      report('info', 'There’s no run to copy yet.');
      return;
    }
    if (await copyText(text)) {
      report('detail', 'Full run copied.');
      return;
    }
    report('error', 'Chrome blocked copying here. The full run is below: press Ctrl+C to copy the selected text.');
    box.hidden = false;
    box.value = text;
    panel.scrollTop = 0;
    box.focus();
    box.select();
  }
  function setAll(open) {
    const steps = other();
    if (steps) steps.setAll(open);
    else {
      openAll = open;
      for (const item of reports.values()) for (const step of item.steps) step.open = open;
    }
  }

  function toggleView() {
    const opening = panel.hidden;
    if (opening) {
      beforeOpen();
      readerScroll = reader.scrollTop;
    }
    else panelScroll.set(tab, panel.scrollTop);
    panel.hidden = bar.hidden = !opening;
    reader.hidden = opening;
    if (opening) panel.scrollTop = panelScroll.get(tab) ?? 0;
    trigger.setAttribute('aria-pressed', String(opening));
    trigger.setAttribute('aria-label', opening ? 'Close debug' : 'Open debug');
    trigger.title = opening ? 'Close debug' : 'Open debug';
    showMessage($('debug-copy-note'), 'info');
    $('debug-copy-box').hidden = true;
    if (opening) {
      $('debug-heading').focus({ preventScroll: true });
      return;
    }
    reader.scrollTop = readerScroll;
    afterClose();
    if (revealError && !$('request-status').hidden) $('request-status').focus();
    else trigger.focus({ preventScroll: true });
    revealError = false;
  }
  trigger.addEventListener('click', toggleView);
  $('debug-back').addEventListener('click', toggleView);
  $('debug-expand').addEventListener('click', () => setAll(true));
  $('debug-collapse').addEventListener('click', () => setAll(false));
  $('debug-copy').addEventListener('click', copyRun);
  simulate.addEventListener('click', simulateFailure);

  return {
    get open() { return !panel.hidden; },
    // Where the reader is, or will return to when Debug closes.
    get readerScroll() { return panel.hidden ? reader.scrollTop : readerScroll; },
    set readerScroll(value) {
      if (panel.hidden) reader.scrollTop = value;
      else readerScroll = value;
    },
    // Called before a tab's Debug content is swapped in, and again after it to restore that tab's place.
    showTab(name) {
      if (name === tab) {
        panel.scrollTop = panelScroll.get(tab) ?? 0;
        return;
      }
      if (!panel.hidden) panelScroll.set(tab, panel.scrollTop);
      tab = name;
      $('debug-tab').textContent = name;
      showMessage($('debug-copy-note'), 'info');
      $('debug-copy-box').hidden = true;
    },
    settings(event) {
      if (!active) return;
      ({ model, notes } = event);
      showMessage($('debug-notes'), 'info', notes || simulated ? '' : notesOff);
    },
    thinking(attempt, { text, cut }) {
      const item = reports.get(attempt);
      if (!active || !item) return;
      Object.assign(item, { summary: text, cut });
      showThinking(item);
    },
    start(isSimulated) {
      simulated = isSimulated;
      active = true;
      started = performance.now();
      startedAt = new Date();
      duration = outcome = model = undefined;
      notes = false;
      revealError = false;
      reports.clear();
      $('debug-attempts').replaceChildren();
      showMessage($('debug-notes'), 'info');
      showMessage($('debug-status'), 'progress', simulated ? 'Running local simulation…' : 'Request in progress…');
      simulate.disabled = true;
      $('cancel-debug').hidden = false;
      tally();
    },
    beginAttempt(attempt) {
      if (active && !reports.has(attempt)) createAttempt(attempt);
    },
    request(attempt, body) {
      const item = active && reports.get(attempt);
      if (!item) return;
      item.at = performance.now() - started;
      item.prompt.capture(body);
      showThinking(item);
    },
    report(attempt, report) {
      if (!active || report.simulated !== simulated || typeof report.capture?.text !== 'string' ||
          report.capture.text.length > answerLimit || !report.checks) return;
      const item = reports.get(attempt) ?? createAttempt(attempt);
      item.cost = report.cost;
      item.report = report;
      showMessage(item.timing, 'detail', `${report.model ?? 'Local fixture'} · Elapsed: ${report.elapsedMs == null ? 'In progress' : elapsed(report.elapsedMs)} · Response headers: ${elapsed(report.responseMs)} · First draft: ${elapsed(report.firstDraftMs)} · First card: ${elapsed(report.firstCardMs)}`, { icon: 'time' });
      const counts = Object.entries(usageFields).flatMap(([key, label]) => Number.isInteger(report.usage?.[key])
        ? [`${label}: ${report.usage[key].toLocaleString()}`] : []);
      showMessage(item.usage, 'detail', simulated ? 'Gemini token usage: Not applicable (simulation)'
        : counts.length ? `Gemini tokens${report.usageFinal ? '' : ' (not final)'} · ${counts.join(' · ')}` : 'Gemini token usage: Not reported', { icon: 'count' });
      showMessage(item.price, 'detail', `Attempt estimate: ${simulated ? 'Not applicable (simulation)' : report.elapsedMs == null ? 'Pending'
        : Number.isFinite(report.cost) ? formatCost(report.cost) : 'Unavailable'}`, { icon: 'cost' });
      item.tokens = report.usage?.thoughtsTokenCount;
      showThinking(item);
      item.rate.hidden = !report.rates;
      if (report.rates) {
        const usd = (value) => `$${(value / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
        const { input, cached, output } = report.rates;
        item.rate.textContent = `USD per 1M tokens: ${usd(input)} standard input, ${usd(cached)} cached input, ${usd(output)} answer and thinking.`;
      }
      showMessage(item.retry, 'notice', report.retry ? `Retry instruction${simulated ? ' (local fixture only)' : item.prompt.launched
        ? ' included in request' : ' (not dispatched)'}: ${report.retry}` : report.retryNote ?? '', { icon: 'wait' });
      item.retry.hidden = !report.retry && !report.retryNote;
      if (report.retryNote) showMessage($('debug-status'), 'notice', 'Retrying the same Gemini request after HTTP 503…', { icon: 'wait' });
      for (const [key, element] of Object.entries(item.results)) {
        showCheck(element, report.checks[key]);
      }
      item.checked.setKind(Object.values(item.results).some(({ badge }) => badge.dataset.status === 'fail') ? 'error' : 'plugin');
      const { text, truncated } = report.capture;
      const complete = report.complete && !truncated;
      item.captureStatus.textContent = truncated ? `Capture truncated at ${answerLimit.toLocaleString()} UTF-16 code units.`
        : complete ? 'Complete capture of the non-thought answer.'
          : `${report.elapsedMs == null ? 'Capture in progress' : 'Incomplete capture'}${text ? '.' : ' — no answer text received.'}`;
      if (text !== item.captureText || complete !== item.complete) {
        item.formatted = complete ? formatJsonSource(text) : undefined;
        item.captureText = text;
        item.complete = complete;
      }
      item.formatHint = complete
        ? item.formatted === undefined ? 'Formatting unavailable: the answer is not valid JSON. Showing original text.' : ''
        : text ? 'Formatting unavailable until the full answer is captured. Showing original text so far.'
          : 'Formatting unavailable: no answer text captured.';
      if (!complete && text && (truncated || report.elapsedMs != null)) {
        item.formatHint = 'Formatting unavailable: the capture is incomplete. Showing original captured text.';
      }
      showAnswer(item);
    },
    retryWait() {
      if (active) showMessage($('debug-status'), 'notice', 'Gemini returned HTTP 503 before streaming. Waiting briefly before one retry…', { icon: 'wait' });
    },
    finish(message, kind) {
      if (!active) return;
      const succeeded = kind === 'detail';
      active = false;
      duration = performance.now() - started;
      revealError = !panel.hidden && !succeeded;
      for (const item of reports.values()) {
        item.prompt.finish();
        for (const node of Object.values(item.results)) {
          if (node.badge.dataset.status === 'pending') showCheck(node, 'Not completed — the connection closed before reporting this check.');
        }
        if (item.captureStatus.textContent.startsWith('Capture in progress')) {
          item.captureStatus.textContent = 'Incomplete capture — the connection closed early.';
          item.formatHint = item.captureText ? 'Formatting unavailable: the capture is incomplete. Showing original captured text.'
            : 'Formatting unavailable: no answer text captured.';
          showAnswer(item);
        }
        if (item.price.textContent.endsWith('Pending')) showMessage(item.price, 'detail', 'Attempt estimate: Unavailable', { icon: 'cost' });
        showThinking(item);
      }
      outcome = { kind, text: succeeded ? 'Verified — the completed edition passed all checks.'
        : `${simulated ? 'Simulated failure — ' : ''}${message}${reports.size ? '' : ' No validation ran.'}` };
      showMessage($('debug-status'), kind, outcome.text);
      simulate.disabled = false;
      $('cancel-debug').hidden = true;
      tally();
    }
  };
}

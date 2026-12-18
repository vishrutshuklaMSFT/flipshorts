import { answerLimit, requestCaptureLimit, responseSchema, validationRules } from './contract.js';
import { formatCost, pricingPage, usageFields, usagePage } from './diagnostics.js';
import { formatJsonSource, formattedJsonNote, rawJsonNote } from './json-display.js';

const $ = (id) => document.getElementById(id);
const milliseconds = (value) => value == null ? 'Not reached' : `${Math.round(value).toLocaleString()} ms`;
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

function add(parent, tag, text, css) {
  const element = document.createElement(tag);
  element.textContent = text;
  if (css) element.className = css;
  parent.append(element);
  return element;
}

function showAnswer(item) {
  const showingRaw = item.rawMode || item.formatted === undefined;
  item.mode.hidden = item.formatted === undefined;
  item.mode.setAttribute('aria-pressed', String(showingRaw));
  item.answer.textContent = showingRaw ? item.captureText : item.formatted;
  item.answerNote.textContent = item.formatHint || (showingRaw ? rawJsonNote : formattedJsonNote);
}

function createPromptView(section, attempt, simulated) {
  const details = add(section, 'details', '', 'options debug-prompt');
  add(details, 'summary', simulated ? 'Prompt used by local simulation' : 'Prompt sent to Gemini');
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
  const json = add(content, 'pre', '', 'debug-raw debug-request-json');
  json.id = `request-json-${attempt}`;
  json.hidden = true;
  json.tabIndex = 0;
  json.setAttribute('aria-label', 'Formatted request JSON');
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
    json.textContent = showJson ? formatJsonSource(body) ?? body : '';
    json.scrollTo(0, 0);
  });
  return {
    get launched() { return launched; },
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

export function createDebugView(simulateFailure, beforeOpen) {
  const panel = $('debug-panel');
  const reader = $('reader-body');
  const trigger = $('debug-toggle');
  const menu = $('debug-menu');
  const switchView = $('debug-switch');
  const simulate = $('debug-simulate');
  const reports = new Map();
  let simulated, active, started, readerScroll = 0, debugScroll = 0, revealError = false;
  $('debug-schema').textContent = JSON.stringify(responseSchema, null, 2);
  $('debug-pricing').href = pricingPage;
  $('debug-usage').href = usagePage;

  function tally() {
    const costs = [...reports.values()].map(({ cost }) => cost);
    const cost = simulated ? 'Not applicable (simulation)' : active ? 'Pending' : costs.length && costs.every(Number.isFinite)
      ? formatCost(costs.reduce((total, value) => total + value, 0)) : 'Unavailable';
    $('debug-total').textContent = active ? 'Total elapsed: In progress'
      : `Total elapsed: ${milliseconds(performance.now() - started)} · Combined estimate: ${cost}`;
  }

  function createAttempt(attempt) {
    const section = add($('debug-attempts'), 'section', '', 'debug-attempt');
    section.dataset.attempt = attempt;
    add(section, 'h2', `Attempt ${attempt}${simulated ? ' · Simulated' : ''}`);
    const timing = add(section, 'p', '', 'hint debug-timing');
    const usage = add(section, 'p', '', 'hint debug-tokens');
    const price = add(section, 'p', '', 'hint debug-cost');
    const rate = add(section, 'p', '', 'hint');
    const retry = add(section, 'p', '', 'debug-retry');
    retry.hidden = true;
    const prompt = createPromptView(section, attempt, simulated);
    const validation = add(section, 'details', '', 'options');
    validation.open = true;
    add(validation, 'summary', 'Validation rules and results');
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
    const output = add(section, 'details', '', 'options');
    add(output, 'summary', simulated ? 'Full fixture answer' : 'Full model answer');
    const captureStatus = add(output, 'p', '', 'hint debug-capture');
    const controls = add(output, 'div', '', 'json-view-options');
    const answerNote = add(controls, 'p', '', 'hint debug-answer-note');
    const mode = add(controls, 'button', 'Raw JSON', 'json-mode debug-answer-mode');
    mode.type = 'button';
    mode.setAttribute('aria-label', `Raw JSON for attempt ${attempt}`);
    const answer = add(output, 'pre', '', 'debug-raw debug-answer');
    answer.id = `debug-answer-${attempt}`;
    answer.tabIndex = 0;
    answer.setAttribute('aria-label', `Answer text, attempt ${attempt}`);
    mode.setAttribute('aria-controls', answer.id);
    const item = { timing, usage, price, rate, retry, prompt, answer, captureStatus, answerNote, mode, results, cost: null };
    mode.addEventListener('click', () => {
      item.rawMode = !item.rawMode;
      showAnswer(item);
      answer.scrollTo(0, 0);
    });
    reports.set(attempt, item);
    return item;
  }

  function toggleView() {
    if (panel.hidden) readerScroll = reader.scrollTop;
    else debugScroll = panel.scrollTop;
    panel.hidden = !panel.hidden;
    reader.hidden = !panel.hidden;
    switchView.textContent = panel.hidden ? 'Open debug view' : 'Back to reader';
    if (panel.hidden) {
      reader.scrollTop = readerScroll;
      if (revealError && !$('request-status').hidden) $('request-status').focus();
      else trigger.focus({ preventScroll: true });
      revealError = false;
    } else {
      panel.scrollTop = debugScroll;
      $('debug-heading').focus({ preventScroll: true });
    }
  }

  function showMenu(show, restoreFocus = false) {
    menu.hidden = !show;
    trigger.setAttribute('aria-expanded', String(show));
    if (restoreFocus) trigger.focus({ preventScroll: true });
  }

  function focusItem(last = false) {
    (last && !simulate.disabled ? simulate : switchView).focus();
  }

  function openMenu(last = false) {
    beforeOpen();
    showMenu(true);
    focusItem(last);
  }

  trigger.addEventListener('click', () => menu.hidden ? openMenu() : showMenu(false, true));
  trigger.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    event.stopPropagation();
    openMenu(event.key === 'ArrowUp');
  });
  menu.addEventListener('keydown', (event) => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    focusItem(event.key === 'End' || (event.key.startsWith('Arrow') && document.activeElement === switchView));
  });
  document.addEventListener('keydown', (event) => {
    if (menu.hidden || event.key !== 'Escape') return;
    event.preventDefault();
    event.stopImmediatePropagation();
    showMenu(false, true);
  });
  document.addEventListener('focusin', (event) => {
    if (!menu.hidden && event.target !== trigger && !menu.contains(event.target)) showMenu(false);
  });
  document.addEventListener('pointerdown', (event) => {
    if (!menu.hidden && !trigger.contains(event.target) && !menu.contains(event.target)) showMenu(false, menu.contains(document.activeElement));
  });
  window.addEventListener('blur', () => { if (!menu.hidden) showMenu(false); });
  switchView.addEventListener('click', () => {
    showMenu(false);
    toggleView();
  });
  simulate.addEventListener('click', (event) => {
    showMenu(false, true);
    simulateFailure(event);
  });

  return {
    get open() { return !panel.hidden; },
    showReader() {
      showMenu(false);
      if (!panel.hidden) toggleView();
    },
    start(isSimulated) {
      simulated = isSimulated;
      active = true;
      started = performance.now();
      debugScroll = 0;
      revealError = false;
      reports.clear();
      $('debug-attempts').replaceChildren();
      $('debug-status').textContent = simulated ? 'Running local simulation…' : 'Request in progress…';
      simulate.disabled = true;
      $('cancel-debug').hidden = false;
      tally();
    },
    beginAttempt(attempt) {
      if (active && !reports.has(attempt)) createAttempt(attempt);
    },
    request(attempt, body) {
      if (active) reports.get(attempt)?.prompt.capture(body);
    },
    report(attempt, report) {
      if (!active || report.simulated !== simulated || typeof report.capture?.text !== 'string' ||
          report.capture.text.length > answerLimit || !report.checks) return;
      const item = reports.get(attempt) ?? createAttempt(attempt);
      item.cost = report.cost;
      item.timing.textContent = `${report.model ?? 'Local fixture'} · Elapsed: ${report.elapsedMs == null ? 'In progress' : milliseconds(report.elapsedMs)} · Response headers: ${milliseconds(report.responseMs)} · First draft: ${milliseconds(report.firstDraftMs)} · First card: ${milliseconds(report.firstCardMs)}`;
      const counts = Object.entries(usageFields).flatMap(([key, label]) => Number.isInteger(report.usage?.[key])
        ? [`${label}: ${report.usage[key].toLocaleString()}`] : []);
      item.usage.textContent = simulated ? 'Gemini token usage: Not applicable (simulation)'
        : counts.length ? `Gemini tokens${report.usageFinal ? '' : ' (not final)'} · ${counts.join(' · ')}` : 'Gemini token usage: Not reported';
      item.price.textContent = `Attempt estimate: ${simulated ? 'Not applicable (simulation)' : report.elapsedMs == null ? 'Pending'
        : Number.isFinite(report.cost) ? formatCost(report.cost) : 'Unavailable'}`;
      item.rate.hidden = !report.rates;
      if (report.rates) {
        const usd = (value) => `$${(value / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
        const { input, cached, output } = report.rates;
        item.rate.textContent = `USD per 1M tokens: ${usd(input)} standard input, ${usd(cached)} cached input, ${usd(output)} answer and thinking.`;
      }
      item.retry.hidden = !report.retry && !report.retryNote;
      item.retry.textContent = report.retry ? `Retry instruction${simulated ? ' (local fixture only)' : item.prompt.launched
        ? ' included in request' : ' (not dispatched)'}: ${report.retry}` : report.retryNote ?? '';
      if (report.retryNote) $('debug-status').textContent = 'Retrying the same Gemini request after HTTP 503…';
      for (const [key, element] of Object.entries(item.results)) {
        showCheck(element, report.checks[key]);
      }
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
      if (active) $('debug-status').textContent = 'Gemini returned HTTP 503 before streaming. Waiting briefly before one retry…';
    },
    finish(message, succeeded) {
      if (!active) return;
      active = false;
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
        if (item.price.textContent.endsWith('Pending')) item.price.textContent = 'Attempt estimate: Unavailable';
      }
      $('debug-status').textContent = succeeded ? 'Verified — the completed edition passed all checks.'
        : `${simulated ? 'Simulated failure — ' : ''}${message}${reports.size ? '' : ' No validation ran.'}`;
      simulate.disabled = false;
      $('cancel-debug').hidden = true;
      tally();
    }
  };
}

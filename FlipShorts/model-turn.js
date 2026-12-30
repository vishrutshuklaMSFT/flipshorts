import { invalidCardText, schemaProblem, summaryLimit } from './contract.js';
import { DeckStream } from './deck-stream.js';
import { estimateCost, textRates, tokenUsage } from './diagnostics.js';
import { CanceledError, httpFailure, readEvents, SummaryError } from './gemini.js';
import { boundedJson } from './tinysearch.js';

export const plain = (value, limit) => typeof value === 'string' && value.trim() && value.length <= limit &&
  value.isWellFormed() && !invalidCardText.test(value);
export const failure = (message) => new SummaryError(message);
// Gemini answered, but not with something FlipShorts can use. `problems` tell Gemini what was wrong.
export const unusable = (message, problems = ['It was not in the form that was asked for.']) => Object.assign(failure(message), { again: true, unusable: true, problems });
export const canceled = () => new CanceledError('Workflow canceled.');
// Nothing broke, but there is nothing to show.
export const nothing = (message) => ({ message, kind: 'notice' });
export const actionWords = { 'tool-call': 'Tool call · ', 'tool-result': 'Tool result · ' };
export const str = { type: 'string' };
export const idList = { type: 'array', minItems: 1, maxItems: 10, items: str };
export const object = (properties, required = Object.keys(properties)) => ({ type: 'object', properties, required, additionalProperties: false });
const finishReasons = new Set(['STOP', 'MAX_TOKENS', 'SAFETY', 'RECITATION', 'BLOCKLIST', 'PROHIBITED_CONTENT',
  'SPII', 'MALFORMED_FUNCTION_CALL', 'UNEXPECTED_TOOL_CALL', 'OTHER']);
// Failures on Google's side that usually pass. A repeated call sends exactly the same request.
const temporary = new Set([500, 502, 503, 504]);
// Failures that the same request would meet again. Any other error inside a stream is an interruption, with or without a code.
const lasting = new Set([400, 401, 403, 404, 429]);
const maxAttempts = 3;
const retryWaits = [2000, 6000];
const longestWait = 15;
// A step that still fails after that gets one more try in the background, after this many seconds.
export const stepWait = 30;
const blockedFinish = new Set(['SAFETY', 'RECITATION', 'BLOCKLIST', 'PROHIBITED_CONTENT', 'SPII']);
const blockedAnswer = 'Gemini blocked this response.', blockedAdvice = ' Start a new run, or choose another public article.';
const recognizedFinish = (value) => finishReasons.has(value) ? value : 'unavailable';

function retryDelay(response, details) {
  const delays = details.flatMap((item) => {
    const value = item?.retryDelay;
    return item?.['@type'] === 'type.googleapis.com/google.rpc.RetryInfo' &&
      typeof value === 'string' && /^\d{1,12}(?:\.\d{1,9})?s$/.test(value) ? [Number(value.slice(0, -1))] : [];
  });
  const header = response.headers.get('Retry-After');
  if (/^\d{1,12}$/.test(header)) delays.push(Number(header));
  else if (/^[A-Z][a-z]{2}, \d{2} [A-Z][a-z]{2} \d{4} \d{2}:\d{2}:\d{2} GMT$/.test(header)) {
    delays.push((Date.parse(header) - Date.now()) / 1000);
  }
  return Math.ceil(Math.max(0, ...delays.filter((seconds) => seconds <= 315576000000)));
}

function quotaReason(details, reasons) {
  const violations = details.flatMap((item) => item?.['@type'] === 'type.googleapis.com/google.rpc.QuotaFailure' &&
    Array.isArray(item.violations) ? item.violations.filter((violation) => violation && typeof violation === 'object' &&
      ['quotaMetric', 'quotaId', 'subject', 'description'].some((field) => typeof violation[field] === 'string' && violation[field])) : []);
  const scopes = new Set(violations.map(({ quotaMetric, quotaId, apiService, quotaDimensions }) => {
    const service = 'generativelanguage.googleapis.com';
    const metric = typeof quotaMetric === 'string' && quotaMetric.startsWith(`${service}/`) ? quotaMetric.split('/')[1] : '';
    const id = typeof quotaId === 'string' && /^[\w-]+$/.test(quotaId) &&
      (metric || (!quotaMetric && (!apiService || apiService === service))) ? quotaId : '';
    if (/^Generate(?:Content)?(?:Requests|InputTokens)[A-Za-z]*PerModel(?:[A-Za-z]*|-.*)$/.test(id) ||
      (/^generate_content_(?:(?:free|paid)_tier_)?(?:input_token_count|requests)$/.test(metric) &&
        typeof quotaDimensions?.model === 'string' && quotaDimensions.model.trim())) return 'model_quota';
    return 'quota_unspecified';
  }));
  if (scopes.size === 1) return [...scopes][0];
  if (scopes.size > 1) return 'quota_unspecified';
  if (reasons.includes('RATE_LIMIT_EXCEEDED')) return 'rate_limit';
  return reasons.includes('QUOTA_EXCEEDED') ? 'quota_unspecified' : 'not confirmed';
}

function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', stop);
      resolve();
    }, ms);
    function stop() {
      clearTimeout(timer);
      reject(signal.reason);
    }
    signal.addEventListener('abort', stop, { once: true });
  });
}

// A time limit that stands still while FlipShorts waits before it repeats a call.
export function timeLimit(ms, outer, pause = sleep) {
  const controller = new AbortController();
  let left = ms, since, current;
  function start() {
    since = performance.now();
    const timer = current = AbortSignal.timeout(Math.max(0, Math.round(left)));
    timer.addEventListener('abort', () => { if (timer === current) controller.abort(timer.reason); });
  }
  start();
  return { signal: AbortSignal.any([outer, controller.signal]), async wait(delay) {
    left -= performance.now() - since;
    current = undefined;
    try { await pause(delay, outer); } finally { start(); }
  } };
}

// `again` marks a failure after which the same call may work, by itself or once a key was replaced. `temporary` marks one that FlipShorts repeats by itself,
// and `passing` one that can be over half a minute later: not a quota, a key or a blocked answer.
const problem = (head, tail, marks) => Object.assign(failure(head + tail), { head, tail, ...marks });

async function providerFailure(response, { headersMs }) {
  let details = [];
  let providerStatus;
  try {
    const data = await boundedJson(response, 16 * 1024);
    if (Array.isArray(data?.error?.details)) details = data.error.details;
    if (data?.error?.status === 'RESOURCE_EXHAUSTED') providerStatus = 'RESOURCE_EXHAUSTED';
  } catch { /* Never expose provider error bodies; fall back to the HTTP status. */ }
  const reasons = details.filter((item) => item?.['@type'] === 'type.googleapis.com/google.rpc.ErrorInfo' &&
    ['googleapis.com', 'generativelanguage.googleapis.com'].includes(item.domain)).map((item) => item.reason);
  const codes = new Map([
    ['BILLING_DISABLED', ['billing_disabled', 'Gemini reports that billing is disabled for this project. Enable billing for the project tied to your key, then retry.']],
    ['API_KEY_INVALID', ['invalid_key', 'Gemini rejected this API key. Replace the Gemini key in Settings, then retry.']],
    ['API_KEY_SERVICE_BLOCKED', ['key_service_blocked', 'Gemini reports that this key is blocked from the API. Check the key’s API restrictions in its Google Cloud project.']],
    ['SERVICE_DISABLED', ['service_disabled', 'Gemini reports that the API is disabled for the project tied to this key. Enable it in Google Cloud, then retry.']]
  ]);
  const confirmed = reasons.map((reason) => codes.get(reason)).find(Boolean);
  const reason = confirmed?.[0] ?? (response.status === 429 ? quotaReason(details, reasons) : 'not confirmed');
  const passing = temporary.has(response.status);
  const retryAfterSeconds = passing || response.status === 429 ? retryDelay(response, details) : 0;
  const wait = retryAfterSeconds ? ` Google says to wait at least ${retryAfterSeconds} ${retryAfterSeconds === 1 ? 'second' : 'seconds'} before retrying.` : '';
  const step = { title: 'Provider error', data: { httpStatus: response.status, headersMs, reason, ...(providerStatus ? { providerStatus } : {}),
    ...(retryAfterSeconds ? { retryAfterSeconds } : {}) } };
  if (confirmed) return problem(confirmed[1], '', { step, again: true });
  if (response.status === 429) {
    const message = {
      model_quota: 'Gemini reports that the selected model’s quota was reached.',
      quota_unspecified: 'Gemini reports that a quota was reached, but did not identify which limit.',
      rate_limit: 'Gemini reports that requests were rate-limited.',
      'not confirmed': 'Gemini rejected the request (HTTP 429) without identifying the limit.'
    }[reason];
    const check = 'Check the selected model’s limits for the project tied to your key in Google AI Studio.';
    return problem(`${message} ${check}`, wait || ' Try again later.', { step, again: true });
  }
  if (response.status >= 500) {
    return problem(`Gemini is temporarily unavailable (HTTP ${response.status}).`, wait || ' Try again later.', { step, again: passing, temporary: passing, passing: passing && retryAfterSeconds <= stepWait, retryAfter: retryAfterSeconds });
  }
  return problem(httpFailure(response.status), '', { step, again: [401, 403].includes(response.status) });
}

export function sanitized(value, secrets) {
  if (typeof value === 'string') {
    for (const secret of secrets) if (secret) value = value.replaceAll(secret, '[secret omitted]');
    return value.replace(/AIza[A-Za-z0-9_-]{35}|[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi, '[redacted]');
  }
  if (Array.isArray(value)) return value.map((item) => sanitized(item, secrets));
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).filter(([key]) => !/^(?:thought|thought_?signature|api_?key|token|headers)$/i.test(key))
    .map(([key, item]) => [key, sanitized(item, secrets)]));
}

function visibleContent({ role, parts }) {
  const visible = [];
  for (const part of parts) {
    if (part.thought === true) continue;
    if (part.functionCall) visible.push({ functionCall: part.functionCall });
    else if (part.functionResponse) visible.push({ functionResponse: part.functionResponse });
    else if (typeof part.text === 'string') {
      const previous = visible.at(-1);
      if (typeof previous?.text === 'string') previous.text += part.text;
      else visible.push({ text: part.text });
    }
  }
  return { role, parts: visible };
}

function safeStreamEnd(text, secrets) {
  let end = text.length;
  for (const secret of secrets) {
    if (!secret) continue;
    // Withhold a credential prefix until a later chunk confirms what it is.
    for (let length = Math.min(text.length, secret.length - 1); length > 0; length--) {
      if (text.endsWith(secret.slice(0, length))) { end = Math.min(end, text.length - length); break; }
    }
  }
  return end;
}

function timelineDraft(text, secrets, finished) {
  let draft;
  // Only the streaming heading and copy are shown; the final timeline is validated separately.
  new DeckStream((event) => {
    if (event.type !== 'draft') return;
    if (draft?.number !== event.index + 1) draft = { number: event.index + 1 };
    const end = finished ? event.text.length : safeStreamEnd(event.text, secrets);
    draft[event.field] = sanitized(event.text.slice(0, end), secrets);
  }, () => undefined).push(text);
  return draft;
}

// Asks for one step. An answer that can't be used is asked for once more, and Gemini hears what was wrong with it, because the same
// request tends to bring the same mistake. `memory.wrong` keeps that for Try again, until this step has an answer that can be used.
export async function askTwice(memory, step, trace, ask) {
  for (let second = false; ; second = true) {
    try {
      const answer = await ask(memory.wrong?.step === step ? memory.wrong.problems : undefined);
      delete memory.wrong;
      return answer;
    } catch (error) {
      if (!error.unusable) throw error;
      const { problems } = error;
      memory.wrong = { step, problems };
      trace('error', 'Gemini', `${step} · Answer not usable`, { reason: 'unusable', problems, next: second ? 'The run stops here.' : 'Gemini is asked once more and told this.' }, second ? {} : { stage: 'retry' });
      if (second) throw error;
      trace('model', 'Gemini', `${step} · Asking once more`, { request: 'The same request, with what was wrong.' }, { stage: 'retry-start' });
    }
  }
}
// The note goes to Gemini with the last message, and never into the history. It holds only FlipShorts' own words and numbers.
const withNote = (contents, wrong) => contents.with(-1, { ...contents.at(-1), parts: [...contents.at(-1).parts,
  { text: JSON.stringify({ task: 'Your last answer to this step could not be used. Give a new, complete answer without these problems.', problems: wrong }) }] });

// One call to Gemini. A temporary failure is shown and the same call repeated, twice at most. Nothing before it runs again.
export async function turn({ wait = (ms) => sleep(ms, options.signal), wrong, ...options }) {
  if (wrong) options.contents = withNote(options.contents, wrong);
  const { signal, trace, name = `Model turn ${options.number}` } = options;
  for (let attempt = 1; ; attempt++) {
    const seen = { attempt, output: false };
    try { return await oneAttempt({ ...options, name }, seen); }
    catch (error) {
      // Canceled by the reader, not by a time limit.
      if (signal.aborted && signal.reason?.name !== 'TimeoutError') throw error;
      let failed = error;
      if (!(error instanceof SummaryError) || error.lost) {
        const { reason, message } = connectionProblem(error, signal);
        const [head] = message.split(/(?<=\.) /);
        failed = problem(head, message.slice(head.length), { again: true, passing: true, temporary: reason !== 'timeout' && !seen.output, step: { title: 'Connection interrupted', data: { reason } } });
      }
      const again = failed.temporary && attempt < maxAttempts && !(failed.retryAfter >= longestWait);
      const delay = again ? Math.max(retryWaits[attempt - 1], (failed.retryAfter ?? 0) * 1000) * (1 + Math.random() * .08) : 0;
      if (failed.step) {
        trace('error', 'Gemini', `${name} · ${failed.step.title}`, { ...failed.step.data, ...(failed.temporary ? { attempt, of: maxAttempts } : {}),
          ...(again ? { retryInSeconds: Math.round(delay / 1000) } : {}) }, again ? { stage: 'retry' } : {});
      }
      if (!again) throw failed.temporary && attempt > 1 ? problem(`${failed.head} FlipShorts tried ${attempt} times.`, failed.tail, { again: true, passing: failed.passing }) : failed;
      await wait(delay);
      trace('model', 'Gemini', `${name} · Attempt ${attempt + 1} of ${maxAttempts}`, { request: 'The same request as before.' }, { stage: 'retry-start' });
    }
  }
}

async function oneAttempt({ model, key, signal, fetcher, contents, instructions, tools, schema, timeline, trace, number, name, withSummary, secrets, outputLimit = 4096, textLimit = 16000, enough = () => false }, seen) {
  const body = {
    systemInstruction: { parts: [{ text: instructions }] }, contents,
    generationConfig: { maxOutputTokens: outputLimit,
      ...(schema ? { responseMimeType: 'application/json', responseJsonSchema: schema } : {}),
      ...(withSummary ? { thinkingConfig: { includeThoughts: true } } : {}) },
    ...(tools ? { tools: [{ functionDeclarations: tools.map((tool) => ({ name: tool.name, description: tool.description,
      ...(tool.parameters ? { parametersJsonSchema: tool.parameters } : {}) })) }],
    toolConfig: { functionCallingConfig: { mode: 'ANY', allowedFunctionNames: tools.map((tool) => tool.name) } } } : {})
  };
  const label = name;
  if (seen.attempt === 1) trace('model', 'Gemini', `${label} · Request JSON`, { ...body, contents: contents.map(visibleContent) });
  const start = performance.now();
  const turnSignal = AbortSignal.any([signal, AbortSignal.timeout(35000)]);
  turnSignal.throwIfAborted();
  const response = await fetcher(`https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse`, {
    method: 'POST', credentials: 'omit', redirect: 'error', signal: turnSignal,
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(body)
  });
  const headersMs = performance.now() - start;
  if (!response.ok) throw await providerFailure(response, { headersMs });
  if (!response.body) throw unusable('Gemini returned no workflow response. Try again.');
  const parts = [];
  let terminal, usage, text = '', summary = '', cut = false, firstMs;
  let published = 0;
  function showDraft(finished = false) {
    const end = finished ? text.length : safeStreamEnd(text, secrets);
    if (end > published && (finished || !published || end - published >= (timeline ? 120 : 400))) {
      const partial = text.slice(0, end);
      const draft = timeline ? timelineDraft(partial, secrets, finished) : undefined;
      trace('model', 'Gemini', `${label} · Streamed draft JSON`, { text: sanitized(partial, secrets), ...(draft ? { draft } : {}) }, { stage: 'draft' });
      published = end;
    }
  }
  function showSummary() {
    if (!withSummary) return;
    trace('thinking', 'Gemini', `${label} · Thinking summary`, { summary: summary.trim(), cut, turn: number,
      thinkingTokens: tokenUsage(usage)?.thoughtsTokenCount ?? null }, { stage: 'reasoning' });
  }
  stream: for await (const payload of readEvents(response.body, turnSignal)) {
    let data;
    try { data = JSON.parse(payload); } catch { throw unusable('Gemini returned unreadable workflow data. Try again.'); }
    if (data.promptFeedback?.blockReason) {
      showSummary();
      trace('error', 'Gemini', `${label} · Blocked`, { blocked: true, elapsedMs: performance.now() - start });
      throw problem(blockedAnswer, blockedAdvice, {});
    }
    if (data.error) {
      const code = Number.isInteger(data.error.code) ? data.error.code : null, begun = parts.length > 0;
      const step = { title: begun ? 'Interrupted' : 'Provider error', data: { httpStatus: code ?? 'not given', insideStream: true, blocked: false, ...(begun ? { reason: 'interrupted', draftDiscarded: true } : {}),
        elapsedMs: performance.now() - start } };
      if (code === 429) throw problem('Gemini reports that a quota was reached, but did not identify which limit.', ' Try again later.', { step, again: true });
      if (lasting.has(code)) throw problem(httpFailure(code), '', { step, again: [401, 403].includes(code) });
      throw problem(begun ? 'Gemini stopped in the middle of its answer.' : `Gemini is temporarily unavailable${code ? ` (HTTP ${code})` : ''}.`, ' Try again later.', { step, again: true, temporary: true, passing: true });
    }
    if ((data.candidates?.length ?? 0) > 1) throw unusable('Gemini returned more than one answer. Try again.');
    usage = data.usageMetadata ?? usage;
    const candidate = data.candidates?.[0];
    if (!candidate) continue;
    terminal = candidate.finishReason ?? terminal;
    if (candidate.content?.role && candidate.content.role !== 'model') throw unusable('Gemini returned an invalid workflow response role.');
    for (const part of candidate.content?.parts ?? []) {
      if (!part || typeof part !== 'object' || parts.length >= 1000) throw unusable('Gemini returned too many workflow stream parts.');
      parts.push(part);
      seen.output = true;
      firstMs ??= performance.now() - start;
      if (part.thought === true) {
        if (withSummary && !cut && typeof part.text === 'string') {
          summary += part.text;
          cut = summary.length > summaryLimit;
          summary = summary.slice(0, summaryLimit).toWellFormed();
        }
      } else if (typeof part.text === 'string') {
        text += part.text;
        if (text.length > textLimit) {
          if (!enough(text)) throw unusable('Gemini exceeded the workflow answer limit.');
          terminal = 'MAX_TOKENS';
          break stream;
        }
        if (schema) showDraft();
      }
    }
  }
  if (!terminal && !parts.length) throw Object.assign(failure('Gemini closed the connection before it answered.'), { lost: true });
  // `enough` says that an answer cut off at its limit already holds what is needed.
  if (terminal !== 'STOP' && !(terminal === 'MAX_TOKENS' && enough(text))) {
    showSummary();
    trace('error', 'Gemini', `${label} · ${blockedFinish.has(terminal) ? 'Blocked' : 'Incomplete response'}`, { finishReason: recognizedFinish(terminal), elapsedMs: performance.now() - start });
    if (blockedFinish.has(terminal)) throw problem(blockedAnswer, blockedAdvice, {});
    throw problem('Gemini did not finish this response.', ' Try again.', { again: true, unusable: true,
      problems: [terminal === 'MAX_TOKENS' ? 'It was cut off at the output limit. Write a shorter answer.' : `It ended early (${recognizedFinish(terminal)}).`] });
  }
  if (schema) showDraft(true);
  showSummary();
  const counts = tokenUsage(usage);
  const estimate = estimateCost(counts, textRates(model));
  trace('model', 'Gemini', `${label} · Response JSON and metrics`, { model, ...(seen.attempt > 1 ? { attempt: seen.attempt } : {}), headersMs, firstMs,
    elapsedMs: performance.now() - start, usage: counts, estimatedUsd: estimate === null ? null : estimate / 1e9,
    finishReason: terminal, content: visibleContent({ role: 'model', parts }) }, { stage: 'response' });
  return { content: { role: 'model', parts }, text };
}

// Every accepted answer joins the history, so its length says which turn comes next.
export const nextTurn = (contents) => contents.filter(({ role }) => role === 'model').length + 1;

// Runs the tools Gemini asks for, one turn after another. Every turn carries the whole history. `done` tools finished before a
// failure, so they are skipped. A call and its result join the history together, which keeps it whole if anything fails between them.
export async function runTools({ tools, done = 0, finished = () => {}, next, contents, memory, trace, secrets, signal, validId, badIds }) {
  for (const tool of tools.slice(done)) {
    const { content, call } = await askTwice(memory, `Model turn ${nextTurn(contents)}`, trace, async (wrong) => {
      const { content } = await next([tool], wrong);
      signal.throwIfAborted();
      const calls = content.parts.filter((part) => part.functionCall).map((part) => part.functionCall);
      const call = calls[0];
      const problem = calls.length !== 1 ? `Call ${tool.name} exactly once.` : call.name !== tool.name ? `Call only ${tool.name}.` : schemaProblem(call.args ?? {}, tool.parameters ?? object({}));
      if (problem || (call.id !== undefined && (typeof call.id !== 'string' || call.id.length > 200))) {
        throw unusable('Gemini requested an unexpected workflow action. Try again.', [problem || `Call only ${tool.name}.`]);
      }
      if (call.args?.ids?.some((id) => !validId.test(id))) throw unusable(badIds, ['Give only IDs that the last tool result lists, exactly as they are written there.']);
      return { content, call };
    });
    const args = call.args ?? {};
    const actor = tool.actor ?? 'FlipShorts';
    const stage = (action) => ({ stage: tool.phase ? `${tool.phase}-${action}` : undefined });
    trace('tool-call', actor, tool.name, args, stage('start'));
    const toolStart = performance.now();
    let output;
    try { output = await tool.run(args); }
    catch (error) {
      const message = error instanceof SummaryError ? error.message : 'The tool could not complete within the connection or time limit.';
      trace('error', actor, `Tool error · ${tool.name}`, { message, elapsedMs: performance.now() - toolStart }, stage('error'));
      throw failure(message);
    }
    trace('tool-result', actor, tool.name, { output, elapsedMs: performance.now() - toolStart }, stage('done'));
    contents.push(content, { role: 'user', parts: [{ functionResponse: {
      name: tool.name, ...(call.id === undefined ? {} : { id: call.id }), response: sanitized(output, secrets)
    } }] });
    finished();
    signal.throwIfAborted();
  }
}

// What a failed connection means, once a cancel by the reader has been ruled out.
export function connectionProblem(error, signal) {
  return signal.reason?.name === 'TimeoutError' || error?.name === 'TimeoutError'
    ? { reason: 'timeout', message: 'Gemini did not respond in time. Try again in a moment.' }
    : { reason: 'network_or_interruption', message: 'Could not complete the Gemini connection. Check your internet connection and try again.' };
}

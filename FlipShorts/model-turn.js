import { invalidCardText, schemaProblem, summaryLimit } from './contract.js';
import { DeckStream } from './deck-stream.js';
import { estimateCost, textRates, tokenUsage } from './diagnostics.js';
import { CanceledError, httpFailure, readEvents, SummaryError } from './gemini.js';
import { boundedJson } from './tinysearch.js';

export const plain = (value, limit) => typeof value === 'string' && value.trim() && value.length <= limit &&
  value.isWellFormed() && !invalidCardText.test(value);
export const failure = (message) => new SummaryError(message);
export const canceled = () => new CanceledError('Workflow canceled.');
// Nothing broke, but there is nothing to show.
export const nothing = (message) => ({ message, kind: 'notice' });
export const actionWords = { 'tool-call': 'Tool call · ', 'tool-result': 'Tool result · ' };
export const str = { type: 'string' };
export const idList = { type: 'array', minItems: 1, maxItems: 10, items: str };
export const object = (properties, required = Object.keys(properties)) => ({ type: 'object', properties, required, additionalProperties: false });
const finishReasons = new Set(['STOP', 'MAX_TOKENS', 'SAFETY', 'RECITATION', 'BLOCKLIST', 'PROHIBITED_CONTENT',
  'SPII', 'MALFORMED_FUNCTION_CALL', 'UNEXPECTED_TOOL_CALL', 'OTHER']);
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

async function providerFailure(response, { trace, headersMs, name }) {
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
  const retryAfterSeconds = [429, 503].includes(response.status) ? retryDelay(response, details) : 0;
  const wait = retryAfterSeconds ? ` Google says to wait at least ${retryAfterSeconds} ${retryAfterSeconds === 1 ? 'second' : 'seconds'} before retrying.` : '';
  trace('error', 'Gemini', `${name} · Provider error`, {
    httpStatus: response.status, headersMs, reason, ...(providerStatus ? { providerStatus } : {}),
    ...(retryAfterSeconds ? { retryAfterSeconds } : {})
  });
  if (confirmed) return failure(confirmed[1]);
  if (response.status === 429) {
    const message = {
      model_quota: 'Gemini reports that the selected model’s quota was reached.',
      quota_unspecified: 'Gemini reports that a quota was reached, but did not identify which limit.',
      rate_limit: 'Gemini reports that requests were rate-limited.',
      'not confirmed': 'Gemini rejected the request (HTTP 429) without identifying the limit.'
    }[reason];
    const check = 'Check the selected model’s limits for the project tied to your key in Google AI Studio.';
    return failure(`${message} ${check}${wait || ' Try again later.'}`);
  }
  if (response.status >= 500) return failure(`Gemini is temporarily unavailable (HTTP ${response.status}).${wait || ' Try again later.'}`);
  return failure(httpFailure(response.status));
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

export async function turn({ model, key, signal, fetcher, contents, instructions, tools, schema, timeline, trace, number, name = `Model turn ${number}`, withSummary, secrets, outputLimit = 4096, enough = () => false }) {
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
  trace('model', 'Gemini', `${label} · Request JSON`, { ...body, contents: contents.map(visibleContent) });
  const start = performance.now();
  const turnSignal = AbortSignal.any([signal, AbortSignal.timeout(35000)]);
  turnSignal.throwIfAborted();
  const response = await fetcher(`https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse`, {
    method: 'POST', credentials: 'omit', redirect: 'error', signal: turnSignal,
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(body)
  });
  const headersMs = performance.now() - start;
  if (!response.ok) throw await providerFailure(response, { trace, headersMs, name });
  if (!response.body) throw failure('Gemini returned no workflow response. Try again.');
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
    try { data = JSON.parse(payload); } catch { throw failure('Gemini returned unreadable workflow data. Try again.'); }
    if (data.error || data.promptFeedback?.blockReason || (data.candidates?.length ?? 0) > 1) {
      showSummary();
      trace('error', 'Gemini', `${label} · Interrupted`, { blocked: !!data.promptFeedback?.blockReason,
        providerError: !!data.error, elapsedMs: performance.now() - start });
      throw failure('Gemini blocked or interrupted this response. Try again or choose another public article.');
    }
    usage = data.usageMetadata ?? usage;
    const candidate = data.candidates?.[0];
    if (!candidate) continue;
    terminal = candidate.finishReason ?? terminal;
    if (candidate.content?.role && candidate.content.role !== 'model') throw failure('Gemini returned an invalid workflow response role.');
    for (const part of candidate.content?.parts ?? []) {
      if (!part || typeof part !== 'object' || parts.length >= 1000) throw failure('Gemini returned too many workflow stream parts.');
      parts.push(part);
      firstMs ??= performance.now() - start;
      if (part.thought === true) {
        if (withSummary && !cut && typeof part.text === 'string') {
          summary += part.text;
          cut = summary.length > summaryLimit;
          summary = summary.slice(0, summaryLimit).toWellFormed();
        }
      } else if (typeof part.text === 'string') {
        text += part.text;
        if (text.length > 16000) {
          if (!enough(text)) throw failure('Gemini exceeded the workflow answer limit.');
          terminal = 'MAX_TOKENS';
          break stream;
        }
        if (schema) showDraft();
      }
    }
  }
  // `enough` says that an answer cut off at its limit already holds what is needed.
  if (terminal !== 'STOP' && !(terminal === 'MAX_TOKENS' && enough(text))) {
    showSummary();
    trace('error', 'Gemini', `${label} · Incomplete response`, { finishReason: recognizedFinish(terminal), elapsedMs: performance.now() - start });
    throw failure('Gemini did not finish this response. Try again or switch Gemini models in Settings.');
  }
  if (schema) showDraft(true);
  showSummary();
  const counts = tokenUsage(usage);
  const estimate = estimateCost(counts, textRates(model));
  trace('model', 'Gemini', `${label} · Response JSON and metrics`, { model, headersMs, firstMs,
    elapsedMs: performance.now() - start, usage: counts, estimatedUsd: estimate === null ? null : estimate / 1e9,
    finishReason: terminal, content: visibleContent({ role: 'model', parts }) }, { stage: 'response' });
  return { content: { role: 'model', parts }, text };
}

// Runs the tools Gemini asks for, one turn after another. Every turn carries the whole history.
export async function runTools({ tools, next, contents, trace, secrets, signal, validId, badIds }) {
  for (const tool of tools) {
    const { content } = await next([tool]);
    signal.throwIfAborted();
    const calls = content.parts.filter((part) => part.functionCall).map((part) => part.functionCall);
    const call = calls[0];
    if (calls.length !== 1 || call.name !== tool.name || schemaProblem(call.args ?? {}, tool.parameters ?? object({})) ||
        (call.id !== undefined && (typeof call.id !== 'string' || call.id.length > 200))) {
      throw failure('Gemini requested an unexpected workflow action. Try again or switch Gemini models in Settings.');
    }
    if (call.args?.ids?.some((id) => !validId.test(id))) throw failure(badIds);
    contents.push(content);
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
    signal.throwIfAborted();
    trace('tool-result', actor, tool.name, { output, elapsedMs: performance.now() - toolStart }, stage('done'));
    contents.push({ role: 'user', parts: [{ functionResponse: {
      name: tool.name, ...(call.id === undefined ? {} : { id: call.id }), response: sanitized(output, secrets)
    } }] });
  }
}

// What a failed connection means, once a cancel by the reader has been ruled out.
export function connectionProblem(error, signal) {
  return signal.reason?.name === 'TimeoutError' || error?.name === 'TimeoutError'
    ? { reason: 'timeout', message: 'Gemini did not respond in time. Try again in a moment.' }
    : { reason: 'network_or_interruption', message: 'Could not complete the Gemini connection. Check your internet connection and try again.' };
}

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DeckStream } from './FlipShorts/deck-stream.js';
import { answerLimit, deckProblem, geminiModels, validDeck } from './FlipShorts/contract.js';
import { estimateCost, formatCost, textRates, tokenUsage } from './FlipShorts/diagnostics.js';
import { streamSummary } from './FlipShorts/gemini.js';
import { formatJsonSource } from './FlipShorts/json-display.js';
import { recordCadence } from './FlipShorts/card-replay.js';
import { detectArticleLanguage } from './FlipShorts/article-language.js';

test('prefer reliable article text over the page template, then fall back to valid language metadata', async () => {
  const good = (language, percentage = 90) => () => ({ isReliable: true, languages: [{ language, percentage }] });
  const text = 'long text '.repeat(900);
  const content = { text, articleLang: '', documentLang: 'en' };
  const detected = await detectArticleLanguage(content, (sample) => {
    assert.equal(sample.length, 6000);
    return good('fr')();
  });
  assert.deepEqual(detected, { tag: 'fr', label: 'French' });
  assert.equal((await detectArticleLanguage({ ...content, articleLang: 'pt-BR' }, good('pt'))).tag, 'pt-BR');
  assert.equal((await detectArticleLanguage({ ...content, articleLang: 'zh-Hant' }, good('zh-CN'))).tag, 'zh-CN');
  assert.equal((await detectArticleLanguage({ ...content, articleLang: 'la' }, good('en', 55))).tag, 'la');
  assert.equal((await detectArticleLanguage(content, () => Promise.reject(new Error('unavailable')))).tag, 'en');
  assert.equal(await detectArticleLanguage({ ...content, documentLang: 'und' }, good('und')), null);
});

test('cadence saves only relative offsets and falls back for batched or out-of-bounds capture', () => {
  const first = { heading: 'A', copy: '' };
  const draft = { heading: 'A story', copy: 'A few' };
  const full = { ...draft, copy: 'A few words' };
  const timeline = recordCadence(100);
  timeline.observe(first, 100);
  timeline.observe(first, 120);
  timeline.observe(draft, 490);
  assert.deepEqual(timeline.finish(draft, full, 810), { events: [[0, 1, 0], [390, 7, 5]], duration: 710 });
  assert.equal(timeline.finish(draft, { ...full, copy: 'Changed' }, 810), undefined);
  const batched = recordCadence(0);
  batched.observe(draft, 0);
  assert.equal(batched.finish(draft, full, 12), undefined);
  assert.equal(batched.finish(draft, full, 20001), undefined);
  const capped = recordCadence(0);
  const long = 'x'.repeat(129);
  for (let i = 0; i < long.length; i++) capped.observe({ heading: '', copy: long.slice(0, i + 1) }, i);
  assert.equal(capped.finish({ heading: '', copy: long }, { heading: '', copy: long }, 150), undefined);
});

test('JSON display only reindents valid source and preserves lexemes even when the deck is invalid', () => {
  const raw = ' \r\n' + String.raw`{"2": -0,"2":1e+900,"01":9007199254740993,"items":[{},[],{"escape":"\u003c \" { } \\"}],"ok":true}` + '\t';
  assert.equal(formatJsonSource(raw), [
    '{', '  "2": -0,', '  "2": 1e+900,', '  "01": 9007199254740993,', '  "items": [', '    {},', '    [],',
    '    {', String.raw`      "escape": "\u003c \" { } \\"`, '    }', '  ],', '  "ok": true', '}'
  ].join('\n'));
  assert.equal(formatJsonSource(' {"items":[1,]} '), undefined);
  assert.equal(formatJsonSource(' {"items":[1'), undefined);
});

const card = { heading: 'आरंभ "quote" {braces} 😀', copy: 'Café \\ path <b>text</b> {ok}', scene: 'stack', labels: ['One', 'Two'] };
const deck = { title: 'The result', theme: 'field', languageTag: 'hi', cards: [card, { ...card, heading: 'Second' }] };
const json = JSON.stringify(deck).replace('😀', '\\ud83d\\ude00');
const encoder = new TextEncoder();
const request = { article: { title: 'Source', text: 'Article content. '.repeat(30), source: 'https://private.example/path' }, key: 'dummy-test-only', language: 'hi', tone: 'auto' };
const envelope = (parts, finishReason) => ({ candidates: [{ content: { parts }, finishReason }] });
const line = (value) => `data: ${JSON.stringify(value)}\r\n\r\n`;
const answer = (value = json, reason = 'STOP') => line(envelope([{ text: value }], reason));

function response(data, sizes = [data.length]) {
  const bytes = encoder.encode(data);
  let offset = 0;
  let i = 0;
  return new Response(new ReadableStream({
    pull(controller) {
      if (offset >= bytes.length) return controller.close();
      const end = offset + sizes[i++ % sizes.length];
      controller.enqueue(bytes.slice(offset, end));
      offset = end;
    }
  }), { headers: { 'Content-Type': 'text/event-stream; charset=utf-8' } });
}

test('incremental tokenizer handles every JSON split: escaped quotes, braces, unicode and look-alike fields', () => {
  for (let split = 0; split <= json.length; ++split) {
    const events = [];
    const parser = new DeckStream((event) => events.push(event));
    parser.push(json.slice(0, split));
    parser.push(json.slice(split));
    assert.deepEqual(parser.finish('hi'), { deck });
    const formed = events.filter((event) => event.type === 'card');
    assert.deepEqual(formed.map((event) => event.card), deck.cards);
    assert.deepEqual(formed.map((event) => event.raw), deck.cards.map((card) => JSON.stringify(card).replace('😀', '\\ud83d\\ude00')));
    for (const draft of events.filter((event) => event.type === 'draft')) {
      assert(draft.text.isWellFormed() && deck.cards[draft.index][draft.field].startsWith(draft.text));
    }
  }
  const events = [];
  const parser = new DeckStream((event) => events.push(event));
  for (let i = 0; i < json.length; i++) parser.push(json[i]);
  assert.deepEqual(parser.finish('hi'), { deck });
  assert(events.some((e) => e.type === 'draft' && e.text === 'आरंभ "quote" {braces} 😀'));
});

test('provider unavailability identifies only a recoverable formed preview, never retries an open stream', async () => {
  const formed = `{"title":"Valid","theme":"field","languageTag":"hi","cards":[${JSON.stringify(card)}`;
  const busy = () => new Response(null, { status: 503 });
  const unavailable = line({ error: { status: 'UNAVAILABLE', message: 'sensitive provider message' } });
  for (const [responses, expectedPreview] of [
    [[() => response(line(envelope([{ text: formed }])) + unavailable)], 1],
    [[() => response(answer(formed)), busy], 1],
    [[() => response(answer(JSON.stringify({ ...deck, languageTag: 'en' }))), busy], undefined],
    [[() => response(answer(JSON.stringify({ ...deck, languageTag: 'en', theme: 'unknown' }))), busy], undefined]
  ]) {
    let calls = 0;
    await assert.rejects(streamSummary(request, {
      fetcher: async () => {
        assert(responses[calls], 'Unexpected retry');
        return responses[calls++]();
      }
    }), (error) => error.previewAttempt === expectedPreview &&
      error.message.includes('HTTP 503') && !error.message.includes('sensitive provider message'));
    assert.equal(calls, responses.length);
  }
});

test('only actual bounded card text can stream; malformed and invalid cards cannot form', () => {
  for (const invalid of [
    json.replace('"title":', '"extra":{"heading":"not a card"},"title":'),
    json.replace('"heading":', '"heading":"extra","heading":'),
    json.replace('stack', 'UNTRUSTED_SENTINEL'),
    json.replace('Café', '\\u0oops'),
    json.replace('Café', '\\n'),
    json.replace('Café', 'a'.repeat(501)),
    json.slice(0, -3),
    `{"cards":${'['.repeat(18)}"too deep"}`,
    json + 'x'.repeat(25000)
  ]) {
    const events = [];
    const parser = new DeckStream((event) => events.push(event));
    parser.push(invalid);
    assert(parser.finish('hi').problem);
    assert(!events.some((event) => event.text?.includes('not a card') || event.text?.includes('UNTRUSTED_SENTINEL')));
  }
  assert(!validDeck({ ...deck, cards: [] }));
  assert(!validDeck({ ...deck, cards: Array(11).fill(card) }));
  assert.equal(deckProblem({ ...deck, languageTag: 'en' }, 'hi'), 'languageTag mismatch');
  assert.equal(deckProblem({ ...deck, languageTag: 'zh-Hans' }, 'zh-Hant'), 'languageTag mismatch');
});

test('SSE survives UTF-8 bytes, split lines and multi-data events; thought and signatures are separate', async () => {
  const events = [];
  const sse = line(envelope([{ thought: true, text: 'Model-supplied summary 😊', thoughtSignature: 'SECRET_SIGNATURE' }])) +
    `data: {\r\ndata: "candidates":${JSON.stringify(envelope([{ text: json.slice(0, 115) }]).candidates)}}\r\n\r\n` +
    line(envelope([{ thoughtSignature: 'ANS_SIGNATURE' }, { text: json.slice(115) }], 'STOP'));
  for (const model of Object.keys(geminiModels)) {
    events.length = 0;
    const result = await streamSummary({ ...request, model, includeReasoning: true }, {
      emit: (e) => events.push(e),
      fetcher: async (url, options) => {
        assert(url.endsWith(`${model}:streamGenerateContent?alt=sse`));
        assert.equal(options.headers['x-goog-api-key'], request.key);
        assert.equal(options.headers.Accept, 'text/event-stream');
        assert.equal(options.credentials, 'omit');
        assert.equal(options.redirect, 'error');
        assert(!options.body.includes(request.key) && !options.body.includes(request.article.source));
        const { generationConfig } = JSON.parse(options.body);
        assert.equal(generationConfig.responseMimeType, 'application/json');
        assert.equal(generationConfig.responseJsonSchema.properties.cards.maxItems, 10);
        assert.equal(generationConfig.thinkingConfig.includeThoughts, true);
        return response(sse, [1, 2, 5]);
      }
    });
    assert.deepEqual(result, { deck, attempt: 1 });
    assert(events.some((e) => e.type === 'reasoning' && e.text === 'Model-supplied summary 😊'));
    assert(!JSON.stringify(events).includes('SIGNATURE'));
  }
  for (const includeReasoning of [false, true]) {
    events.length = 0;
    await streamSummary({ ...request, includeReasoning }, {
      emit: (event) => events.push(event),
      fetcher: async (_url, config) => {
        assert.equal(Boolean(JSON.parse(config.body).generationConfig.thinkingConfig), includeReasoning);
        return response(includeReasoning ? answer() : sse);
      }
    });
    assert(!events.some((e) => e.type === 'reasoning'));
  }
});

test('malformed, truncated, and wrong-language results retry exactly once using sanitized diagnostics', async () => {
  for (const failure of [
    answer(json.replace('"stack"', '"UNTRUSTED_SENTINEL"')),
    answer(json.slice(0, -10)),
    answer(json.slice(0, -10), 'MAX_TOKENS'),
    answer(JSON.stringify({ ...deck, languageTag: 'en' }))
  ]) {
    const bodies = [];
    const attempts = [];
    const run = (alwaysFail) => streamSummary(request, {
      emit: (event) => { if (event.type === 'attempt') attempts.push(event); },
      fetcher: async (_url, { body }) => { bodies.push(JSON.parse(body)); return response(bodies.length === 1 || alwaysFail ? failure : answer()); }
    });
    assert.deepEqual(await run(false), { deck, attempt: 2 });
    assert.deepEqual(attempts.map((event) => event.attempt), [1, 2]);
    assert.equal(bodies.length, 2);
    assert.deepEqual(bodies[0].contents, bodies[1].contents);
    assert.deepEqual(bodies[0].generationConfig, bodies[1].generationConfig);
    assert.match(bodies[1].systemInstruction.parts[0].text, /previous draft did not validate/);
    assert(!bodies[1].systemInstruction.parts[0].text.includes('UNTRUSTED_SENTINEL'));
    bodies.length = 0;
    await assert.rejects(run(true), /retrying|twice/);
    assert.equal(bodies.length, 2);
  }
});

test('interruption, HTTP errors, safety, and cancellation never repair-retry', async () => {
  for (const [factory, error] of [
    [() => new Response(null, { status: 403 }), /denied/],
    [() => new Response(null, { status: 429 }), /quota/],
    [() => new Response(null, { status: 502 }), /HTTP 502/],
    [() => response(line(envelope([{ text: '{' }])) + line({ error: { code: 503, message: 'not public' } })), /HTTP 503/],
    [() => response(line({ promptFeedback: { blockReason: 'SAFETY' } })), /blocked/],
    [() => response(answer(json, 'SAFETY')), /blocked/],
    [() => response(answer(json, undefined).replace(',"finishReason":"STOP"', '')), /connection ended/],
    [() => response('data: {'), /connection ended/],
    [() => new Response('not SSE'), /readable stream/]
  ]) {
    let calls = 0;
    await assert.rejects(streamSummary(request, { fetcher: async () => { calls++; return factory(); } }), error);
    assert.equal(calls, 1);
  }
  const controller = new AbortController();
  let calls = 0;
  await assert.rejects(streamSummary(request, {
    signal: controller.signal,
    emit: (event) => { if (event.type === 'draft') controller.abort(); },
    fetcher: async () => { calls++; return response(answer(), [29]); }
  }), /canceled/i);
  assert.equal(calls, 1);
  await assert.rejects(streamSummary({ ...request, key: '' }, { fetcher: () => assert.fail() }), /Add a Gemini API key/);
});

test('only pre-stream HTTP 503 can repeat the unchanged request, using one shared attempt budget', async () => {
  const busy = (retryAfter) => new Response('untrusted 503 body', { status: 503, headers: retryAfter ? { 'Retry-After': retryAfter } : {} });
  const bad = () => response(answer(json.replace('"stack"', '"invalid scene"')));
  const ok = () => response(answer());
  async function run(responses, expectedError, inspect) {
    const events = [], calls = [];
    const result = streamSummary(request, {
      emit: (event) => events.push(event),
      fetcher: async (url, { body }) => {
        calls.push({ url, body });
        const next = responses[calls.length - 1];
        assert(next, 'Unexpected extra attempt');
        return next();
      }
    });
    if (expectedError) await assert.rejects(result, expectedError);
    else assert.deepEqual(await result, { deck, attempt: 2 });
    assert.equal(calls.length, responses.length);
    assert.deepEqual(events.filter(({ type }) => type === 'attempt').map(({ attempt }) => attempt), calls.map((_, i) => i + 1));
    assert(!JSON.stringify(events).includes('untrusted 503 body'));
    inspect?.(calls, events);
  }
  await Promise.all([
    run([() => busy('1'), ok], null, (calls, events) => {
      assert.deepEqual(calls[0], calls[1]);
      const delay = events.find(({ type }) => type === 'retry-wait').delay;
      assert(delay >= 1000 && delay <= 1200);
      const first = events.find(({ type, attempt }) => type === 'diagnostic' && attempt === 1).report;
      assert.match(first.checks.terminal, /HTTP 503.*before streaming/);
      assert.equal(first.cost, null);
      const second = events.find(({ type, attempt }) => type === 'diagnostic' && attempt === 2).report;
      assert.match(second.retryNote, /Repeated the same request.*Retry-After/);
      assert.equal(second.retry, null);
    }),
    run([busy, busy], /HTTP 503.*second attempt/, (_, events) => {
      const delay = events.find(({ type }) => type === 'retry-wait').delay;
      assert(delay >= 800 && delay <= 1200);
    }),
    run([busy, bad], /invalid summary on the retry after HTTP 503/),
    run([bad, busy], /HTTP 503.*second attempt/, (calls, events) => {
      assert.match(calls[1].body, /previous draft did not validate/);
      assert(!events.some(({ type }) => type === 'retry-wait'));
    }),
    run([() => busy('7')], /longer wait.*Wait before retry|longer wait.*Wait before trying/),
    run([() => busy(new Date(Date.now() + 60000).toUTCString())], /longer wait/),
    run([() => busy('1800000000000000000000000000000000000000000')], /longer wait/)
  ]);
});

test('backoff is canceled without sending the second attempt', async () => {
  const controller = new AbortController();
  let calls = 0, paused = false;
  await assert.rejects(streamSummary(request, {
    signal: controller.signal,
    emit: (event) => {
      if (event.type === 'retry-wait') {
        paused = true;
        setTimeout(() => controller.abort(), 15);
      }
    },
    fetcher: async () => { calls++; return new Response(null, { status: 503 }); }
  }), /canceled/i);
  assert.equal(paused, true);
  assert.equal(calls, 1);
});

test('debug captures exact answer after parser failure, reports real checks and sends the same retry diagnostic', async () => {
  const malformed = ' \n{"cards":[{"heading":"<b>unsafe</b>",!}],\n"tail":"still captured"} ';
  const valid = ` \n${json}\t`;
  const reports = [], requests = [];
  await streamSummary({ ...request, includeReasoning: true }, {
    emit: (event) => { if (event.type === 'diagnostic' && event.report.elapsedMs !== undefined) reports.push(event.report); },
    fetcher: async (_url, { body }) => {
      requests.push(JSON.parse(body));
      const text = requests.length === 1 ? malformed : valid;
      return response(line(envelope([{ text: text.slice(0, 37) }])) + line({
        ...envelope([{ thought: true, text: 'Not in answer', thoughtSignature: 'Never collect' },
          { text: text.slice(37) }], 'STOP'),
        usageMetadata: { promptTokenCount: 100, cachedContentTokenCount: 40, candidatesTokenCount: 10, thoughtsTokenCount: 5, totalTokenCount: 115 }
      }), [1, 17]);
    }
  });
  assert.deepEqual(reports.map((report) => report.capture), [malformed, valid].map((text) => ({ text, truncated: false })));
  assert.match(reports[0].checks.parse, /^Failed/);
  assert.match(reports[0].checks.schema, /^Skipped/);
  assert.match(reports[0].checks.local, /^Skipped/);
  assert.match(reports[1].checks.terminal, /^Passed/);
  assert.equal(reports[1].checks.schema, 'Passed');
  assert.equal(reports[1].checks.local, 'Passed');
  assert(requests[1].systemInstruction.parts[0].text.endsWith(reports[1].retry));
  assert(!reports[1].retry.includes('unsafe'));
  assert(reports[1].elapsedMs >= reports[1].responseMs);
  assert.equal(reports[1].cost, 56700);
});

test('diagnostics mark bounded, interrupted and locally simulated responses without inventing costs', async () => {
  const reports = [];
  const emit = (event) => { if (event.type === 'diagnostic' && event.report.elapsedMs !== undefined) reports.push(event.report); };
  const oversized = json + ' '.repeat(answerLimit);
  await assert.rejects(streamSummary(request, { emit, fetcher: async () => response(answer(oversized)) }), /after retrying/);
  assert.equal(reports.length, 2);
  assert.deepEqual(reports[0].capture, { text: oversized.slice(0, answerLimit), truncated: true });
  assert.match(reports[0].checks.parse, /^Skipped/);
  reports.length = 0;
  await assert.rejects(streamSummary(request, { emit, fetcher: async () => response(line(envelope([{ text: '{' }]))) }), /connection ended/);
  assert.equal(reports.length, 1);
  assert.equal(reports[0].complete, false);
  assert.equal(reports[0].capture.text, '{');
  assert.equal(reports[0].cost, null);
  reports.length = 0;
  await assert.rejects(streamSummary({ simulate: true }, { emit, fetcher: () => assert.fail('Local fixture must not call fetch') }), /after retrying/);
  assert.equal(reports.length, 2);
  assert.equal(reports[0].checks.schema, 'Passed');
  assert.equal(reports[1].checks.schema, 'Passed');
  assert.match(reports[1].checks.local, /^Failed.*cards length/);
  assert.match(reports[1].retry, /\(cards length\)/);
  assert(reports.every(({ simulated, cost, usage }) => simulated && cost === null && !usage));
});

test('pricing honors exact verified text rates, thought and cache counts, and missing usage', () => {
  const intro = new Date('2026-12-31T23:59:59Z'), standard = new Date('2027-01-01T00:00:00Z');
  const usage = tokenUsage({ promptTokenCount: 100, cachedContentTokenCount: 20, candidatesTokenCount: 20, thoughtsTokenCount: 10, totalTokenCount: 130, ignored: 'private' });
  for (const model of ['gemini-3.6-flash', 'gemini-3.8-flash']) {
    assert.equal(formatCost(estimateCost(usage, textRates(model, intro))), '$0.000174');
    assert.equal(formatCost(estimateCost(usage, textRates(model, standard))), '$0.000348');
  }
  assert.equal(estimateCost(usage, textRates('similar-unknown-model', intro)), null);
  const rate = textRates('gemini-3.5-flash-lite', intro);
  assert.equal(estimateCost({ ...usage, totalTokenCount: 131 }, rate), null);
  assert.equal(estimateCost({ promptTokenCount: 100 }, rate), null);
  assert.equal(estimateCost({ ...usage, toolUsePromptTokenCount: 5 }, rate), null);
  assert.equal(tokenUsage({ ...usage, cachedContentTokenCount: '20' }), null);
});

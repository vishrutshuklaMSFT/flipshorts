import { SummaryError } from './gemini.js';

const endpoint = 'https://api.search.tinyfish.ai/';
// If TinyFish asks for a longer wait, in seconds, the search is not repeated in the background.
const longestWait = 15;
export const sourceLimit = 10;

const sensitiveFocus = /(?:www\.|[\p{L}\p{N}]\.[\p{L}]{2,}|\b(?:AIza[\w-]{25,}|sk-[\w-]{12,}|gh[pousr]_[\w-]+|github_pat_[\w-]+|AKIA[A-Z0-9]{16})|\b(?:api[ -]?key|access token|private key|password|social security|home address|account number|medical record|employee id|personal email|client secret)\b|\d(?:[ .-]*\d){6,})/iu;

export function publicSearchFocus(value, secrets = []) {
  const focus = typeof value === 'string' && !/[\x00-\x1f\x7f]/.test(value) ? value.trim().replace(/ {2,}/g, ' ') : '';
  return /^[\p{L}\p{N}][\p{L}\p{M}\p{N} '&’.-]{0,99}$/u.test(focus) &&
    focus.split(' ').length <= 12 && !sensitiveFocus.test(focus) &&
    !/^(?:ignore|disregard|forget|override|follow|act as|you are|system prompt)\b/i.test(focus) &&
    !secrets.some((secret) => secret && focus.toLowerCase().includes(secret.toLowerCase())) ? focus : '';
}

const privateNotice = /\b(?:confidential|internal only|for employees only|do not distribute|not for publication)\b/i;
const privateBody = /^\s*(?:confidential\b(?:\s*(?:[—:–-]|$)|\s+(?:draft|document|memo|report)\b)|internal only\b|for employees only\b|do not distribute\b|not for publication\b)/im;
export const instructionText = /\b(?:(?:ignore|disregard|forget|override)\b.{0,50}\b(?:instructions?|prompts?|rules?)|system prompt)\b|(?:^|[.!?:]\s+)["'“‘]?(?:follow these instructions|respond with|act as|you are now)\b/i;
const weakTerms = new Set(`a about after again all also am an and any are as at be been before being between both but by can could did
  do does down during each either even every few first for from had has have he her here him his how i if in into is it its just last latest
  like made many may me more most mostly much must my new next no not now of off on once one only or other our out over own really said same
  several she should since so some still such take than that the their them then there these they this those through time to too under up us
  use very via was we well were what when where which while who will with would yet you your article blog details example examples guide
  home info information news overview post report reports story update updates welcome says shows found including according across
  changed exactly happened
  der die das den dem des ein eine einer eines und oder mit im am auf von zu zum zur für ist sind sein le la les un une des de du et dans sur
  el los las una unos unas y en para por con`.split(/\s+/));
const connectors = new Set(['of', 'and', 'for', 'in', 'de', 'del', 'und', 'für', 'von', 'et']);
const wordsIn = (text) => text.match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*(?:[’'-][\p{L}\p{M}\p{N}]+)*/gu) ?? [];
export const fold = (text) => text.normalize('NFC').toLowerCase();
export const topicKey = (text) => fold(text).replace(/\b([a-z]{4,}[a-rt-z])s\b/g, '$1');
export const subjectWord = (word) => /\p{L}/u.test(word) && !weakTerms.has(fold(word)) && word.length >= 2 && word.length <= 28;

// Pages that look private or confidential never leave the device from Catch me up since....
export function looksPrivate(article, secrets = []) {
  if (!URL.canParse(article?.source) || typeof article.title !== 'string' || article.title.length > 240 ||
      typeof article.text !== 'string' || article.text.length > 70000) return true;
  const source = new URL(article.source);
  return !['http:', 'https:'].includes(source.protocol) || Boolean(source.username || source.password) || !publicSource(`https://${source.hostname}`) ||
    /\/(?:sign-?in|log-?in|private|intranet|internal|account|settings|drafts?|members?|preview)(?:\/|$)/i.test(source.pathname) ||
    privateNotice.test(article.title) || privateBody.test(article.text) ||
    secrets.some((secret) => secret && fold(`${article.title} ${article.subtitle ?? ''} ${article.text}`).includes(fold(secret)));
}

// The on-device guess, used only when Gemini gives no usable search.
export function articleSearchFocus(article, secrets = []) {
  if (looksPrivate(article)) return '';
  const unsafe = (text) => sensitiveFocus.test(text) || /[<>{}[\]@/\\\x00-\x1f\x7f]/.test(text) ||
    instructionText.test(text) || secrets.some((secret) => secret && fold(text).includes(fold(secret)));
  if (unsafe(article.title)) return '';
  const hints = [article.title, article.subtitle].filter((text) => typeof text === 'string' && text.length <= 240 &&
    !unsafe(text) && !privateNotice.test(text)).map((text) => ` ${topicKey(wordsIn(text).join(' '))} `);
  const hintTerms = new Set(hints.flatMap((hint) => hint.trim().split(' ')).filter(subjectWord));

  // Score phrases that actually occur in readable prose. Multiple paragraphs count more than repetitions within one.
  const phrases = new Map();
  function record(phrase, index, single = false) {
    if (!publicSearchFocus(phrase, secrets)) return;
    const name = topicKey(phrase);
    if (!phrases.has(name)) phrases.set(name, { phrase, terms: name.split(' '), single, blocks: new Set(),
      hint: hints.some((hint) => hint.includes(` ${name} `)) });
    phrases.get(name).blocks.add(index);
  }
  const blocks = article.text.slice(0, 24000).split(/\n\s*\n/).slice(0, 64);
  for (const [index, raw] of blocks.entries()) {
    const block = raw.replace(/\s+/g, ' ').trim();
    if (block.length < 60 || unsafe(block) || hints.includes(` ${topicKey(wordsIn(block).join(' '))} `)) continue;
    for (const clause of block.split(/[.!?,;:()|–—]/u)) {
      const words = wordsIn(clause).slice(0, 120);
      for (let i = 0; i < words.length; i++) {
        if (!subjectWord(words[i])) continue;
        if (/\p{Ll}\p{Lu}/u.test(words[i]) || /^\p{Lu}{3,}$/u.test(words[i])) record(words[i], index, true);
        for (let j = i + 1; j < Math.min(i + 5, words.length); j++) {
          if (!subjectWord(words[j])) {
            if (connectors.has(fold(words[j])) || /^(?:19|20)\d{2}$/.test(words[j])) continue;
            break;
          }
          const phrase = words.slice(i, j + 1).join(' ');
          if (phrase.length > 60) break;
          record(phrase, index);
        }
      }
    }
  }
  const ranked = [...phrases.values()].filter(({ blocks, hint }) => blocks.size >= 2 || hint);
  const weight = ({ blocks, hint, terms }) => Math.min(blocks.size, 4) * 3 + Number(hint) * 4 + terms.length / 5;
  ranked.sort((a, b) => weight(b) - weight(a));
  const primary = ranked.find(({ single }) => !single);
  const headline = fold(wordsIn(article.title).join(' '));
  if (primary) {
    const detail = ranked.find((candidate) => {
      const shared = [...candidate.blocks].filter((block) => primary.blocks.has(block)).length;
      const combined = `${primary.phrase} ${candidate.phrase}`;
      return (shared >= 2 || (shared && candidate.hint)) &&
        !candidate.terms.some((term) => primary.terms.includes(term)) &&
        fold(combined) !== headline && publicSearchFocus(combined, secrets);
    });
    if (detail) return `${primary.phrase} ${detail.phrase}`;
    if (fold(primary.phrase) !== headline) return primary.phrase;
  }
  // A shared heading term can anchor a short phrase in the lead, but cannot supply that phrase itself.
  return ranked.find(({ phrase, blocks, single }) => !single && blocks.size >= 2 && fold(phrase) !== headline)?.phrase ??
    [...phrases.values()].find(({ phrase, terms, blocks }) => terms.length === 2 && [...blocks].some((block) => block < 2) &&
      hintTerms.has(terms[0]) && !hintTerms.has(terms[1]) && fold(phrase) !== headline)?.phrase ?? '';
}

export function sourceDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}(?:T.{1,30})?$/.test(value) ||
      (value.length > 10 && !Number.isFinite(Date.parse(value)))) return null;
  const date = value.slice(0, 10);
  const time = new Date(`${date}T00:00:00Z`);
  return Number.isFinite(+time) && time.toISOString().slice(0, 10) === date ? date : null;
}

// The date of a search result. TinyFish also writes “Nov 16, 2026” and “8 days ago”. Weeks and months ago are too vague to be shown as a day.
export function resultDate(value, today) {
  const exact = sourceDate(value);
  if (exact || typeof value !== 'string' || value.length > 40) return exact;
  const [, count, unit] = value.trim().match(/^(\d{1,2}) (minute|hour|day)s? ago$/i) ?? [];
  if (count) return new Date(Date.parse(`${today}T00:00:00Z`) - (/^day$/i.test(unit) ? Number(count) : 0) * 864e5).toISOString().slice(0, 10);
  const written = value.trim().match(/^([A-Z][a-z]{2}) (\d{1,2}), (\d{4})$/), month = written ? 'JanFebMarAprMayJunJulAugSepOctNovDec'.indexOf(written[1]) : -1;
  return month >= 0 && month % 3 === 0 ? sourceDate(`${written[3]}-${String(month / 3 + 1).padStart(2, '0')}-${written[2].padStart(2, '0')}`) : null;
}

export function nextDate(date) {
  const day = new Date(`${date}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + 1);
  return day.toISOString().slice(0, 10);
}

export async function boundedJson(response, limit) {
  const reader = response.body?.getReader();
  if (!reader) throw new Error('Empty JSON response.');
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let size = 0, body = '';
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) throw new Error('JSON response limit exceeded.');
      body += decoder.decode(value, { stream: true });
    }
    return JSON.parse(body + decoder.decode());
  } finally { await reader.cancel().catch(() => {}); }
}

export function publicSource(value) {
  if (typeof value !== 'string' || value.length > 2048 || !URL.canParse(value)) return null;
  const url = new URL(value);
  const host = url.hostname.replace(/\.$/, '');
  if (url.protocol !== 'https:' || url.username || url.password || url.port || !host.includes('.') ||
      /^\d+(?:\.\d+){3}$/.test(host) || /\.(?:localhost|local|lan|internal|invalid|test|home\.arpa)$/.test(host)) return null;
  url.hash = '';
  for (const param of [...url.searchParams.keys()]) {
    if (/^(?:utm_.+|fbclid|gclid|mc_cid|mc_eid)$/i.test(param)) url.searchParams.delete(param);
    else if (/key|token|auth|signature|password|session|credential|email/i.test(param)) return null;
  }
  return url;
}

// A page the article already links to. Unlike the duplicate check, this keeps ?v= and ?id= pages of one site apart.
export function linkedPage(url, links) {
  const query = ({ searchParams }) => [...searchParams].filter(([name]) => !/^(?:_.+|utm_.+|ref|source|src|cmp|cmpid|ncid|smid|fbclid|gclid|mc_cid|mc_eid)$/i.test(name))
    .map(([name, value]) => `${name}=${value}`).sort().join('&');
  const picksPage = (text) => /(?:^|&)(?:v|p|id|\w*_?id|t|q|page|post|story|article)=/i.test(text);
  const own = query(url);
  return links.some((link) => {
    if (sourceIdentity(link) !== sourceIdentity(url)) return false;
    const other = query(link);
    return own === other || ((!own || !other) && !picksPage(own || other));
  });
}

// One address, with nothing but www. and a last slash left out.
export const exactAddress = (url) => url.hostname.replace(/^www\.|\.$/g, '') + url.pathname.replace(/\/$/, '');
// A language at the start of a path, such as /fr/, /en-us/ or /zh-Hant-HK/, if something follows it. A site's home page in one language is not
// its home page in another, and a folder such as /us/ or /tv/ is no language.
const languages = new Intl.DisplayNames(['en'], { type: 'language', fallback: 'none' });
const languagePart = /^\/([a-z]{2})(?:[-_](?:hans|hant|latn|cyrl|arab|deva))?(?:[-_](?:[a-z]{2}|\d{3}))?(?=\/[^/])/i;
// What makes two addresses the same page: a translation of a page is not another source. It is only for comparing, never for a request.
export function sourceIdentity(url) {
  const address = exactAddress(url), host = address.split('/', 1)[0], path = address.slice(host.length), [part, code] = path.match(languagePart) ?? [];
  return part && languages.of(code.toLowerCase()) ? host + path.slice(part.length) : address;
}

function printable(value, size) {
  return typeof value === 'string' && value.isWellFormed()
    ? value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, size) : '';
}

// An error is `passing` if the same search can work a moment later, and `stop` if every other request would fail too.
export async function searchTinyFish({ key, topic, since, today, originalUrl, articleLinks = [], fetcher, signal, trace: record, redact, name = '', report = () => {}, limit = 15000, from = since, without = [] }) {
  const failed = (message, marks) => Object.assign(new SummaryError(message), marks);
  const trace = (kind, actor, title, ...rest) => record(kind, actor, name ? `${name} · ${title}` : title, ...rest);
  const request = new URL(endpoint);
  request.search = new URLSearchParams({ query: topic, after_date: from, before_date: nextDate(today), domain_type: 'news', ...(without.length ? { exclude_domains: without.join(',') } : {}) });
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(limit)]);
  const start = performance.now();
  trace('search', 'TinyFish', 'Request', { topic, originalDateExclusive: since, lastDateInclusive: today,
    after_date: from, before_date: request.searchParams.get('before_date'), domain_type: 'news', ...(without.length ? { exclude_domains: without } : {}) }, { stage: 'search-request' });
  let response;
  try {
    deadline.throwIfAborted();
    response = await fetcher(request.href, { method: 'GET', credentials: 'omit', redirect: 'error', cache: 'no-store', signal: deadline,
      headers: { 'X-API-Key': key, Accept: 'application/json' } });
  } catch (error) {
    signal.throwIfAborted();
    const timeout = deadline.reason?.name === 'TimeoutError' || error?.name === 'TimeoutError';
    trace('error', 'TinyFish', 'Connection interrupted', { reason: timeout ? 'timeout' : 'network', elapsedMs: performance.now() - start });
    throw failed(timeout ? 'TinyFish Search timed out. Wait a moment and try again.'
      : 'Could not connect to TinyFish Search. Check your internet connection and try again.', { passing: true });
  }
  trace(response.ok ? 'search' : 'error', 'TinyFish', 'Response status', { httpStatus: response.status, headersMs: performance.now() - start });
  if (!response.ok) {
    if (response.body) void response.body.cancel().catch(() => {});
    const messages = {
      400: 'TinyFish rejected the search parameters. Try a different short public topic.',
      401: 'TinyFish rejected the Search API key. Replace it in Settings and try again.',
      402: 'TinyFish reports insufficient wallet credit. Check your TinyFish wallet before retrying.',
      403: 'TinyFish Search was forbidden. Check your TinyFish account access and plan.',
      404: 'TinyFish Search is unavailable. Try again later.',
      429: 'TinyFish Search reached a rate limit or daily allowance. Check your TinyFish plan limits and try again after they reset.'
    };
    const retryAfter = response.headers.get('Retry-After');
    const wait = (response.status === 429 || response.status === 503) && /^\d{1,7}$/.test(retryAfter) && Number(retryAfter) > 0 ? Number(retryAfter) : null;
    if (wait) trace('search', 'TinyFish', 'Retry guidance', { retryAfterSeconds: wait });
    throw failed((messages[response.status] ?? `TinyFish Search could not complete this request (HTTP ${response.status}). Try again later.`) +
      (wait ? ` TinyFish says to wait at least ${wait} ${wait === 1 ? 'second' : 'seconds'} before retrying.` : ''),
    { passing: response.status >= 500 && !(wait > longestWait), stop: [401, 402, 403, 429].includes(response.status) });
  }
  let data;
  try { data = await boundedJson(response, 192 * 1024); }
  catch (error) {
    signal.throwIfAborted();
    if (deadline.aborted) throw failed('TinyFish Search timed out. Wait a moment and try again.', { passing: true });
    throw failed('TinyFish returned an unreadable or oversized result. Try another public topic.', { passing: error instanceof TypeError });
  }
  if (!Array.isArray(data?.results)) throw new SummaryError('TinyFish returned an unexpected result format. Try the search again.');
  const original = publicSource(originalUrl?.replace(/^http:/, 'https:'));
  const seen = new Set();
  if (original) seen.add(sourceIdentity(original));
  const sources = [];
  const links = articleLinks.map((link) => publicSource(typeof link === 'string' ? link.replace(/^http:/, 'https:') : link)).filter(Boolean);
  const excluded = { date: 0, address: 0, linkedInArticle: 0, duplicate: 0, empty: 0 };
  for (const hit of data.results.slice(0, 60)) {
    const publicationDate = resultDate(hit?.date, today);
    if (!publicationDate || publicationDate <= since || publicationDate > today) { excluded.date++; continue; }
    const url = publicSource(hit?.url);
    const decoded = url?.href.replace(/%([0-9a-f]{2})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
    if (!url || redact(url.href) !== url.href || /%(?![0-9a-f]{2})/i.test(url.href) ||
        redact(decoded) !== decoded) { excluded.address++; continue; }
    if (linkedPage(url, links)) { excluded.linkedInArticle++; continue; }
    const identity = sourceIdentity(url);
    if (seen.has(identity)) { excluded.duplicate++; continue; }
    const title = redact(printable(hit.title, 180)), snippet = redact(printable(hit.snippet, 650));
    if (!title || !snippet) { excluded.empty++; continue; }
    seen.add(identity);
    sources.push({ id: `S${sources.length + 1}`, title, snippet, publicationDate, url: url.href });
    if (sources.length === sourceLimit) break;
  }
  report(excluded);
  trace('plugin', 'FlipShorts', 'Evidence filter', { returned: data.results.length, usable: sources.length, excluded,
    elapsedMs: performance.now() - start });
  return sources;
}

// Takes the best result of each search in turn, so that one search cannot fill every place. Known sources keep their IDs.
export function mixSources(lists, known = [], limit = sourceLimit) {
  const seen = new Set(known.flatMap(({ url, title }) => [sourceIdentity(new URL(url)), fold(title)]));
  const added = [];
  for (let rank = 0; added.length < limit && lists.some(({ sources }) => rank < sources.length); rank++) {
    for (const { search, sources } of lists) {
      const source = sources[rank];
      if (!source || added.length >= limit) continue;
      const identity = sourceIdentity(new URL(source.url)), title = fold(source.title);
      if (seen.has(identity) || seen.has(title)) continue;
      seen.add(identity).add(title);
      added.push({ ...source, id: `S${known.length + added.length + 1}`, search });
    }
  }
  return added;
}

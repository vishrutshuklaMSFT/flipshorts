import { namedDates, readableDate } from './checks.js';
import { copyOf } from './compare.js';
import { endsWhole, plainWords, splitSentences, unspaced, wholeTitle } from './evidence.js';
import { boundedJson, exactAddress, instructionText, linkedPage, publicSource, sourceIdentity, subjectWord, topicKey } from './tinysearch.js';

// Opens the pages behind the search results Gemini chose, with TinyFish's TinyFetch, and keeps the parts that matter for this run.
// A page that can't be read, or turns out to be something else, never stops a run: its search result is used as before.

const endpoint = 'https://api.fetch.tinyfish.ai';
// In a real run, pages that opened took 1.3 seconds at most, and pages that didn't used up the whole limit. Later tries bring a longer one.
const shortPage = 4000;
const shortRequest = 10000;
const responseLimit = 8 * 1024 * 1024;
const longestPage = 200000;
const longestLine = 20000;
const longestSentence = 700;
// What Gemini gets, in characters: up to this much of one page, and of all pages in one round.
export const pageShare = 2000;
export const roundShare = 14000;
// With more than ten pages, each of them still gets this much.
export const leastShare = 1400;

const statusReasons = { 400: 'TinyFish rejected the request.', 401: 'TinyFish rejected the key.', 402: 'TinyFish reports insufficient wallet credit.',
  403: 'TinyFish does not allow this account to read pages.', 429: 'TinyFish reached a rate limit or daily allowance.' };

// Failures that can be over a moment later. A site that refuses, a missing page or an empty one stays that way.
const passingCodes = new Set(['timeout', 'target_unreachable', 'proxy_error']);
// One request for up to ten pages. Returns what TinyFish said about each address, in the same order. It never throws. `passing` marks a failure
// that is worth another try, and `stop` one that every other request would meet too, such as a rejected key.
export async function fetchPages({ key, urls, fetcher, signal, trace, pageTime = shortPage, requestTime = shortRequest }) {
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(requestTime)]);
  const start = performance.now();
  const elapsedMs = () => performance.now() - start;
  const none = (reason, marks, data) => {
    trace('error', 'TinyFish', 'Source pages · Not read', { reason, ...data, elapsedMs: elapsedMs() });
    return urls.map(() => ({ reason, ...marks }));
  };
  trace('search', 'TinyFish', 'Source pages · Request', { urls, format: 'markdown', per_url_timeout_ms: pageTime });
  let data;
  try {
    const response = await fetcher(endpoint, { method: 'POST', credentials: 'omit', redirect: 'error', cache: 'no-store', signal: deadline,
      headers: { 'X-API-Key': key, 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ urls, format: 'markdown', per_url_timeout_ms: pageTime }) });
    if (!response.ok) {
      if (response.body) void response.body.cancel().catch(() => {});
      return none(statusReasons[response.status] ?? 'TinyFish could not read pages right now.', response.status >= 500 ? { passing: true } : { stop: true }, { httpStatus: response.status });
    }
    data = await boundedJson(response, responseLimit);
  } catch (error) {
    const late = deadline.aborted || error?.name === 'TimeoutError', lost = error instanceof TypeError;
    return none(late ? 'The pages took too long.' : lost ? 'The connection to TinyFish failed.' : 'TinyFish sent an unreadable or oversized answer.', late || lost ? { passing: true } : {});
  }
  const pages = Array.isArray(data?.results) ? data.results : [], errors = Array.isArray(data?.errors) ? data.errors : [];
  trace('search', 'TinyFish', 'Source pages · Response', { httpStatus: 200, pages: pages.length, errors: errors.length, elapsedMs: elapsedMs() });
  const same = (a, b) => a === b || (URL.canParse(a) && URL.canParse(b) && exactAddress(new URL(a)) === exactAddress(new URL(b)) && new URL(a).search === new URL(b).search);
  return urls.map((url) => {
    const page = pages.find((item) => same(item?.url, url));
    if (typeof page?.text === 'string' && page.text.trim()) {
      return { text: page.text, title: page.title, finalUrl: page.final_url, published: page.published_date, latencyMs: Number.isFinite(page.latency_ms) ? page.latency_ms : undefined };
    }
    const { error: code, status } = errors.find((item) => same(item?.url, url)) ?? {};
    return { reason: typeof code === 'string' && /^[a-z_]{3,40}$/.test(code) ? code : page ? 'empty_content' : 'no answer for this page',
      ...(passingCodes.has(code) || (code === 'target_http_error' && status >= 500) ? { passing: true } : {}) };
  });
}

const entities = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", nbsp: ' ' };
// Every pattern is bounded, because a page can hold anything.
const plainLine = (line) => line.replace(/!\[[^\]\n]{0,400}\]\([^)\n]{0,2000}\)/g, '')
  .replace(/\[([^[\]\n]{0,400})\]\([^()\s]{0,2000}(?:\([^()\s]{0,200}\)[^()\s]{0,500})?(?:\s+"[^"\n]{0,300}")?\)/g, '$1')
  .replace(/\[\^?\d{1,3}\]|<\/?[a-z][^<>]{0,400}>/gi, '').replace(/[*_]{2,}|`/g, '')
  .replace(/(^|[\s("'“‘])[*_](?=\S)/g, '$1').replace(/(\S)[*_](?=$|[\s.,;:!?)"'”’])/g, '$1')
  .replace(/\\([\\`*_{}[\]()#+\-.!|>~$])/g, '$1').replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, name) => entities[name])
  .replace(/[\u0000-\u001f\u007f\u00a0\s]+/g, ' ').trim();

// The paragraphs and list items of a page. Headings, tables, code, pictures and link addresses are left out.
function paragraphs(markdown) {
  const blocks = [];
  let open = '', fence = '';
  const close = () => {
    if (open) blocks.push(open);
    open = '';
  };
  for (const raw of markdown.slice(0, longestPage).toWellFormed().split(/\r\n?|\n/)) {
    const mark = raw.match(/^\s{0,3}(```|~~~)/)?.[1];
    if (mark && (!fence || fence === mark)) {
      fence = fence ? '' : mark;
      close();
      continue;
    }
    if (fence) continue;
    if (/^\s*$|^\s{0,3}(?:#{1,6}\s|\||\[[^\]]{1,80}\]:\s)|^\s{0,3}(?:[-*_=]\s*){3,}$/.test(raw)) {
      close();
      continue;
    }
    const item = raw.match(/^\s*(?:(?:[-*+•]|\d{1,3}[.)]|>+)\s+)+/)?.[0] ?? '';
    // A heading inside a line runs into the sentence after it, so that sentence is not used.
    const [start, ...glued] = plainLine(raw.slice(item.length, longestLine)).split(/(?:^|\s)#{1,6}\s/);
    const line = [start, ...glued.map((text) => splitSentences(text).slice(1).join(' '))].filter(Boolean).join(' ').trim();
    if (!line) continue;
    // A byline, a caption or a menu entry on a line of its own does not belong to the sentence below it.
    if (item || open.length > 2000 || (open && !endsWhole(open) && open.length < 60 && /^["'“‘(]*\p{Lu}/u.test(line))) close();
    open += `${open ? ' ' : ''}${line}`;
  }
  close();
  return blocks;
}

// Scripts without spaces between words are compared letter by letter.
const units = (text) => plainWords(text).flatMap((word) => unspaced.test(word) ? [...word] : [word]);
const runLength = (text) => unspaced.test(text) ? 8 : 5;
function runs(words, length) {
  const found = new Set();
  for (let i = 0; i + length <= words.length; i++) found.add(words.slice(i, i + length).join(' '));
  return found;
}
const terms = (text) => new Set(plainWords(text).flatMap((word) => unspaced.test(word) ? [...word].slice(1).map((letter, i) => [...word][i] + letter) : subjectWord(word) ? [topicKey(word)] : []));

// The complete sentences of a page in their order. A sentence that reads like an instruction, or holds an address, is never passed on.
function sentencesIn(blocks, redact) {
  const all = [], seen = new Set();
  for (const [block, text] of blocks.entries()) {
    for (const found of splitSentences(text)) {
      const sentence = found.length > longestSentence ? '' : redact(found);
      const usable = endsWhole(sentence) && !seen.has(sentence) && (unspaced.test(sentence) ? sentence.length >= 8 : sentence.split(' ').length >= 4) &&
        !instructionText.test(sentence) && !/https?:\/\/|[^\s@]{1,64}@[^\s@]{1,190}\.\p{L}/iu.test(sentence);
      if (usable) seen.add(sentence);
      all.push({ sentence, block, usable });
    }
  }
  return all;
}

// Picks what this run needs from a long page: how it opens, the place the search result came from, and the sentences that share the most
// with the questions and the subject. Everything keeps its order, and a gap starts a new passage.
function choose(all, { title, extract, wanted, share }) {
  const picked = new Set();
  let left = share;
  const take = (i) => {
    const item = all[i];
    if (!item?.usable || picked.has(i) || item.sentence.length + 1 > left) return false;
    picked.add(i);
    left -= item.sentence.length + 1;
    return true;
  };
  const length = runLength(extract), known = runs(units(extract), length);
  const near = all.flatMap(({ sentence }, i) => [...runs(units(sentence), length)].some((run) => known.has(run)) ? [i] : []);
  const total = all.reduce((sum, { sentence, usable }) => sum + (usable ? sentence.length + 1 : 0), 0);
  const first = Math.max(0, all.findIndex(({ sentence, usable }) => usable && sentence.length >= 40));
  const lead = all.slice(first).filter(({ usable }) => usable).slice(0, 3).map(({ sentence }) => sentence);
  if (total <= share) for (const i of all.keys()) take(i);
  else {
    for (const i of [first, first + 1, ...near]) take(i);
    // The search result may have cut off the sentences on either side.
    for (const i of near) for (const j of [i - 1, i + 1]) if (all[j]?.block === all[i].block) take(j);
    const held = all.map(({ sentence, usable }) => usable ? terms(sentence) : new Set());
    const common = new Map();
    for (const set of held) for (const term of set) common.set(term, (common.get(term) ?? 0) + 1);
    const weights = new Map();
    for (const [text, weight] of [...wanted.map((text) => [text, 2]), [title, 1.5]]) for (const term of terms(text)) weights.set(term, Math.max(weights.get(term) ?? 0, weight));
    const scored = all.flatMap(({ sentence, usable }, i) => {
      const score = usable ? [...held[i]].reduce((sum, term) => sum + (weights.get(term) ?? 0) / Math.sqrt(common.get(term)), 0) / (1 + sentence.length / 400) : 0;
      return score > 0 ? [{ i, score }] : [];
    }).sort((a, b) => b.score - a.score || a.i - b.i);
    // The sentence before gives a name to its "it" and "they".
    for (const { i } of scored) if (take(i) && all[i - 1]?.block === all[i].block) take(i - 1);
  }
  const passages = [];
  for (const i of [...picked].sort((a, b) => a - b)) {
    if (picked.has(i - 1) && passages.length) passages[passages.length - 1] += `${/[。！？｡]$/.test(all[i - 1].sentence) ? '' : ' '}${all[i].sentence}`;
    else passages.push(all[i].sentence);
  }
  return { passages, lead: lead.join(' '), total };
}

// Whether the page is the one the search result came from. A sign-in page, a cookie wall or a home page is not.
function fits(all, { title, extract }) {
  const text = all.map(({ sentence }) => sentence).join(' ');
  const length = runLength(extract), known = runs(units(extract), length);
  if ([...runs(units(text), length)].some((run) => known.has(run))) return true;
  const names = [...terms(title)], body = terms(text);
  return names.length >= 2 && !unspaced.test(title) && names.filter((name) => body.has(name)).length * 2 >= names.length;
}

// The dates a page prints at its top, on a short line of their own, as a byline does. Further down, lists of other articles have dates too.
const headLength = 1000;
const bylineLength = 60;
function printedDates(text) {
  const found = [];
  let at = 0;
  for (const line of text.slice(0, headLength + 4000).split(/\r\n?|\n/)) {
    if (at >= headLength) break;
    at += line.length + 1;
    const plain = plainLine(line.slice(0, longestLine));
    if (plain.length <= bylineLength) found.push(...[...namedDates(plain)].filter(({ day }) => day).map(({ date }) => date));
  }
  return found;
}
// The publication date of a page. What the page itself prints counts more than what TinyFish says, except for today's date, which can be a clock.
function publishedOn(page, source, today) {
  const given = readableDate(page.published), printed = printedDates(page.text);
  const agreed = [given, source.publicationDate].find((date) => date && printed.includes(date));
  const own = agreed ? undefined : printed.find((date) => date !== today);
  return { date: agreed ?? own ?? given, given, ...(own && [given, source.publicationDate].some((date) => date && date !== own) ? { disagrees: own } : {}) };
}

// Decides what one answer from TinyFetch is worth for one source. `result` is read, failed or other. `leave` says why a source must go.
export function usePage(page, source, { since, today, originalUrl, articleText, links = [], wanted, share, redact }) {
  if (page.reason) return { result: 'failed', reason: page.reason };
  const at = publicSource(page.finalUrl), latencyMs = page.latencyMs;
  if (!at) return { result: 'other', reason: 'it led to an address FlipShorts does not open', latencyMs };
  const toPublic = (link) => publicSource(typeof link === 'string' ? link.replace(/^http:/, 'https:') : link);
  const original = toPublic(originalUrl);
  if ((original && sourceIdentity(at) === sourceIdentity(original)) || linkedPage(at, links.map(toPublic).filter(Boolean))) {
    return { result: 'other', leave: 'linked', reason: 'it leads to this article, or to a page the article links to', latencyMs };
  }
  const about = { title: source.title, extract: source.original };
  const all = sentencesIn(paragraphs(page.text), redact);
  if (!all.some(({ usable }) => usable) || !fits(all, about)) return { result: 'other', reason: 'its text does not match the search result', latencyMs };
  // A copy at another address has other links, so its words have to give it away.
  const copy = copyOf(all.map(({ sentence }) => sentence).join(' '), articleText);
  if (copy) return { result: 'other', leave: 'copy', reason: `it is a copy of this article: ${copy.ofPage}% of its text is in the article, and ${copy.ofArticle}% of the article is on it`, latencyMs };
  const { passages, lead, total } = choose(all, { ...about, wanted, share });
  if (!passages.length) return { result: 'other', reason: 'it has no complete sentence FlipShorts can use', latencyMs };
  const { date: published, given, disagrees } = publishedOn(page, source, today);
  const dates = { pageDate: given ?? (page.published ? 'not readable' : 'not given'), searchDate: source.publicationDate,
    ...(disagrees ? { printedOnPage: disagrees, note: 'The page prints another date than TinyFish gives. The printed one counts.' } : {}) };
  const facts = { ...dates, charactersFound: total, charactersUsed: passages.join('').length, latencyMs };
  if (published && published <= since) return { result: 'read', leave: 'date', reason: 'the page says it was published on or before the article’s date', ...facts };
  const date = published && published <= today && published !== source.publicationDate ? published : undefined;
  const own = typeof page.title === 'string' ? redact(plainLine(page.title.slice(0, longestLine))) : '', title = instructionText.test(own) || /https?:\/\//i.test(own) ? '' : wholeTitle(source.title, own);
  return { result: 'read', passages, lead, ...(title ? { title } : {}), ...(date ? { date } : {}), ...facts };
}

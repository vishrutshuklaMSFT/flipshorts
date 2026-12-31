import { fold } from './tinysearch.js';

// What a search result really says. TinyFish cuts a short window out of a page, so a snippet mostly starts and ends inside a
// sentence, and half a sentence can mean the opposite of the whole one. Only complete sentences count as evidence, and the title.

const segmenter = new Intl.Segmenter('en', { granularity: 'sentence' });
const closers = `["'”’»)\\]]*`;
const terminator = new RegExp(`[.!?。！？｡।॥؟۔።።။៕]${closers}$`, 'u');
const trailingOff = new RegExp(`(?:…|\\.\\.\\.)${closers}$`, 'u');
// Scripts written without a mark at the end of a sentence.
const unmarked = /[\p{Script=Thai}\p{Script=Lao}]["'”’»)\]]*$/u;
export const unspaced = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;
// A full stop after one of these does not have to end a sentence.
const abbreviation = /(?:^|[\s("'“‘])(?:\p{Lu}|(?:\p{L}\.)+\p{L}|Mrs?|Ms|Dr|Prof|St|Sr|Jr|Inc|Ltd|Corp|Co|Bros|No|Nr|Vol|Fig|Gen|Sen|Rep|Gov|Lt|Col|Sgt|vs|etc|approx|bzw|usw|ca|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)\.$/u;
// German writes every noun with a capital, so there a capital does not show where a sentence starts.
const german = /(?:^|\s)(?:der|und|nicht|ist|eine[mnrs]?|dem|mit|von|wurden?|für|auf|sich|auch)(?=\s)/g;

const tidy = (text) => text.replace(/!?\[([^\]]*)\]\([^\s)]*\)?/g, '$1').replace(/[*_]{2,}|`/g, '').replace(/\s+/g, ' ').trim();

// Snippets can be stitched together, so a full stop can be followed by a small letter. A short word before it may be an abbreviation.
const stitched = /(?<=\p{L}{4}[.!?]["'”’»)\]]*\s)(?=\p{Ll})(?<!\b(?:approx|dept|govt|incl|assn|intl|natl)\.\s)/iu;

export function splitSentences(text) {
  const parts = [];
  for (const { segment } of segmenter.segment(text)) {
    for (const piece of segment.split(stitched)) {
      if (parts.length && abbreviation.test(parts.at(-1).trim())) parts[parts.length - 1] += piece;
      else parts.push(piece);
    }
  }
  return parts.map((part) => part.trim()).filter(Boolean);
}

// A search result often has only the start of a long title.
export const cutOff = (title) => trailingOff.test(title);
export const endsWhole = (text) => terminator.test(text) && !trailingOff.test(text);

// Whether a snippet's first words can start a sentence. When that can't be told, as in scripts without capitals, the answer is no.
function startsWhole(sentence) {
  const first = sentence.match(/^["'“‘«(¿¡]*(.)/u)?.[1] ?? '';
  const lost = (sentence.match(/”/g) ?? []).length > (sentence.match(/“/g) ?? []).length || (sentence.match(/"/g) ?? []).length % 2;
  return /[\p{Lu}\p{Lt}]/u.test(first) && !lost && new Set(sentence.match(german)).size < 2;
}

const bare = (word) => fold(word).replace(/[‘’]/g, "'").replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
const siteName = /\s+[-|–—·]\s+[^-|–—·]+$/;

// A page's title often runs straight into its first sentence. Returns what follows it, or null if the text does not start with it.
// A short title or the last words of one could be there by accident, unless the page marks it as a heading.
function afterTitle(text, title, marked) {
  const words = [...text.matchAll(/\S+/g)].map((match) => ({ word: bare(match[0]), end: match.index + match[0].length }));
  for (const name of [title, title.replace(siteName, '')]) {
    const own = name.split(/\s+/).map(bare).filter(Boolean);
    for (let from = 0; from < own.length; from++) {
      const tail = own.slice(from);
      if (tail.length < 3 && !(marked && from === 0) && !(unspaced.test(tail.join('')) && tail.join('').length >= 8)) break;
      if (!tail.every((word, i) => words[i]?.word === word)) continue;
      const rest = text.slice(words[tail.length - 1].end).replace(/^[\s\-|–—:·.]+/, '');
      if (!rest) return '';
      const [first] = splitSentences(rest);
      if (/^["'“‘«(¿¡]*[\p{Lu}\p{Lt}\p{Lo}\p{N}]/u.test(rest) && (unspaced.test(first) || first.split(/\s+/).length >= 5)) return rest;
    }
  }
  return null;
}

// The whole title of a page, if the search result has only the start of it. The page's own title has to begin with the same words, and the name of the
// site at its end goes. Otherwise an empty string.
const longestTitle = 180;
export function wholeTitle(cut, title) {
  const start = plainWords(cut);
  if (!cutOff(cut) || !title || start.join(' ').length < 12) return '';
  const continues = (text) => {
    const words = plainWords(text);
    return start.every((word, i) => i === start.length - 1 ? words[i]?.startsWith(word) : words[i] === word) && words.join(' ').length > start.join(' ').length;
  };
  let whole = title.trim();
  for (const name of [siteName, /\s+[|·]\s+[^|·]+$/]) if (continues(whole.replace(name, ''))) whole = whole.replace(name, '');
  return continues(whole) && !cutOff(whole) && whole.length <= longestTitle ? whole : '';
}

// The complete sentences of a snippet, in their own words.
export function wholeSentences({ title, snippet }) {
  const whole = [];
  // A heading runs into the text after it, so the sentence it is stuck to is not used, unless the heading is the title.
  for (const [i, block] of snippet.split(/(?:^|(?<=\s))#{1,6}\s+/).entries()) {
    const text = tidy(block);
    if (!text) continue;
    const rest = afterTitle(text, title, i > 0);
    const sentences = splitSentences(rest ?? text);
    whole.push(...sentences.filter((sentence, at) => endsWhole(sentence) && (at > 0 || rest !== null || (i === 0 && startsWhole(sentence)))));
  }
  return whole;
}

export const plainWords = (text) => text.split(/\s+/).map(bare).filter(Boolean);
export const sameWords = (a, b) => plainWords(a).join(' ') === plainWords(b).join(' ');

// Everything a source says: the complete sentences of its search result, and the passages of its page if that was read.
const said = ({ snippet, page = [] }) => [snippet, ...page];

// A card's text as a complete sentence, or '' if it stops in the middle of one. A missing full stop is added only if the source ends there too.
export function finished(text, source) {
  const copy = text.trim();
  if (endsWhole(copy) || unmarked.test(copy)) return copy;
  const last = plainWords(copy).slice(-3).join(' ');
  const { title } = source;
  const ends = [title, title.replace(siteName, ''), ...said(source).flatMap(splitSentences)].map((sentence) => plainWords(sentence).join(' '));
  if (/[\p{L}\p{N}]["'”’»)\]]*$/u.test(copy) && last.includes(' ') && ends.some((sentence) => sentence === last || sentence.endsWith(` ${last}`))) {
    return `${copy}${/\p{Script=Devanagari}/u.test(copy) ? '।' : unspaced.test(copy) ? '。' : '.'}`;
  }
  return '';
}

// Whether a text uses the source's own words for long enough to count as a quote.
export function repeatsSource(text, source) {
  const words = plainWords(text), evidence = [source.title, ...said(source)].map((part) => ` ${plainWords(part).join(' ')} `);
  return words.some((_, i) => i + 8 <= words.length && evidence.some((part) => part.includes(` ${words.slice(i, i + 8).join(' ')} `)));
}

export const shorten = (text, limit) => {
  if (text.length <= limit) return text;
  const cut = text.slice(0, limit - 1);
  return `${(unspaced.test(cut) ? cut.replace(/[\ud800-\udbff]$/, '') : cut.slice(0, Math.max(0, cut.lastIndexOf(' ')))).replace(/[\s,;:–—-]+$/, '')}…`;
};

// Words that show an accusation is contested. English only: elsewhere the reviewer has to notice it without this hint.
const contested = /\b(?:den(?:y|ies|ied|ying)(?!\s+(?:access|entry|service))|disput(?:e|es|ed|ing)|refut(?:e|es|ed|ing)|reject(?:s|ed|ing)? (?:the|that|those|these|any|all) (?:claims?|allegations?|accusations?|charges?))\b/i;
export const contests = (text) => contested.test(text);
// Words with which a sentence says that something was asked for, planned, alleged or judged by somebody, and not that it happened. English only as well.
const attributed = /\b(?:ask|call|urg|demand|request|order|plan|propos|want|seek|sought|expect|intend|would|could|might|should|will|alleg|accus|claim|sa(?:y|id)|tell|told|accord|report|stat(?:e[sd]?|ing)\b|su(?:e[sd]?|ing)\b|argu|suspect|believ|think|thought|consider|warn|critici)/i;
export const attributes = (text) => attributed.test(text) || /\bmay\b/.test(text);

// Every sentence of a source that the reviewer sees, each with an ID of its own, such as S3.2. S3.0 is the title. A proof is one of these
// IDs, so it can only point at the source and never repeat the card. Text on a page that looks like such an ID is taken out.
const idMark = /\[S\d{1,3}\.\d{1,4}\]\s*/g;
export function numbered({ id, title, snippet, page }) {
  let next = 0;
  const entry = (text) => ({ id: `${id}.${next++}`, text: text.replace(idMark, '') });
  return { title: entry(title), passages: (page ?? [snippet]).map((passage) => splitSentences(passage).map(entry)).filter((passage) => passage.length) };
}
export const withIds = (sentences) => sentences.map(({ id, text }) => `[${id}] ${text}`).join(' ');
// The sentence behind an ID, with the passage it stands in. The title belongs to every passage. Undefined if this source has no such sentence.
export function sentenceById(source, id) {
  const wanted = typeof id === 'string' ? id.trim().replace(/^\[|\]$/g, '') : '';
  const { title, passages } = numbered(source);
  if (title.id === wanted) return { ...title, passage: -1, at: 0 };
  for (const [passage, sentences] of passages.entries()) {
    const at = sentences.findIndex((sentence) => sentence.id === wanted);
    if (at >= 0) return { ...sentences[at], passage, at, sentences: sentences.map(({ text }) => text) };
  }
  return undefined;
}

// Whether a sentence makes sense without the one before it. One that starts with a word such as “It”, “She” or “This” points back. English only.
const when = '(?!\\s+(?:morning|afternoon|evening|week|weekend|month|quarter|spring|summer|autumn|fall|winter|year)\\b)';
const pointsBack = new RegExp(`^["'“‘«(]*(?:it|its|he|his|him|she|her|they|their|them|these|those|such|(?:this|that)${when})\\b`, 'i');
export const standsAlone = (text) => !pointsBack.test(text);

const longestCopy = 350;
const longestWithDenial = 700;
// A sentence as it stands in its passage. If one of the next two contests it, it is quoted up to there, and not at all if that is too long.
function quoteAt(sentences, at, before = false) {
  const until = (contests(sentences[at]) ? undefined : [1, 2].find((step) => contests(sentences[at + step] ?? ''))) ?? 0;
  const text = (from) => sentences.slice(from, at + until + 1).join(' ');
  if (until && text(at).length > longestWithDenial) return undefined;
  let from = at;
  while (before && from > 0 && text(from - 1).length <= longestCopy) from--;
  return text(from);
}
const inOwnWords = ({ title }, copy, limit) => ({ heading: title, copy: shorten(copy, limit), keyword: shorten(title, 24) });

// A card in the source's own words: its title, and one complete sentence. Nothing in it is Gemini's. The sentence is the first of `ids` that will do,
// and otherwise the one closest to what the card said, or one at least half as close. `unfit` says which sentences won't do. `keep` is something the
// source says that must be on the card, such as a denial. Then the sentences right before it come along.
export function ownWords(source, { heading, copy }, keep = '', { ids = [], unfit = () => false } = {}) {
  if (cutOff(source.title)) return undefined;
  const card = new Set(plainWords(`${heading} ${copy}`));
  const passages = said(source).map(splitSentences);
  const as = (text) => text === undefined ? undefined : inOwnWords(source, text, longestWithDenial);
  if (keep) {
    const wanted = plainWords(keep).join(' ');
    for (const sentences of passages) {
      const at = sentences.findIndex((sentence) => ` ${plainWords(sentence).join(' ')} `.includes(` ${wanted} `));
      if (at >= 0 && sentences[at].length <= longestWithDenial) return as(quoteAt(sentences, at, true));
    }
    return undefined;
  }
  const named = ids.map((id) => sentenceById(source, id)).filter((found) => found?.sentences && !unfit(found.text, found.id) && quoteAt(found.sentences, found.at) !== undefined);
  const best = named[0] ?? passages.flatMap((sentences) => sentences.map((sentence, at) => ({ sentences, at, shared: new Set(plainWords(sentence).filter((word) => card.has(word))).size })))
    .sort((a, b) => b.shared - a.shared).find(({ sentences, at, shared }, _, [closest]) => !unfit(sentences[at]) && shared * 2 >= closest.shared);
  if (!best) return undefined;
  const text = quoteAt(best.sentences, best.at);
  return text === best.sentences[best.at] ? inOwnWords(source, text, longestCopy) : as(text);
}

// The card for a result that had none: the sentence the reviewer named as the news, word for word. Without one, the headline, if the reviewer
// says that it tells the news by itself. A title that is cut off can't be the heading of a card.
export function newsCard(source, id, titleSaysIt) {
  if (cutOff(source.title)) return undefined;
  const found = sentenceById(source, id);
  if (!found?.sentences) return found || titleSaysIt ? headlineCard(source) : undefined;
  const text = quoteAt(found.sentences, found.at);
  return text === undefined ? undefined : inOwnWords(source, text, longestWithDenial);
}

// A headline that states the news in full, by itself.
function headlineCard({ title }) {
  const whole = !cutOff(title) && (unspaced.test(title) ? title.length >= 8 : plainWords(title).length >= 5);
  return whole ? { heading: title, copy: '', keyword: shorten(title, 24), headline: true } : undefined;
}

// Names in the text of two cards that hardly anything else would share, such as a code name or a company that the article never
// mentions. They are only a hint for the reviewer, never a decision.
const properName = /^\p{Lu}[\p{L}\p{N}]*(?:[-’'][\p{L}\p{N}]+)*$/u;
const calendar = /^(?:january|february|march|april|june|july|august|september|october|november|december|(?:mon|tues|wednes|thurs|fri|satur|sun)day)$/;
export function rareNames(texts, known) {
  const common = new Set(plainWords(known.join(' ')).flatMap((word) => word.split('-')));
  const names = new Set();
  for (const text of texts) {
    for (const sentence of splitSentences(text)) {
      for (const [i, raw] of sentence.split(/\s+/).entries()) {
        const word = raw.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').split('-')[0].replace(/['’]s$/, '');
        // In a headline every word can start with a capital, so there and at the start of a sentence it takes a second one.
        if (word.length >= 3 && (/\p{L}.*\p{Lu}/u.test(word) || (i > 0 && properName.test(word) && endsWhole(sentence))) && !common.has(bare(word)) && !calendar.test(bare(word))) names.add(bare(word));
      }
    }
  }
  return names;
}

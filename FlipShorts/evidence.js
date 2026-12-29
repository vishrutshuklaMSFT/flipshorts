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
// The sentence in which a source reports a denial, if there is one.
export const denialIn = (source) => said(source).flatMap(splitSentences).find(contests) ?? '';

const longestCopy = 350;
// A card in the source's own words: its title, and the complete sentence closest to what the card said. Nothing in it is Gemini's.
// `keep` is something the source says that must be on the card, such as a denial. Then the sentences right before it come along.
export function ownWords(source, { heading, copy }, keep = '') {
  const card = new Set(plainWords(`${heading} ${copy}`));
  const passages = said(source).map(splitSentences);
  const as = (text) => ({ heading: shorten(source.title, 82), copy: shorten(text, longestCopy), keyword: shorten(source.title, 24) });
  if (keep) {
    const wanted = plainWords(keep).join(' ');
    for (const sentences of passages) {
      const at = sentences.findIndex((sentence) => ` ${plainWords(sentence).join(' ')} `.includes(` ${wanted} `));
      if (at < 0 || sentences[at].length > longestCopy) continue;
      let text = sentences[at];
      for (let i = at - 1; i >= 0 && sentences[i].length + 1 + text.length <= longestCopy; i--) text = `${sentences[i]} ${text}`;
      return as(text);
    }
    return undefined;
  }
  const [best] = passages.flatMap((sentences) => sentences.map((sentence, i) => ({ sentence, next: sentences[i + 1] ?? '', shared: new Set(plainWords(sentence).filter((word) => card.has(word))).size })))
    .sort((a, b) => b.shared - a.shared);
  if (!best) return undefined;
  // An accusation is not quoted without the denial that follows it.
  const denied = !contests(best.sentence) && contests(best.next) && best.sentence.length + 1 + best.next.length <= longestCopy;
  return as(denied ? `${best.sentence} ${best.next}` : best.sentence);
}

// A source whose title is all that could be read. It becomes a card only if the reviewer says that the title states the news in full.
export function headlineCard({ title }) {
  const whole = !trailingOff.test(title) && (unspaced.test(title) ? title.length >= 8 : plainWords(title).length >= 5);
  return whole ? { heading: title, copy: '', keyword: shorten(title, 24), headline: true } : undefined;
}

// Names in the text of two cards that hardly anything else would share, such as a code name or a company that the article never
// mentions. They are only a hint for the reviewer, never a decision.
const properName = /^\p{Lu}[\p{L}\p{N}]*(?:[-’'][\p{L}\p{N}]+)*$/u;
export function rareNames(texts, known) {
  const common = new Set(plainWords(known.join(' ')).flatMap((word) => word.split('-')));
  const names = new Set();
  for (const text of texts) {
    for (const sentence of splitSentences(text)) {
      for (const [i, raw] of sentence.split(/\s+/).entries()) {
        const word = raw.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').split('-')[0];
        // In a headline every word can start with a capital, so there and at the start of a sentence it takes a second one.
        if (word.length >= 3 && (/\p{L}.*\p{Lu}/u.test(word) || (i > 0 && properName.test(word) && endsWhole(sentence))) && !common.has(bare(word))) names.add(bare(word));
      }
    }
  }
  return names;
}

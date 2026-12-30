import { namedDates } from './checks.js';
import { plainWords, rareNames, splitSentences, unspaced } from './evidence.js';
import { fold, subjectWord, topicKey } from './tinysearch.js';

// What code can tell by comparing words, names, numbers and dates: what an article is mainly about, whether a page is a copy of it, and
// which results may tell the same news. None of it judges meaning. It decides only where the text leaves no doubt, and otherwise asks Gemini.

const spaced = (text) => ` ${fold(text ?? '').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim()} `;
const contains = (text, name) => unspaced.test(name) ? text.includes(name.trim()) : text.includes(name);
// The words that carry meaning, without case, a plural s or a hyphen.
export const contentWords = (text) => new Set(plainWords(text).flatMap((word) => word.split('-')).filter(subjectWord).map(topicKey));
const shared = (a, b) => [...a].filter((item) => b.has(item));

// How a name can stand in a text: in full, and without its version number.
function formsOf(name) {
  const full = spaced(name), letters = spaced(name.replace(/\S*\d\S*/g, ' '));
  return [...new Set([full, letters])].filter((form) => form.trim().length > 1);
}
function mentions(name, text) {
  const words = name.trim().split(/\s+/), folded = spaced(text), last = words.at(-1);
  // People are often called by their last name only. With its capital, so that “the bridge” does not count as the name of one.
  const alone = words.length > 1 && !/\d/.test(name) && /^\p{Lu}.{3}/u.test(last) ? text.split(new RegExp(`(?<![\\p{L}\\p{N}])${last.replace(/[^\p{L}\p{N}-]/gu, '.')}(?![\\p{L}\\p{N}])`, 'u')).length - 1 : 0;
  return Math.max(alone, ...formsOf(name).map((form) => folded.split(unspaced.test(form) ? form.trim() : form.trimEnd()).length - 1));
}

// Which of the names the article is mainly about. A name in the headline or the theme is one of them, and so is one that comes up often.
// The others are mentioned along the way.
const mainShare = .4;
export function sortNames(specifics, { title, theme, text }) {
  const head = `${spaced(title)}${spaced(theme)}`;
  const counts = specifics.map((name) => mentions(name, text ?? '')), most = Math.max(0, ...counts);
  const main = specifics.filter((name, i) => formsOf(name).some((form) => contains(head, form)) || (counts[i] > 0 && counts[i] >= most * mainShare));
  return { main, side: specifics.filter((name) => !main.includes(name)), short: main.flatMap((name) => lastAlone(name, text ?? '')), counts: Object.fromEntries(specifics.map((name, i) => [name, counts[i]])) };
}
// The last word of a name, if the article itself uses it alone: “Harkness” for Jim Harkness, but not “River” for the Patapsco River.
function lastAlone(name, text) {
  const words = name.trim().split(/\s+/), last = words.at(-1);
  if (words.length < 2 || /\d/.test(name) || !/^\p{Lu}.{3}/u.test(last)) return [];
  const count = (wanted) => text.split(new RegExp(`(?<![\\p{L}\\p{N}])${wanted.replace(/[^\p{L}\p{N}-]/gu, '.')}(?![\\p{L}\\p{N}])`, 'u')).length - 1;
  return count(last) - count(words.slice(-2).join(' ')) >= 2 ? [last] : [];
}

// Names in the theme that the list of names does not have. An abbreviation such as AI or US names nothing by itself.
const themeNames = (theme) => (theme ?? '').split(/\s+/).map((word) => word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').replace(/['’]s$/, ''))
  .filter((word) => /^\p{Lu}/u.test(word) && word.length > 3 && subjectWord(word)).map((word) => spaced(word));
const names = (list, text) => list.some((name) => formsOf(name).some((form) => contains(text, form)));
export const namesIt = (text, name) => names([name], spaced(text));
export const namesMain = (text, { main, theme }) => names(main, spaced(text)) || themeNames(theme).some((name) => contains(spaced(text), name));

const letters = (text) => spaced(text).replaceAll(' ', '');
const smallWord = /^(?:a|an|and|at|by|de|for|in|la|of|on|the|to|und)$/i;
const initials = (words) => words.filter((word) => !smallWord.test(word)).map((word) => word[0]).join('');
// The same name written another way: in one word or in several (HuggingFace, Open AI), as its initials, or with the words behind its initials.
function writtenOtherwise(name, text) {
  const whole = letters(name), parts = spaced(text).trim().split(' ');
  if (whole.length > 3 && parts.some((_, i) => {
    let joined = '';
    for (let j = i; j < parts.length && joined.length < whole.length; j++) joined += parts[j];
    return joined === whole;
  })) return true;
  const words = name.match(/[\p{L}\p{N}]+/gu) ?? [], and = words.findIndex((word) => /^and$/i.test(word));
  // Centers for Disease Control and Prevention is the CDC, and Food and Drug Administration the FDA.
  const short = words.length < 3 ? [] : [initials(words), and > 0 ? initials(words.slice(0, and)) : ''].filter((item) => /^\p{Lu}{3,}$/u.test(item));
  if (short.some((item) => new RegExp(`(?<![\\p{L}\\p{N}])${item}(?![\\p{L}\\p{N}])`, 'u').test(text))) return true;
  if (!/^\p{Lu}{3,}$/u.test(name)) return false;
  const all = (text.match(/[\p{L}\p{N}]+/gu) ?? []).filter((word) => !smallWord.test(word)), size = [...name].length;
  return all.some((_, i) => { const run = all.slice(i, i + size); return run.length === size && run.every((word) => /^\p{Lu}\p{Ll}/u.test(word)) && initials(run) === name; });
}
// Whether a text names what the article is mainly about, in any of the usual ways to write it.
export const namesCentral = (text, about) => namesMain(text, about) || names(about.short ?? [], spaced(text)) || about.main.some((name) => writtenOtherwise(name, text));
const themeWords = (text, { title, theme }) => shared(contentWords(text), contentWords(`${title} ${theme}`)).length;

// Whether a question is about the main point. The search decides, because it is what brings the results: "0" names the main point, "1" names
// nothing, and "2" names only something the article mentions along the way.
export function distance({ question = '', search = '' }, about) {
  if (names(about.side, spaced(search)) && !namesMain(search, about)) return 2;
  if (!search && names(about.side, spaced(question)) && !namesMain(question, about)) return 2;
  return namesMain(`${question} ${search}`, about) || themeWords(`${question} ${search}`, about) >= 2 ? 0 : 1;
}
// Whether a card has nothing to do with the main point, as far as words can tell: it names only something the article mentions along the way,
// or hardly has a word of the headline or the theme.
export const besideThePoint = (text, about) => !namesMain(text, about) && (names(about.side, spaced(text)) || themeWords(text, about) < 2);

// Whether a source is about the article's own story, as far as names can tell: the title has one of the article's two most central names, and the title
// or one of the first sentences has both. A mention further down is often background, and so is one in a text whose title has neither name. A title
// about another or a second event proves nothing. In 132 recorded cards, this never spoke for one that was about something else.
const firstSentences = 4;
export function opensWithStory(names, title, sentences) {
  const has = (text, name) => namesIt(text, name) || writtenOtherwise(name, text);
  return names.length === 2 && !another.test(title) && names.some((name) => has(title, name)) && [title, ...sentences.slice(0, firstSentences)].some((text) => names.every((name) => has(text, name)));
}

// How much of one text's words are in another one.
export function overlap(part, whole) {
  const wanted = contentWords(part);
  return wanted.size ? shared(wanted, contentWords(whole)).length / wanted.size : 0;
}

const english = /\b(?:the|of|to|and|in|is|was|were|has|have|did|what|who|how|will)\b/i;
// Close enough to match cost and costs, or contract and contractor.
const stem = (word) => word.replace(/(?<=[a-z]{3})(?<!s)s$/, '').slice(0, 5);
const namesIn = (about) => new Set([...about.main, ...about.side].flatMap((name) => [...contentWords(name)]));
// Words that say what kind of answer is wanted, not what the question is about.
const askedFor = new Set(`action additional affect announce announcement become change current discover effect event expert finding follow happen impact implement incident latest measure
  official progress publish recent regard report research researcher respond response result reveal similar since specific status step subsequent take update`.split(/\s+/).map(stem));
// From this many on, a question names something so specific that an answer without any of it is about something else.
const specificWords = 4;
// Whether a text has a subject word of the question, apart from the names that every result has. It counts only where Gemini did not say what a
// sentence tells about the question, because a right answer often uses other words. Only English on both sides can be compared. A question that
// only asks what was done about the article's event has no such word, so there code has no say.
export function touches(question, text, about) {
  if (!english.test(question) || !english.test(text)) return true;
  const known = namesIn(about), has = new Set([...contentWords(text)].map(stem));
  const wanted = [...contentWords(question)].filter((word) => !known.has(word)).map(stem);
  const told = new Set([...contentWords(`${about.title ?? ''} ${about.theme ?? ''}`)].map(stem)), specific = wanted.filter((word) => !told.has(word) && !askedFor.has(word));
  if (!specific.length) return true;
  return (specific.length >= specificWords ? specific : wanted).some((word) => has.has(word));
}

// The words of a question that a text has too, apart from the names that every result has and the words that only say what kind of answer is wanted.
export function wordsOf(question, text, about) {
  const known = namesIn(about), has = new Set([...contentWords(text)].map(stem));
  return [...new Set([...contentWords(question)].filter((word) => !known.has(word)).map(stem))].filter((word) => !askedFor.has(word) && has.has(word));
}

// Whether a search only looks for what a text already says: nearly all of its words are there, not counting those of the article's theme, which
// every search has. In 72 recorded suggestions this was so four times, and none of those searches had found a good card.
export function onlyFinds(search, text, about) {
  const known = new Set([...namesIn(about), ...contentWords(`${about.title ?? ''} ${about.theme ?? ''}`)]), wanted = [...contentWords(search)].filter((word) => !known.has(word)).map(stem), has = new Set([...contentWords(text)].map(stem));
  return wanted.length >= 3 && wanted.filter((word) => has.has(word)).length >= wanted.length * .8;
}

// Search results in an order that spreads over different news: one whose title has many words of an earlier title goes to the back. The words that
// every result has, because they are what was searched for, don't count.
export function varied(sources, subject) {
  const known = contentWords(subject), front = [], back = [];
  for (const source of sources) {
    const words = without(contentWords(source.title), known);
    const again = front.some((other) => { const has = contentWords(other.title), common = shared(words, has).length; return common > 1 && common >= words.size * .4; });
    (again ? back : front).push(source);
  }
  return [...front, ...back];
}

// Runs of words long enough not to be shared by chance. Scripts without spaces are compared letter by letter.
function longRuns(text) {
  const units = plainWords(text).flatMap((word) => unspaced.test(word) ? [...word] : [word]), length = unspaced.test(text) ? 16 : 8;
  return new Set(units.slice(0, Math.max(0, units.length - length + 1)).map((_, i) => units.slice(i, i + length).join(' ')));
}
const shortestCopy = 30;
const copyShare = .6;
// How much of a page is the article itself, and how much of the article is on the page. A report that quotes the article stays far below
// the limit: in 47 recorded pages, the one copy shared 92% of its text, and no other page more than 4%.
export function copyOf(page, article) {
  const own = longRuns(page), original = longRuns(article ?? '');
  if (own.size < shortestCopy || original.size < shortestCopy) return undefined;
  const same = shared(own, original).length;
  return same / own.size >= copyShare || same / original.size >= copyShare ? { ofPage: Math.round(same / own.size * 100), ofArticle: Math.round(same / original.size * 100) } : undefined;
}

const numbers = (text) => new Set([...text.matchAll(/\d[\d,.]*\d/g)].map(([number]) => number.replace(/,(?=\d{3})/g, '')).filter((number) => number.length >= 3 && !/^(?:19|20)\d\d$/.test(number)));
const without = (set, other) => new Set([...set].filter((item) => !other.has(item)));
// Words that many of the results have. They come with the subject, so sharing one means little.
const manyResults = .4;
export function commonWords(texts) {
  const counts = new Map();
  if (texts.length < 5) return [];
  for (const text of texts) for (const word of new Set(plainWords(text).flatMap((item) => item.split('-')).map((item) => item.replace(/'s$/, '')))) counts.set(word, (counts.get(word) ?? 0) + 1);
  return [...counts].filter(([, count]) => count >= texts.length * manyResults).map(([word]) => word);
}
const mostPairs = 8;
// One thing in common is often chance, and asked about a pair, Gemini tends to say yes.
const likely = 3;
// Pairs that may tell the same news: they share rare names or numbers, one names the day the other was published, or their titles have the
// same words. `items` are cards and results, with the rest of a source in `more`, where only dates count. `known` is what the article says itself,
// which proves nothing. Two cards can also tell the same news in their own words: then one rare name is enough if a good part of the shorter card is
// on the other one too. `said` are the words of a card without the article's main names. Gemini decides about each pair.
const sameWords = 5, samePart = .25;
export function likelyPairs(items, known, wanted = () => true) {
  const knownWords = contentWords(known.join(' ')), knownNumbers = numbers(known.join(' '));
  const all = items.map(({ id, title, text, more = '', date, said }) => ({ id, date, said, names: rareNames([title, ...splitSentences(text)], known), numbers: without(numbers(`${title} ${text}`), knownNumbers),
    words: without(contentWords(title), knownWords), days: new Set([...namedDates(`${title}. ${text} ${more}`)].filter(({ day }) => day).map((item) => item.date)) }));
  const pairs = [];
  for (const [i, a] of all.entries()) {
    for (const b of all.slice(i + 1)) {
      if (!wanted(a.id, b.id)) continue;
      const words = shared(a.words, b.words), found = [...shared(a.names, b.names), ...shared(a.numbers, b.numbers)], day = [a, b].find(({ date }, at) => [b, a][at].days.has(date));
      const both = a.said && b.said ? a.said.filter((word) => b.said.includes(word)) : [], alike = found.length > 0 && both.length >= sameWords && both.length >= Math.min(a.said.length, b.said.length) * samePart;
      const score = found.length * 2 + (day ? 3 : 0) + (words.length >= 3 ? 2 : 0) + (alike ? 1 : 0);
      if (score >= likely) pairs.push({ between: [a.id, b.id], shared: [...new Set([...found, ...(words.length >= 3 ? words : []), ...(alike ? both.slice(0, 4) : []), ...(day ? [`${(day === a ? b : a).id} names ${day.date}, the day ${day.id} was published`] : [])])].slice(0, 6), score });
    }
  }
  return pairs.sort((a, b) => b.score - a.score).slice(0, mostPairs).map(({ between, shared: both }, i) => ({ id: `P${i + 1}`, between, shared: both }));
}

// The day a sentence puts its news on, if that is on or before the article's: “On July 16, 2026, …” or “… disclosed on July 16, 2026 …”.
// A day further inside a sentence can be background, and so can one next to a later day. English only: elsewhere Gemini has to notice it.
// A phrase may come first, as in “Against that backdrop, the firm disclosed on July 16, 2026 …”. A month counts only if the sentence opens with it.
// The article's own month goes on after the article, so there the sentence also has to retell something the article says.
export function toldBefore(sentence, since, { covered = [], subject = '' } = {}) {
  const dates = [...namedDates(sentence)], month = since.slice(0, 7);
  if (dates.some(({ date, day }) => day ? date > since : date.slice(0, 7) > month)) return '';
  const [first] = dates, opening = first && sentence.slice(0, first.at).trim();
  if (first && !first.day && /^in(?: (?:early|mid|late))?-?$/i.test(opening)) return first.date.slice(0, 7) < month || retells(sentence, covered, subject) ? first.date.slice(0, 7) : '';
  const day = dates.find((item) => item.day);
  if (!day) return '';
  const before = sentence.slice(0, day.at).trim();
  if (/^on$/i.test(before)) return day.date;
  const rest = before.replace(introduction, ''), led = rest !== before;
  const main = !/[,;:–—]|\b(?:which|who|that|after|since|when|before|following|where|whose|from|by)\b/i.test(rest);
  // After a phrase, the clause needs a subject and one verb, so that “OpenAI said it was hacked on …” is not about that day.
  return main && saidOn.test(rest) && (!led || (/\s\S+ on$/.test(rest) && rest.match(verbs).length === 1)) ? day.date : '';
}
const verb = '(?:\\p{L}+ed|said|made|told|found|began|sued|won|wrote|took)';
const saidOn = new RegExp(`\\b${verb} on$`, 'iu'), verbs = new RegExp(`(?<!\\p{L})${verb}(?!\\p{L})`, 'giu');
const introduction = /^(?:additionally|after|against|also|amid|as|at|before|besides|beyond|despite|during|earlier|finally|first|following|for|given|however|in|initially|instead|later|meanwhile|moreover|once|over|previously|separately|since|still|then|through|to|under|when|while|with|within|\p{L}+ly)\b[^,;:–—.]{0,80},\s+/iu;
// Whether a sentence tells what one covered fact tells: three words in common that the subject of the article does not explain. A sentence that
// says it is about something else, such as “also” or “a second company”, does not.
const another = /\b(?:also|another|second|again|separate|separately|elsewhere)\b/i;
function retells(sentence, covered, subject) {
  if (another.test(sentence)) return false;
  const known = contentWords(`${subject} ${sentence.split(/\d{4}/, 1)[0]}`), words = [...contentWords(sentence)].filter((word) => !known.has(word));
  return covered.some((fact) => { const has = contentWords(fact); return words.filter((word) => has.has(word)).length >= 3; });
}

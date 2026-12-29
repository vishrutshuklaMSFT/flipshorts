// Makes the text of a card fit, so that one long card never costs the reader the others.
import { schemaProblem } from './contract.js';
import { contests, endsWhole, shorten, splitSentences } from './evidence.js';
import { unusable } from './model-turn.js';

// Small models count characters badly: asked for 350, Gemini wrote up to 622. The cards sit in a list that scrolls, so a longer one costs
// a few lines, while cutting it can cost a whole viewpoint. Only beyond `room` is a text shortened, unless the part that would go
// matters. Then it may have `most`, and a card that is longer still cannot be used.
const sizes = { heading: { asked: 82, room: 120, most: 160 }, copy: { asked: 350, room: 700, most: 900 }, keyword: { asked: 30, room: 40 } };
const maxCards = 10;

// Words that say who reported something and how sure it is, or that bring in the other side. English only, like `contests`.
const credits = /\b(?:according to|reportedly|report(?:s|ed)|sa(?:ys|id)|told|claim(?:s|ed)?|alleg(?:e|es|ed|edly|ations?)|accus(?:e|es|ed|ations?)|unnamed|anonymous|sources|(?:un|not (?:yet |been )*)confirmed)\b/i;
const turns = /\b(?:but|however|although|though|while|whereas|others?|disagree\w*|in contrast|on the other hand|critics|skeptics?)\b/i;
const matters = (text) => contests(text) || credits.test(text) || turns.test(text);

const clean = (value) => typeof value === 'string' ? value.replace(/\s+/g, ' ').replace(/[\x00-\x1f\x7f\u202a-\u202e]/g, '').toWellFormed().trim() : '';
const cutWords = (text, limit) => {
  const short = shorten(text, limit);
  return short.length > 1 ? short : `${text.slice(0, limit - 1).replace(/[\ud800-\udbff]$/, '')}…`;
};
// Where the last complete sentence within the limit ends, or 0.
function lastWhole(text, limit) {
  let end = 0, at = 0;
  for (const sentence of splitSentences(text)) {
    at = text.indexOf(sentence, at) + sentence.length;
    if (at > limit) break;
    if (endsWhole(sentence)) end = at;
  }
  return end;
}

// Returns the texts of a card as they can be shown, with what was changed, or the problem that makes the card unusable.
export function fitCard(card) {
  const heading = clean(card?.heading), copy = clean(card?.copy), keyword = clean(card?.keyword);
  const missing = Object.entries({ heading, copy }).filter(([, text]) => !text).map(([name]) => name);
  if (missing.length) return { problem: `${missing.join(' and ')} missing or empty` };
  const changes = [], fitted = { heading, copy, keyword };
  for (const [name, text] of [['heading', heading], ['copy', copy]]) {
    const { asked, room, most } = sizes[name], had = `${name}: ${text.length} characters, asked for ${asked}`;
    if (text.length <= asked) continue;
    if (text.length > room) {
      const end = name === 'copy' ? lastWhole(text, room) : cutWords(text, room).length - 1;
      const rest = matters(text.slice(end));
      if (end && !rest) {
        fitted[name] = name === 'copy' ? text.slice(0, end) : cutWords(text, room);
        changes.push(`${had}. Shortened to ${fitted[name].length} ${name === 'copy' ? 'at the end of a sentence' : 'at a word'}.`);
        continue;
      }
      const why = rest ? 'the part over the limit says who said it, or gives the other side' : 'no complete sentence ends in time';
      if (text.length > most) return { problem: `${name} has ${text.length} characters, the limit is ${asked}, and it cannot be shortened because ${why}` };
      changes.push(`${had}. Kept whole, because ${why}.`);
    } else changes.push(`${had}. Kept.`);
  }
  if (!keyword) {
    fitted.keyword = cutWords(heading, sizes.keyword.asked);
    changes.push('keyword: missing. Taken from the heading.');
  } else if (keyword.length > sizes.keyword.asked) {
    fitted.keyword = cutWords(keyword, sizes.keyword.room);
    changes.push(`keyword: ${keyword.length} characters, asked for ${sizes.keyword.asked}. ${fitted.keyword === keyword ? 'Kept' : `Shortened to ${fitted.keyword.length}`}.`);
  }
  return { fitted, changes };
}

// The usable cards of an answer. A bad one costs only itself. If none is left, `unreadable` is what the reader sees, and Gemini hears
// what was wrong with each. `check` can name a problem of its own. Positions count from 1, in Gemini's order.
export function usableCards(answer, item, unreadable, check = () => '') {
  if (!Array.isArray(answer?.cards)) throw unusable(unreadable, ['The answer must be a JSON object with a list named "cards".']);
  const cards = [], adjusted = [], notUsed = [];
  for (const [i, given] of answer.cards.entries()) {
    const fields = Object.entries(item.properties).filter(([name, rule]) => Object.hasOwn(Object(given), name) && !schemaProblem(given[name], rule)).map(([name]) => [name, given[name]]);
    const card = Object.fromEntries(fields);
    // Without a usable keyword, the heading gives one.
    const missing = item.required.filter((name) => name !== 'keyword' && !Object.hasOwn(card, name));
    const { fitted, changes, problem = '' } = missing.length ? { problem: `${missing.join(' and ')} missing or not in the form that was asked for` } : fitCard(card);
    const reason = problem || check(card) || (cards.length >= maxCards ? `more than ${maxCards} cards` : '');
    if (reason) {
      notUsed.push({ card: i + 1, problem: reason });
      continue;
    }
    if (changes.length) adjusted.push({ card: i + 1, changes });
    cards.push({ ...card, ...fitted });
  }
  if (answer.cards.length && !cards.length) throw unusable(unreadable, notUsed.map(({ card, problem }) => `Card ${card}: ${problem}.`));
  return { cards, adjusted, notUsed };
}
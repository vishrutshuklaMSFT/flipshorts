import { fold, subjectWord } from './tinysearch.js';

// The twelve tests of a Catch me up run. The run records what happened, and testResults() turns that into what Debug shows.
// A test that had nothing to look at, or whose check did not finish, is "Not run". It is never shown as passed.
const tests = {
  source: ['Source came from the results', 'Every card uses a source that TinyFish returned and Gemini selected.', 'code'],
  newer: ['Source is newer than the article', 'Every source is dated after the article, and no later than today.', 'code'],
  linked: ['Source is not already in the article', 'The article does not link to the source, and the page is not a copy of the article.', 'code'],
  date: ['Event date is quoted in the source', 'A card shows an event date only if its source states that date in full.', 'code'],
  repeat: ['No repeats', 'No source or heading is used twice.', 'code'],
  event: ['One card per event', 'No two cards report the same event, even from different sources. Code looks for likely pairs, and Gemini decides about each.', 'gemini'],
  fresh: ['Every card tells something new', 'Gemini has to name the source sentence that tells what is new since the article. Code checks that the source has it, and that it does not put its news on an earlier day. Without one, the card goes.', 'proof'],
  claims: ['Every sentence is proven by the source', 'Gemini has to name the source sentence that proves each sentence of a card, and code checks that its source has that sentence. Something asked for, alleged or judged is not reported as done, and a denial is not left out.', 'proof'],
  story: ['Same story or related', 'Each card says which it is. “Same story” needs a sentence of the source that shows it, no card claims a link that its source does not make, and a related card names what the article is mainly about, or answers a question.', 'proof'],
  questions: ['Important questions are linked to a card', 'Gemini links each question written before the search to the card that comes closest. Nothing checks whether that card answers it in full.', 'proof'],
  missed: ['No important result was left out', 'After the last round, no result without a card reports a major development or answers an open question.', 'gemini'],
  earlier: ['Source is not about an earlier event', 'A source that names a date on or before the article’s is checked for what it is really about.', 'both']
};
export const checkedBy = { code: 'Checked by code', gemini: 'Checked by Gemini', both: 'Checked by code, then Gemini', proof: 'Checked by Gemini, its proof looked up by code' };
// What “Passed” means where only Gemini can judge.
const byModel = 'Gemini found no problem. Code can’t judge meaning, so this is not proof.';

export function newRecord({ since, today, links, pages = false }) {
  return { since, today, linksKnown: Array.isArray(links), pages: { on: pages, asked: 0, read: 0 }, redated: 0, proposed: 0, dated: 0, linked: 0, copies: 0, dateConflicts: 0, unknown: 0, repeats: 0, claimed: [], refused: [],
    review: 'none', last: '', checked: [], settled: [], relabelled: [], unproven: [], sameByNames: [], merged: [], missed: [], flagged: {}, about: [], background: [], pairs: [], weakest: [], questions: [], keptFor: [], unmatched: [], answersRefused: [], comparedAgain: [], locked: false, gap: '' };
}

const monthNames = Array.from({ length: 12 }, (_, month) => ['long', 'short'].map((style) =>
  new Intl.DateTimeFormat('en', { month: style, timeZone: 'UTC' }).format(new Date(Date.UTC(2020, month, 1)))));
// Capitalized or all in capitals, so that “it may 2026” is not a date.
const monthPattern = [...monthNames.flat(), 'Sept'].flatMap((name) => [name, name.toUpperCase()]).join('|');
const written = new RegExp(`\\b(?:(\\d{4})-(\\d{2})-(\\d{2})|(\\d{1,2})(?:st|nd|rd|th)?\\s+(${monthPattern})\\b\\.?,?\\s+(\\d{4})|(${monthPattern})\\b\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:\\s*[-–]\\s*\\d{1,2})?,?\\s+(\\d{4})|(${monthPattern})\\b\\.?,?\\s+(\\d{4}))\\b`, 'g');
const monthOf = (name) => String(monthNames.findIndex((names) => names.some((other) => other.toLowerCase().slice(0, 3) === name.toLowerCase().slice(0, 3))) + 1).padStart(2, '0');

// `at` is where the date stands in the text.
export function* namedDates(text) {
  for (const { index: at, ...match } of text.matchAll(written)) {
    const [y, m, d, day1, month1, year1, month2, day2, year2, month3, year3] = Array.from({ length: 11 }, (_, i) => match[i + 1]);
    const month = m ?? monthOf(month1 ?? month2 ?? month3);
    const day = d ?? (day1 ?? day2)?.padStart(2, '0');
    const date = `${y ?? year1 ?? year2 ?? year3}-${month}-${day ?? '01'}`;
    const time = new Date(`${date}T00:00:00Z`);
    if (Number.isFinite(+time) && time.toISOString().slice(0, 10) === date) yield { date, time, day, at };
  }
}

// The first date a source names that is on or before the article's, as it can be shown on a card. Dates without a year prove nothing.
export function earlierDate(text, since) {
  for (const { date, time, day } of namedDates(text)) {
    if (date > since) continue;
    return new Intl.DateTimeFormat('en', { year: 'numeric', month: day ? 'short' : 'long', ...(day ? { day: 'numeric' } : {}), timeZone: 'UTC' }).format(time);
  }
  return '';
}

// The day a page gives for its publication, in one of the forms that can only be read one way. Otherwise null.
export function readableDate(value) {
  if (typeof value !== 'string' || value.length > 60) return null;
  return [...namedDates(value.replace(/^(\d{4}-\d{2}-\d{2})[T ].*$/, '$1'))].find(({ day }) => day)?.date ?? null;
}

const flat = (text) => fold(text).replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/[[\]*_#]/g, '').replace(/\s+/g, ' ').trim();

// The last words of a snippet that stops in the middle of a sentence. A claim built on them guesses how the sentence went on.
function cutPhrase(snippet) {
  const words = snippet.split(/[.!?…。！？]["'”’)\]]*(?=\s|$)/u).at(-1).replace(/[[\]*_#"“”()]/g, ' ').split(/\s+/).filter(Boolean);
  for (let count = 2; count <= Math.min(4, words.length); count++) {
    const phrase = words.slice(-count);
    if (phrase.filter((word) => subjectWord(word.replace(/[,;:]+$/, ''))).length >= 2) return phrase.join(' ').replace(/[,;:]+$/, '');
  }
  return '';
}
// That phrase, if the card uses it and the source has it nowhere else in full.
export function cutOffClaim(card, { title, snippet, page = [] }) {
  const phrase = cutPhrase(snippet), find = flat(phrase);
  return find && flat(`${card.heading} ${card.copy}`).includes(find) && ![title, ...page].some((text) => flat(text).includes(find)) && flat(snippet).indexOf(find) === flat(snippet).lastIndexOf(find) ? phrase : '';
}

const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
const sentence = (...parts) => parts.filter(Boolean).join(' ');
const noReview = { none: 'Gemini has not reviewed the cards yet.', failed: 'Gemini’s review did not finish.', canceled: 'The run was canceled before Gemini’s review finished.' };

export function testResults(record, cards = []) {
  const numbers = (ids) => ids.map((id) => cards.findIndex((card) => card.id === id) + 1).filter(Boolean).sort((a, b) => a - b);
  const named = (ids) => { const list = numbers(ids); return `${list.length === 1 ? 'card' : 'cards'} ${new Intl.ListFormat('en').format(list.map(String))}`; };
  const row = (id, result, action, about = []) => {
    const [name, checks, by] = tests[id];
    return { id, name, checks, by, result, cards: numbers(about), action };
  };
  const all = `${plural(cards.length, 'card')} checked.`;
  const passed = (id) => cards.length ? row(id, 'Passed', all) : row(id, 'Not run', record.proposed ? 'No card was left to check.' : 'No card has been written yet.');
  const reviewed = record.review === 'done';
  const unchecked = cards.filter(({ id }) => !record.checked.includes(id)).map(({ id }) => id);
  const wrongDate = cards.filter(({ sourceDate }) => !(sourceDate > record.since && sourceDate <= record.today)).map(({ id }) => id);

  // What was wrong with a card, and how it was settled. A removed card has no number, so its heading names it.
  const why = { claims: 'not everything on it is in the source', turned: 'it reported something asked for, alleged or judged as done', onesided: 'it left out a denial, or who the accusation comes from',
    story: 'it claimed a link that its source does not make', proof: 'Gemini named no sentence of the source for every sentence on it',
    cut: 'it used a sentence that the search result cuts off', incomplete: 'it stopped in the middle of a sentence', unchecked: 'Gemini did not check it',
    distant: 'it was only related, and named nothing the article is mainly about', old: 'it told nothing new', side: 'it was about a side detail', unsupported: 'its source does not say it' };
  const kindOf = ({ reasons }) => reasons.includes('old') || reasons.includes('side') ? 'fresh' : reasons.includes('story') || reasons.includes('distant') ? 'story' : 'claims';
  function settled(kind) {
    const mine = record.settled.filter((item) => kindOf(item) === kind);
    const list = (how) => mine.filter((item) => item.how === how);
    const each = (items, name) => items.map((item) => `${name(item)} (${item.reasons.map((reason) => why[reason]).join(', ')})`).join('; ');
    const numbered = ({ id }) => numbers([id]).length ? named([id]) : 'a card';
    return { ids: mine.map(({ id }) => id), text: sentence(list('corrected').length && `Replaced with Gemini’s correction: ${each(list('corrected'), numbered)}.`,
      list('quoted').length && `Now in the source’s own words: ${each(list('quoted'), numbered)}.`,
      list('removed').length && `Removed: ${each(list('removed'), ({ heading }) => `“${heading}”`)}.`) };
  }
  function byGemini(kind, fine, extra = '') {
    const done = settled(kind);
    if (!cards.length && !done.ids.length) return passed(kind);
    if (!reviewed) return row(kind, 'Not run', sentence(noReview[record.review], done.text), done.ids);
    const relabelled = kind === 'story' ? record.relabelled.filter((id) => numbers([id]).length) : [];
    const unproven = relabelled.filter((id) => record.unproven.includes(id)), other = relabelled.filter((id) => !record.unproven.includes(id));
    const action = sentence(done.text, unproven.length && `Labelled ${named(unproven)} as related, because no sentence of its source shows that it is the same story.`, other.length && `Changed the label on ${named(other)}.`, unchecked.length && `Gemini did not check ${named(unchecked)}.`);
    return row(kind, unchecked.length ? 'Warning' : action ? 'Fixed' : 'Passed', sentence(action || fine, extra), [...new Set([...done.ids, ...relabelled, ...unchecked])]);
  }

  function fresh() {
    const done = settled('fresh');
    if (!cards.length && !done.ids.length) return passed('fresh');
    if (!reviewed) return row('fresh', 'Not run', noReview[record.review]);
    return row('fresh', unchecked.length ? 'Warning' : done.text ? 'Fixed' : 'Passed', sentence(done.text || `${all} ${byModel}`, unchecked.length && `Gemini did not check ${named(unchecked)}.`), unchecked);
  }
  function events() {
    if (!cards.length) return passed('event');
    if (!reviewed) return row('event', 'Not run', noReview[record.review]);
    const into = record.merged.filter((item) => numbers([item.into]).length);
    if (into.length) return row('event', unchecked.length ? 'Warning' : 'Fixed', sentence(...into.map((item) => `Merged “${item.heading}” into ${named([item.into])}, which links to both sources.`), unchecked.length && `Gemini did not check ${named(unchecked)}.`), into.map((item) => item.into));
    return unchecked.length ? row('event', 'Warning', `Gemini did not check ${named(unchecked)}.`, unchecked) : row('event', 'Passed', `${all} ${byModel}`);
  }
  function missed() {
    if (!cards.length && !record.missed.length) return passed('missed');
    if (!reviewed) return row('missed', 'Not run', noReview[record.review]);
    if (record.last !== 'done') return row('missed', 'Not run', { waiting: 'The last round has not run yet.', skipped: 'You skipped the last round.', canceled: 'The last round was canceled.' }[record.gap] ?? 'The last review did not finish.');
    // A result about an event that has a card is linked from that card, so it was not left out.
    const added = record.missed.filter(({ card }) => card), linked = record.missed.filter(({ sameAs }) => sameAs), left = record.missed.filter(({ card, sameAs }) => !card && !sameAs);
    if (!record.missed.length) return row('missed', 'Passed', byModel);
    return row('missed', left.length ? 'Warning' : 'Fixed', sentence(added.length && `Added ${named(added.map(({ card }) => card))} in the source’s own words, because Gemini found ${added.length === 1 ? 'it' : 'them'} without a card.`,
      linked.length && `Linked ${plural(linked.length, 'more source')} from ${named([...new Set(linked.map(({ sameAs }) => sameAs))])}, about the same event.`,
      left.length && `Gemini found this important, but named no sentence that tells it: ${left.map(({ title }) => `“${title}”`).join('; ')}.`), [...added.map(({ card }) => card), ...linked.map(({ sameAs }) => sameAs)]);
  }

  // A question counts as answered only if its card holds up. Anything missing or doubtful keeps the test from passing.
  function questions() {
    if (!reviewed) return row('questions', 'Not run', noReview[record.review]);
    const { questions: list, locked, gap } = record;
    if (!list.length) return row('questions', 'Not run', 'There were no questions to check.');
    const quoted = (items) => items.map(({ question }) => `“${question}”`).join(' ');
    const open = list.filter(({ answeredBy, unclear }) => !answeredBy && !unclear), answered = list.filter(({ answeredBy }) => answeredBy);
    const unclear = list.filter((item) => !item.answeredBy && item.unclear);
    const late = answered.filter(({ late: added }) => added).length;
    const cardIds = answered.map(({ answeredBy }) => answeredBy);
    const counted = `Gemini linked ${answered.length} of ${plural(list.length, 'question')} to a card${late ? `, ${late} of them after the extra round` : ''}.`;
    if (!open.length && !unclear.length && locked) return row('questions', 'Passed', counted, cardIds);
    return row('questions', 'Warning', sentence(counted, unclear.length && `Gemini gave ${plural(record.unmatched.length, 'answer')} that fit no question, so it is not clear whether a card is about this: ${quoted(unclear)}`, open.length && `Without a card: ${quoted(open)}`,
      open.length && { waiting: 'Waiting for you before searching again.', skipped: 'You skipped the extra searches.', canceled: 'The extra searches were canceled.',
        failed: 'The extra searches did not finish.', unchecked: 'Gemini did not finish checking the new cards.', ran: 'The extra searches did not change that.' }[gap],
      !locked && 'No questions were written before the search, so Gemini chose these when it already knew the cards.'), cardIds);
  }

  function earlier() {
    if (!cards.length) return passed('earlier');
    const flagged = Object.keys(record.flagged).filter((id) => cards.some((card) => card.id === id));
    if (!flagged.length) return row('earlier', 'Passed', 'No source names a date on or before the article’s.');
    const undecided = flagged.filter((id) => !record.about.includes(id) && !record.background.includes(id));
    return row('earlier', undecided.length ? 'Warning' : record.about.length ? 'Fixed' : 'Passed', sentence(
      undecided.length && `The source of ${named(undecided)} names an earlier date, but Gemini did not say what it is about.`,
      record.about.length && `Kept ${named(record.about)} and showed both dates.`,
      record.background.length && `${named(record.background).replace(/^c/, 'C')} only ${numbers(record.background).length === 1 ? 'mentions' : 'mention'} an earlier date as background.`),
    [...undecided, ...record.about, ...record.background]);
  }

  return [
    record.unknown ? row('source', 'Fixed', `Left out ${plural(record.unknown, 'card')} with a source that was not in the selected results.`) : passed('source'),
    wrongDate.length ? row('newer', 'Failed', `The source date of ${named(wrongDate)} is outside the search window.`, wrongDate)
      : record.dated || record.redated || record.dateConflicts ? row('newer', 'Fixed', sentence(record.dated && `Left out ${plural(record.dated, 'result')} with no date, or a date outside the search window.`,
        record.redated && `Used the page’s own date for ${plural(record.redated, 'source')}, because the search gave another.`,
        record.dateConflicts && `${plural(record.dateConflicts, 'page')} ${record.dateConflicts === 1 ? 'prints' : 'print'} another date than TinyFish gives, and the printed one counts.`)) : passed('newer'),
    !record.linksKnown ? row('linked', 'Not run', 'The article’s links could not be read.')
      : record.linked || record.copies ? row('linked', 'Fixed', sentence(record.linked && `Left out ${plural(record.linked, 'result')} that the article already links to.`, record.copies && `Left out ${plural(record.copies, 'copy', 'copies')} of the article itself at another address.`)) : passed('linked'),
    !record.claimed.length ? row('date', 'Not run', 'No card gave an event date.')
      : record.refused.length ? row('date', 'Fixed', `Removed the event date from ${named(record.refused)} and showed the source’s date.`, record.refused)
        : row('date', 'Passed', `${plural(record.claimed.length, 'event date')} found in the source.`, record.claimed),
    record.repeats ? row('repeat', 'Fixed', `Left out ${plural(record.repeats, 'card')} that repeated a source or heading.`) : passed('repeat'),
    events(),
    fresh(),
    byGemini('claims', `${all} Every proof is a sentence of its source. Whether it proves the card is Gemini’s judgment.`),
    byGemini('story', '', sentence(`${cards.filter(({ story }) => story === 'same').length} same story, ${cards.filter(({ story }) => story === 'related').length} related.`,
      numbers(record.sameByNames ?? []).length && `Code labelled ${named(record.sameByNames)} as the same story, because the source names both of the article’s main names right at the start.`,
      numbers(record.keptFor ?? []).length && `Kept ${named(record.keptFor)} for a question, although ${numbers(record.keptFor).length === 1 ? 'it names' : 'they name'} nothing the article is mainly about.`)),
    questions(),
    missed(),
    earlier()
  ];
}

// What was searched for each question, in both rounds, and what came of it. The tab only shows whether a question has an answer.
export function searchHistory({ general, latest, questions, review }, cards = []) {
  const whole = [['Anything new about this story', 'Searched for every article', general], [`Latest news about ${latest?.names?.join(' and ')}`, latest && `Searched from ${latest.from} on`, latest]]
    .flatMap(([question, result, item]) => item ? [{ question, result, searches: [`Searched: “${item.search}”${item.failed ? ' (did not finish)' : ''}`] }] : []);
  return [...whole, ...questions.map(({ question, answeredBy, unclear, tried }) => {
    const card = cards.findIndex(({ id }) => id === answeredBy) + 1, fromReview = cards[card - 1]?.added === 'review';
    const result = card ? `See card ${card}${fromReview ? ', from a result that was already found' : ''}` : review !== 'done' ? 'Not checked' : unclear ? 'Not clear if a card is about this' : 'Nothing found';
    return { question, result, searches: tried.map(({ search, failed }, i) => `${tried.length > 1 ? i ? 'Then: ' : 'First: ' : 'Searched: '}“${search}”${failed ? ' (did not finish)' : ''}`) };
  })];
}
export const historyText = (history) => ['QUESTIONS AND SEARCHES', ...history.map(({ question, result, searches }) => [question, `  ${result}`, ...(searches.length ? searches : ['Not searched']).map((line) => `  ${line}`)].join('\n'))].join('\n');

// Names the cards once: up front, or inside the sentence that already does.
export const cardList = ({ cards, action }) => !cards.length || /\bcards? \d/i.test(action) ? '' : `${cards.length === 1 ? 'Card' : 'Cards'} ${cards.join(', ')}: `;

export function testsText(results) {
  return ['TESTS', ...results.map((item) =>
    `[${item.result.toUpperCase()}] ${item.name} | ${checkedBy[item.by]}\n  ${item.checks}\n  ${cardList(item)}${item.action}`)].join('\n');
}

// The nine tests of a Catch me up run. The run records what happened, and testResults() turns that into what Debug shows.
// A test that had nothing to look at, or whose check did not finish, is "Not run". It is never shown as passed.
const tests = {
  source: ['Source came from the results', 'Every card uses a source that TinyFish returned and Gemini selected.', 'code'],
  newer: ['Source is newer than the article', 'Every source is dated after the article, and no later than today.', 'code'],
  linked: ['Source is not already in the article', 'The article does not link to the source, so it is not old news.', 'code'],
  date: ['Event date is quoted in the source', 'A card shows an event date only if its source states that date in full.', 'code'],
  repeat: ['No repeats', 'No source or heading is used twice.', 'code'],
  claims: ['Names and claims match the source', 'Every name and claim on a card is in the title or snippet of its source.', 'gemini'],
  story: ['Same story or related', 'Each card says which it is, and does not claim a link that its source does not make.', 'gemini'],
  questions: ['Important questions are answered', 'What a reader would still want to know has a card.', 'gemini'],
  earlier: ['Source is not about an earlier event', 'A source that names a date on or before the article’s is checked for what it is really about.', 'both']
};
export const checkedBy = { code: 'Checked by code', gemini: 'Checked by Gemini', both: 'Checked by code, then Gemini' };

export function newRecord({ since, today, links }) {
  return { since, today, linksKnown: Array.isArray(links), proposed: 0, dated: 0, linked: 0, unknown: 0, repeats: 0, claimed: [], refused: [],
    review: 'none', checked: [], corrected: { claims: [], story: [] }, open: { claims: [], story: [] }, relabelled: [],
    flagged: {}, about: [], background: [], questions: [], complete: false, gap: '' };
}

const monthNames = Array.from({ length: 12 }, (_, month) => ['long', 'short'].map((style) =>
  new Intl.DateTimeFormat('en', { month: style, timeZone: 'UTC' }).format(new Date(Date.UTC(2020, month, 1)))));
// Capitalized or all in capitals, so that “it may 2026” is not a date.
const monthPattern = [...monthNames.flat(), 'Sept'].flatMap((name) => [name, name.toUpperCase()]).join('|');
const written = new RegExp(`\\b(?:(\\d{4})-(\\d{2})-(\\d{2})|(\\d{1,2})(?:st|nd|rd|th)?\\s+(${monthPattern})\\b\\.?,?\\s+(\\d{4})|(${monthPattern})\\b\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:\\s*[-–]\\s*\\d{1,2})?,?\\s+(\\d{4})|(${monthPattern})\\b\\.?,?\\s+(\\d{4}))\\b`, 'g');
const monthOf = (name) => String(monthNames.findIndex((names) => names.some((other) => other.toLowerCase().slice(0, 3) === name.toLowerCase().slice(0, 3))) + 1).padStart(2, '0');

// The first date a source names that is on or before the article's, as it can be shown on a card. Dates without a year prove nothing.
export function earlierDate(text, since) {
  for (const [, y, m, d, day1, month1, year1, month2, day2, year2, month3, year3] of text.matchAll(written)) {
    const month = m ?? monthOf(month1 ?? month2 ?? month3);
    const day = d ?? (day1 ?? day2)?.padStart(2, '0');
    const date = `${y ?? year1 ?? year2 ?? year3}-${month}-${day ?? '01'}`;
    const time = new Date(`${date}T00:00:00Z`);
    if (!Number.isFinite(+time) || time.toISOString().slice(0, 10) !== date || date > since) continue;
    return new Intl.DateTimeFormat('en', { year: 'numeric', month: day ? 'short' : 'long', ...(day ? { day: 'numeric' } : {}), timeZone: 'UTC' }).format(time);
  }
  return '';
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
  const passed = (id) => cards.length ? row(id, 'Passed', all) : row(id, 'Not run', 'No card was left to check.');
  const reviewed = record.review === 'done';
  const unchecked = cards.filter(({ id }) => !record.checked.includes(id)).map(({ id }) => id);
  const wrongDate = cards.filter(({ sourceDate }) => !(sourceDate > record.since && sourceDate <= record.today)).map(({ id }) => id);

  function byGemini(kind, fine, extra = '') {
    if (!cards.length) return passed(kind);
    if (!reviewed) return row(kind, 'Not run', noReview[record.review]);
    const { [kind]: open } = record.open, { [kind]: fixed } = record.corrected;
    const relabelled = kind === 'story' ? record.relabelled : [];
    const action = sentence(open.length && `Gemini found a problem on ${named(open)} but gave no correction that FlipShorts could use. FlipShorts kept and marked it.`,
      fixed.length && `Replaced ${named(fixed)} with Gemini’s correction.`, relabelled.length && `Changed the label on ${named(relabelled)}.`,
      unchecked.length && `Gemini did not check ${named(unchecked)}.`);
    return row(kind, open.length ? 'Failed' : unchecked.length ? 'Warning' : action ? 'Fixed' : 'Passed', sentence(action || fine, extra),
      [...new Set([...open, ...fixed, ...relabelled, ...unchecked])]);
  }

  function questions() {
    if (!reviewed) return row('questions', 'Not run', noReview[record.review]);
    if (!record.questions.length) return row('questions', 'Not run', 'Gemini listed no questions.');
    const open = record.questions.filter(({ answeredBy }) => !answeredBy);
    const found = record.questions.filter(({ answeredBy, late }) => answeredBy && late);
    const list = open.map(({ question }) => `“${question}”`).join(' ');
    if (!open.length || record.complete) {
      return row('questions', found.length ? 'Fixed' : 'Passed', sentence(found.length ? `The extra searches answered ${plural(found.length, 'question')}.`
        : `Gemini listed ${plural(record.questions.length, 'question')} and found nothing important missing.`, open.length && `Left open as less important: ${list}`),
      found.map(({ answeredBy }) => answeredBy));
    }
    return row('questions', 'Warning', sentence(found.length && `The extra searches answered ${plural(found.length, 'question')}.`,
      `Still open: ${list}`, { waiting: 'Waiting for you before searching again.', skipped: 'You skipped the extra searches.', canceled: 'The extra searches were canceled.',
        failed: 'The extra searches did not finish.', unchecked: 'Gemini did not finish checking the new cards against it.', ran: 'The extra searches did not answer it.', none: 'Gemini suggested no search that FlipShorts could use.' }[record.gap]),
    found.map(({ answeredBy }) => answeredBy));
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
      : record.dated ? row('newer', 'Fixed', `Left out ${plural(record.dated, 'result')} with no date, or a date outside the search window.`) : passed('newer'),
    !record.linksKnown ? row('linked', 'Not run', 'The article’s links could not be read.')
      : record.linked ? row('linked', 'Fixed', `Left out ${plural(record.linked, 'result')} that the article already links to.`) : passed('linked'),
    !record.claimed.length ? row('date', 'Not run', 'No card gave an event date.')
      : record.refused.length ? row('date', 'Fixed', `Removed the event date from ${named(record.refused)} and showed the source’s date.`, record.refused)
        : row('date', 'Passed', `${plural(record.claimed.length, 'event date')} found in the source.`, record.claimed),
    record.repeats ? row('repeat', 'Fixed', `Left out ${plural(record.repeats, 'card')} that repeated a source or heading.`) : passed('repeat'),
    byGemini('claims', all),
    byGemini('story', '', `${cards.filter(({ story }) => story === 'same').length} same story, ${cards.filter(({ story }) => story === 'related').length} related.`),
    questions(),
    earlier()
  ];
}

// Names the cards once: up front, or inside the sentence that already does.
export const cardList = ({ cards, action }) => !cards.length || /\bcards? \d/i.test(action) ? '' : `${cards.length === 1 ? 'Card' : 'Cards'} ${cards.join(', ')}: `;

export function testsText(results) {
  return ['TESTS', ...results.map((item) =>
    `[${item.result.toUpperCase()}] ${item.name} | ${checkedBy[item.by]}\n  ${item.checks}\n  ${cardList(item)}${item.action}`)].join('\n');
}

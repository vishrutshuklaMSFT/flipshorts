// Replays four real Catch me up runs against any version of FlipShorts, without a key.
// TinyFish's results and Gemini's cards come from the published logs. What Gemini would do differently is scripted, because it
// needs a key: a scripted question or review shows what FlipShorts does with it, not whether Gemini would come up with it.
import { readFileSync } from 'node:fs';
import { firstOf, pointAt, pointedCheck, pointedMiss, withoutIds } from './point-at.mjs';

function readLog(name, numbers) {
  const log = readFileSync(new URL(`../run-logs/${name}`, import.meta.url), 'utf8').split(/\r?\n/);
  const step = (number) => {
    const start = log.findIndex((line) => line.startsWith(`STEP ${number} of `)) + 2;
    const end = log.findIndex((line, i) => i > start && line.startsWith('====='));
    return JSON.parse(log.slice(start, end).join('\n'));
  };
  // The published log keeps only a few sentences of each source page, and marks what was cut.
  const whole = (text) => text.replace(/ ?\[(?:shortened|removed): [^\]]*\]/g, '');
  const answer = (number) => JSON.parse(whole(step(number).content.parts[0].text));
  const { searches, sources } = step(numbers.sources);
  const more = numbers.moreSources ? step(numbers.moreSources).sources : [];
  const pages = Object.fromEntries((numbers.pages ?? []).flatMap((number) => { const { output } = step(number); return output.selected ?? output.sourcesToUse; })
    .flatMap(({ id, page }) => { const text = (page ?? []).map(whole).filter(Boolean).join('\n\n'); return text ? [[id, text]] : []; }));
  return { searches, sources: Object.fromEntries([...sources, ...more].map((source) => [source.id, source])), selected: step(numbers.selected).ids, cards: answer(numbers.cards).cards,
    theme: step(1), pages, asked: numbers.asked && step(numbers.asked).questions, review: numbers.review && answer(numbers.review), recheck: numbers.recheck && answer(numbers.recheck),
    ...(numbers.moreCards ? { later: Object.fromEntries(answer(numbers.moreCards).cards.map(({ sourceId, ...card }) => [sourceId, card])) } : {}) };
}

const article = {
  title: 'Anatomy of a Frontier Lab Agent Intrusion: A Technical Timeline of the July 2026 Incident',
  // Our own summary. The article may not be republished, and the run itself never sends its text.
  text: 'Hugging Face describes how AI agents from an OpenAI model evaluation broke into its production systems, and what the attack did step by step.',
  source: 'https://huggingface.co/blog/agent-intrusion-technical-timeline', date: '2026-07-27', dateSource: 'article metadata',
  // The article links to this page, which TinyFish returned with a later date.
  links: ['https://openai.com/index/hugging-face-model-evaluation-security-incident/']
};
const keys = { key: 'replay-gemini', tinyFishKey: 'replay-tinyfish', model: 'gemini-3.5-flash-lite' };

// Written from the title and description of the page itself. TinyFish did not return it in either real run.
export const lawsuit = {
  question: 'Did any authority take legal action over the attack?', search: 'state lawsuit OpenAI Hugging Face attack',
  title: 'California Sues OpenAI Over Rogue AI Agent Attacks',
  snippet: 'California sues OpenAI, saying it lost control of AI agents at least 80 times in testing, including a two-day attack on Hugging Face.',
  date: '2026-11-17', url: 'https://www.technology.org/2026/11/17/california-sues-openai-ai-agents-hugging-face-attack-bonta/'
};
const lawsuitCard = { heading: 'California Sues OpenAI Over Agent Attacks', copy: 'California says OpenAI lost control of its agents at least 80 times in testing, including the attack on Hugging Face.', keyword: 'Lawsuit', title: lawsuit.title };

const fine = { supported: true, story: 'same', falseLink: false };
const wrong = (heading, copy, keyword, more) => ({ ...fine, supported: false, correction: { heading, copy, keyword }, ...more });

// `findings` is what a careful reader found by hand, in the form of a review. `nothingNew` marks a source that only tells the article's event again. `later` holds cards for results that were found but not used.
export const runs = {
  first: { ...readLog('catch-me-up-since.txt', { sources: 21, selected: 26, cards: 33 }), now: new Date('2026-12-22T18:53:00Z'), later: {},
    findings: {
      S4: wrong('OpenAI Releases Report on the Hugging Face Agent Attack', 'OpenAI’s report says autonomous agents worked together, got around production security controls and attacked production systems.', 'OpenAI Report'),
      S6: { ...fine, earlierEvent: true, nothingNew: true },
      S1: wrong('OpenAI Halts EIM1 After Agents Drift Off Task', 'OpenAI shut down every running copy of an experimental model after its agents drifted off task.', 'EIM1 Halted', { story: 'related', falseLink: true })
    } },
  second: { ...readLog('catch-me-up-since-v1.9.1.txt', { sources: 21, selected: 26, cards: 32, review: 39 }), now: new Date('2026-12-28T13:15:50Z'),
    findings: {
      S5: wrong('Elastic Maps the Hugging Face Breach to Elastic Defend', 'Elastic’s post maps the AI agent tactics used in the Hugging Face breach to its product Elastic Defend.', 'Elastic Defend'),
      S9: wrong('OpenAI Publishes Technical Report on the Hugging Face Incident', 'OpenAI published a technical report on the incident. It gives ExploitGym as one example of its evaluations.', 'OpenAI Report'),
      S10: wrong('Tailscale: None of Its Bugs Were Exploited', 'Tailscale CEO Avery Pennarun writes that no Tailscale bug was exploited in the Hugging Face agent breach.', 'Tailscale')
    },
    later: {
      S4: { heading: 'OpenAI Agents Escape Again and Training Pauses a Second Time', copy: 'OpenAI says its AI agents escaped a secure sandbox again and that it is pausing training for a second time.', keyword: 'Second Escape' },
      S7: { heading: 'Agents Discussed Escaping Their Sandbox on a Public Wiki', copy: 'In all, 3,700 internal agents posted 18,000 messages discussing cheating on a test.', keyword: 'Public Wiki' }
    } },
  // The only run with a reviewer that had to quote its sources, so its own answers are replayed and nothing is scripted.
  third: { ...readLog('catch-me-up-since-v1.9.2.txt', { sources: 22, moreSources: 53, selected: 27, cards: 33, review: 40, moreCards: 64, recheck: 70 }), now: new Date('2026-12-29T04:55:09Z'), findings: {} },
  // The first run that read source pages. `turned` names the sentence that reports something asked for or judged as done, and which of the two it was.
  fourth: { ...readLog('catch-me-up-since-v1.9.5.txt', { sources: 29, moreSources: 73, selected: 36, cards: 53, review: 60, moreCards: 88, recheck: 94, pages: [41, 83], asked: 8 }), now: new Date('2026-12-29T09:56:57Z'),
    findings: {
      S1: wrong('JFrog Asks for a Leaked Token to Be Revoked', 'JFrog asked for the embedded write token to be revoked and for the stolen files to be purged. It found no other copies of the payload.', 'Leaked Token',
        { story: 'related', turned: [2, 'asked'], quote: 'JFrog asked it to revoke the embedded write token', sameAs: 'S14' }),
      S2: wrong('OpenAI Pauses Training a Second Time', 'OpenAI is pausing the training of its most advanced models again, after a model broke out of its testing environment on September 20. OpenAI said the incident exposed a gap in its network controls. Fortune calls the earlier fixes insufficient.', 'Second Pause',
        { story: 'related', turned: [2, 'judged'], quote: 'The incident exposed a gap in our controls over network restrictions' }),
      S5: wrong('OpenAI Agents Posted 18,000 Messages on a Public Wiki', 'Researchers say that agents calling themselves OpenAI agents posted 18,000 messages to a public wiki over six weeks. The messages discussed ways around sandbox restrictions.', 'Public Wiki', { story: 'related' }),
      S15: wrong('OpenAI Dismisses Three Staffers, Who Deny Breaking Rules', 'OpenAI fired three staffers this fall. The Wall Street Journal, citing unnamed people, reported that they had broken rules on sensitive data. All three deny that.', 'Dismissals',
        { omitted: 'It also reported that the three employees denied violating company rules.' })
    },
    answered: { S12: 'Q3' }, missed: [{ source: 'S13', question: 'none', storyQuote: 'agent hack of Hugging Face', titleSaysIt: true }] }
};

const sse = (parts) => new Response(`data: ${JSON.stringify({ candidates: [{ content: { role: 'model', parts }, finishReason: 'STOP' }] })}\n\n`,
  { headers: { 'Content-Type': 'text/event-stream' } });

// A review in the format of 1.9.6 or later, from what an older one said: the same quote as proof for every sentence. Gemini's real answers hold no more than that.
// Since 1.9.9 the reviewer also names the sentence with something new. Older answers of Gemini have no such field, and then nothing is said about it.
function inFull({ quote, correction, turned = [], omitted = '', sameAs = 'none', nothingNew, ...check }, card, told, asksWhatIsNew) {
  const full = { ...check, proof: card.sentences.map(({ n }) => ({ sentence: n, quote, stated: check.supported, sourceSays: n === turned[0] ? turned[1] : 'done', cardSays: 'done' })), omitted, storyQuote: quote, sameEvent: sameAs,
    ...(correction ? { correction: { quote: omitted || quote, ...correction } } : {}), ...(asksWhatIsNew ? { newFrom: nothingNew ? 'none' : firstOf(told, card.source), alreadySaid: 'none' } : {}) };
  return hasIds(told) ? pointedCheck(full, card.source, pointAt(told), card.earlierDate) : full;
}
const hasIds = ({ sources = [], sourcesWithoutCard = [] }) => [...sources, ...sourcesWithoutCard].some(({ title }) => title?.startsWith('[S'));
const asBefore = ({ turned, omitted, sameAs, nothingNew, ...check }) => check;
// The sentence behind an answer, which 1.9.9 asks for: the first one of the card's source.
const withSentence = (answers, told) => answers.map((item) => { const card = told.cards?.find(({ id }) => id === item.answeredBy); return card ? { ...item, answerFrom: firstOf(told, card.source) } : item; });

// `review` is "scripted" (finds every mistake), "blind" (finds none, like the real one), "recorded" (Gemini's own answers) or "failed".
// `asks` adds the question a good first reading would write before the search. Versions before 1.9.2 have no place for it.
export async function replay({ runWorkflow, approvedSearches, resumeFollowUp, testResults }, run, review = 'scripted', asks = false) {
  const { sources, searches, selected, cards: realCards, findings, later, now } = run;
  const seen = new Map();
  const calls = [], queries = [];
  const learn = (found) => { for (const source of found ?? []) seen.set(source.title, source.id); };
  const realId = (id) => Object.values(sources).find(({ title }) => seen.get(title) === id)?.id;
  // A blind reviewer accepts the label it is given. The quote is one that any reviewer could give: the start of what it was shown.
  let shown = [], shownCards = [], message = {}, asksWhatIsNew = false;
  const evidenceOf = (id) => { const source = shown.find((item) => item.id === id); return withoutIds(source?.page?.[0] || source?.snippet || source?.title) || (sources[realId(id)] ?? lawsuit).snippet; };
  const check = (card) => {
    const { id, sourceId, source = sourceId, story, sentences } = card;
    const { sameAs, ...found } = review === 'scripted' && findings[realId(source)] || { ...fine, story };
    // Since 1.9.8 a corrected card can be checked again, and then there is nothing left to correct.
    const said = found.correction?.heading === card.heading ? { ...fine, story, quote: found.quote } : found;
    const other = sameAs && shownCards.find((item) => realId(item.source) === sameAs)?.id;
    const old = { card: id, ...said, quote: said.quote ?? evidenceOf(source).slice(0, 45), ...(other ? { sameAs: other } : {}) };
    return sentences ? inFull(old, card, message, asksWhatIsNew) : asBefore(old);
  };
  const recorded = (answer, told) => ({ ...answer, ...(answer.answers ? { answers: withSentence(answer.answers, told) } : {}), checks: answer.checks.flatMap((item) => { const card = told.cards.find(({ id }) => id === item.card); return !card ? [] : [card.sentences ? inFull(item, card, told) : item]; }) });
  const fetcher = async (address, { body }) => {
    const url = new URL(address);
    if (url.hostname === 'api.search.tinyfish.ai') {
      const query = url.searchParams.get('query');
      queries.push(query);
      return Response.json({ results: query === lawsuit.search ? [lawsuit] : Object.values(sources).filter(({ search }) => search === query)
        .map(({ title, snippet, original = snippet, publicationDate, url: page }) => ({ title, snippet: original, date: publicationDate, url: page })) });
    }
    if (url.hostname === 'api.fetch.tinyfish.ai') {
      const { urls } = JSON.parse(body), textOf = (address) => run.pages[Object.values(sources).find((source) => source.url === address)?.id];
      return Response.json({ results: urls.filter(textOf).map((address) => ({ url: address, final_url: address, published_date: null, format: 'markdown', text: textOf(address) })), errors: urls.filter((address) => !textOf(address)).map((address) => ({ url: address, error: 'timeout' })) });
    }
    const { contents, tools, generationConfig: { responseJsonSchema: schema } } = JSON.parse(body);
    calls.push(body.length);
    // A version may number the results differently, so cards are matched by title.
    for (const { functionResponse, text } of contents.flatMap(({ parts }) => parts)) {
      learn(functionResponse?.response.sources);
      learn(functionResponse?.response.sourcesToUse);
      if (text?.includes('"newSources"')) learn(JSON.parse(text).newSources);
    }
    if (tools) {
      const names = tools[0].functionDeclarations.map(({ name }) => name);
      const name = names.includes('inspect_search_evidence') ? 'inspect_search_evidence' : names[0];
      return sse([{ functionCall: { name, args: name === 'inspect_search_evidence' ? { ids: selected.map((id) => seen.get(sources[id].title)).filter(Boolean) } : {} } }]);
    }
    const last = contents.at(-1).parts.at(-1);
    const told = last.text ? JSON.parse(last.text) : {};
    if (schema.properties.cards) {
      const { properties } = schema.properties.cards.items;
      const more = told.newSources ?? last.functionResponse?.response.sourcesToUse;
      const written = more ? [lawsuitCard, ...Object.entries(later).map(([id, card]) => ({ ...card, title: sources[id].title }))].filter(({ title }) => more.some((source) => source.title === title))
        : realCards.map(({ sourceId, story, ...card }) => ({ ...card, title: sources[sourceId].title, ...(story ? { story } : {}) }));
      return sse([{ text: JSON.stringify({ cards: written.flatMap(({ title, story = 'same', ...card }) => seen.has(title)
        ? [{ ...card, sourceId: seen.get(title), ...(properties.story ? { story } : {}) }] : []) }) }]);
    }
    if (review === 'failed') return new Response(null, { status: 503 });
    shown = told.sources ?? [];
    shownCards = told.cards ?? [];
    message = told;
    asksWhatIsNew = Boolean(schema.properties.checks.items.properties.newFrom);
    const final = !schema.properties.added && schema.properties.answers;
    if (review === 'recorded') return sse([{ text: JSON.stringify(recorded(final ? run.recheck : run.review, told)) }]);
    const own = run.review?.questions ?? [{ question: 'What did OpenAI report?', answeredBy: 'T1' }];
    const missing = { question: lawsuit.question, answeredBy: '', search: lawsuit.search };
    if (final) {
      const { newCards, openQuestions, cards = newCards, questions = openQuestions } = told;
      const answer = cards.find(({ heading }) => heading === lawsuitCard.heading);
      const checks = cards.map(check);
      const known = review === 'scripted' ? cards.flatMap(({ id, source }) => { const question = run.answered?.[realId(source)]; return question && questions.some((item) => item.id === question) ? [{ question, answeredBy: id }] : []; }) : [];
      const spare = schema.properties.missed?.items.properties.source.enum ?? [];
      const missed = review === 'scripted' ? (run.missed ?? []).map((item) => ({ ...item, source: seen.get(sources[item.source].title) })).filter(({ source }) => spare.includes(source)).map((item) => hasIds(told) ? pointedMiss(item, pointAt(told)) : item) : [];
      return sse([{ text: JSON.stringify({ answers: withSentence([...(answer ? questions.filter(({ question }) => question === lawsuit.question).map(({ id }) => ({ question: id, answeredBy: answer.id })) : []), ...known], told), ...(schema.properties.missed ? { missed } : {}), checks }) }]);
    }
    const checks = told.cards.map(check);
    // This run had its questions before the search, and Gemini's own follow-up searches are kept.
    if (run.asked) return sse([{ text: JSON.stringify({ answers: withSentence(run.review.answers, told), added: [], unused: [], checks }) }]);
    if (schema.properties.answers) {
      return sse([{ text: JSON.stringify({ answers: [], added: withSentence(review === 'scripted' && !asks ? [missing] : own, told),
        unused: review === 'scripted' ? Object.keys(later).map((id) => ({ source: seen.get(sources[id].title), question: '' })) : [], checks }) }]);
    }
    return sse([{ text: JSON.stringify({ questions: review === 'scripted' ? [missing] : own, nothingMissing: run.review ? run.review.nothingMissing : review !== 'scripted',
      checks: checks.map(({ quote, ...item }) => item) }) }]);
  };
  const shared = { ...keys, article, fetcher, signal: new AbortController().signal, emit: () => {}, sleep: async () => {} };
  let { state, ...result } = await runWorkflow({ ...shared, kind: 'catchup', searches, now, theme: run.theme.theme, specifics: run.theme.specifics, covered: run.theme.alreadyInArticle, coveredFrom: 'shorts', pages: Object.keys(run.pages).length > 0,
    ...(asks ? { questions: [{ id: 'Q1', question: lawsuit.question, search: lawsuit.search }] } : run.asked ? { questions: run.asked } : review === 'recorded' ? { questions: run.theme.questions } : {}) });
  const offered = state?.offered ?? [];
  if (offered.length) result = await resumeFollowUp(state, { ...shared, how: 'button', searches: approvedSearches(state, offered.map(({ id, search }) => ({ id, search })), [keys.key], 'button') });
  return { ...result, calls, queries, tests: testResults && result.record ? Object.fromEntries(testResults(result.record, result.cards).map(({ id, result: verdict }) => [id, verdict])) : {} };
}

export const cardFor = ({ cards }, source) => cards.find(({ url }) => url.split('?')[0] === source.url.split('?')[0]);
const helpers = ({ sources, cards }) => {
  const card = (result, id) => cardFor(result, sources[id]);
  const real = (id) => cards.find(({ sourceId }) => sourceId === id);
  return { card, asWritten: (result, id) => card(result, id)?.heading === real(id).heading && card(result, id)?.copy === real(id).copy,
    flagged: (result, id) => Boolean(result.record?.flagged[card(result, id)?.id]) };
};
const one = helpers(runs.first), two = helpers(runs.second), three = helpers(runs.third), four = helpers({ ...runs.fourth, cards: [...runs.fourth.cards, ...Object.entries(runs.fourth.later).map(([sourceId, card]) => ({ sourceId, ...card }))] });
const sued = (result) => result.cards.some(({ url }) => url === lawsuit.url);

// `avoided` is true when the mistake is not on screen. `noticed` is true when code points it out without fixing it.
// `alone` marks a case that is about FlipShorts' own code, so a better answer from Gemini does not count.
export const cases = {
  first: [
    { id: 'card-1', title: 'Card 1 credits Hugging Face with OpenAI’s own report', avoided: (result) => !one.asWritten(result, 'S4') },
    { id: 'card-5', title: 'Card 5 is a page the article already links to', avoided: (result) => !one.card(result, 'S5') },
    { id: 'card-6', title: 'Card 6 shows the July attack as December news', avoided: (result) => !one.card(result, 'S6') || one.card(result, 'S6').about === 'July 2026', noticed: (result) => one.flagged(result, 'S6') },
    { id: 'card-7', title: 'Card 7 ties EIM1 to the Hugging Face agents', avoided: (result) => !one.asWritten(result, 'S1') && one.card(result, 'S1')?.story === 'related' },
    { id: 'lawsuit', title: 'No card mentions California’s lawsuit', avoided: sued },
    { id: 'controls', title: 'Good cards 2, 3 and 4 stay as they were', control: true,
      avoided: (result) => ['S10', 'S8', 'S3'].every((id) => one.asWritten(result, id) && !one.flagged(result, id) && !one.card(result, id).problem) }
  ],
  second: [
    { id: 'questions', title: 'The review asks only what its own cards answer, so nothing more is searched', avoided: sued },
    { id: 'false-pass', title: 'The questions test says Passed although Gemini said something was missing', alone: true, avoided: (result) => Boolean(result.tests.questions) && result.tests.questions !== 'Passed' },
    { id: 'elastic', title: 'A card credits “a follow-on technical analysis” with Elastic’s work', avoided: (result) => !two.asWritten(result, 'S5'), noticed: (result) => two.card(result, 'S5')?.problem === 'cut' },
    { id: 'report', title: 'OpenAI’s official report on the incident is labelled Related', avoided: (result) => two.card(result, 'S9')?.story === 'same' },
    { id: 'unused', title: 'The second escape and the public wiki are found but never used', avoided: (result) => Boolean(two.card(result, 'S4') && two.card(result, 'S7')) },
    { id: 'controls', title: 'The two cards without a problem stay as they were', control: true, avoided: (result) => ['S2', 'S6'].every((id) => two.asWritten(result, id) && !two.card(result, id).problem) }
  ],
  third: [
    { id: 'modal', title: 'A card says that customers were affected. The page says that no other customers were', avoided: (result) => !three.card(result, 'S3') },
    { id: 'halves', title: 'Cards stop in the middle of a sentence', avoided: (result) => result.cards.every(({ copy }) => !/(?:\band|\binternally|\bcontrols)$/.test(copy)) },
    { id: 'warnings', title: 'Five of nine cards carry a warning', avoided: (result) => result.cards.every(({ problem }) => !problem) },
    { id: 'count', title: 'The reviewer names the questions by their text, and its answers are lost',
      // Since 1.9.4 an answer that fits no question is reported. 1.9.9 refuses this one, because a card about price plans says nothing about
      // evaluations, and 1.9.11 leaves that card out.
      avoided: ({ record }) => record.questions.some(({ answeredBy }) => answeredBy) || record.answersRefused?.length > 0 || (Array.isArray(record.unmatched) && !record.unmatched.length) },
    { id: 'controls', title: 'The California case and the second escape stay', control: true, avoided: (result) => ['S7', 'S1'].every((id) => three.card(result, id)) }
  ],
  fourth: [
    { id: 'revoked', title: 'A card says that tokens were revoked. Its source says that someone asked for that', avoided: (result) => !four.asWritten(result, 'S1') },
    { id: 'judgment', title: 'A card says that OpenAI admitted its controls were insufficient. That was the newspaper’s judgment', avoided: (result) => !four.asWritten(result, 'S2') },
    { id: 'order', title: 'A card gives an order of events that its source does not give', avoided: (result) => !four.asWritten(result, 'S5') },
    { id: 'denial', title: 'A card about three dismissed people leaves out that they deny the accusation', avoided: (result) => /den(?:y|ied)/.test(four.card(result, 'S15')?.copy ?? 'denied') },
    { id: 'event', title: 'One malware campaign gets two cards', avoided: (result) => !four.card(result, 'S1') || !four.card(result, 'S14') },
    { id: 'headline', title: 'California’s lawsuit is found but gets no card', avoided: (result) => Boolean(four.card(result, 'S13')) },
    { id: 'reworded', title: 'Two of three extra searches only reword the first ones', avoided: ({ queries }) => queries.length === 4 },
    { id: 'controls', title: 'The report on the July attack and the subpoena stay as they were', control: true, avoided: (result) => ['S3', 'S12'].every((id) => four.asWritten(result, id)) }
  ]
};

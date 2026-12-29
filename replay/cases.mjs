// Replays three real Catch me up runs against any version of FlipShorts, without a key.
// TinyFish's results and Gemini's cards come from the published logs. What Gemini would do differently is scripted, because it
// needs a key: a scripted question or review shows what FlipShorts does with it, not whether Gemini would come up with it.
import { readFileSync } from 'node:fs';

function readLog(name, numbers) {
  const log = readFileSync(new URL(`../run-logs/${name}`, import.meta.url), 'utf8').split(/\r?\n/);
  const step = (number) => {
    const start = log.findIndex((line) => line.startsWith(`STEP ${number} of `)) + 2;
    const end = log.findIndex((line, i) => i > start && line.startsWith('====='));
    return JSON.parse(log.slice(start, end).join('\n'));
  };
  const answer = (number) => JSON.parse(step(number).content.parts[0].text);
  const { searches, sources } = step(numbers.sources);
  const more = numbers.moreSources ? step(numbers.moreSources).sources : [];
  return { searches, sources: Object.fromEntries([...sources, ...more].map((source) => [source.id, source])), selected: step(numbers.selected).ids, cards: answer(numbers.cards).cards,
    theme: step(1), review: numbers.review && answer(numbers.review), recheck: numbers.recheck && answer(numbers.recheck),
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

// `findings` is what a careful reader found by hand, in the form of a review. `later` holds cards for results that were found but not used.
export const runs = {
  first: { ...readLog('catch-me-up-since.txt', { sources: 21, selected: 26, cards: 33 }), now: new Date('2026-12-22T18:53:00Z'), later: {},
    findings: {
      S4: wrong('OpenAI Releases Report on the Hugging Face Agent Attack', 'OpenAI’s report says autonomous agents worked together, got around production security controls and attacked production systems.', 'OpenAI Report'),
      S6: { ...fine, earlierEvent: true },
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
  third: { ...readLog('catch-me-up-since-v1.9.2.txt', { sources: 22, moreSources: 53, selected: 27, cards: 33, review: 40, moreCards: 64, recheck: 70 }), now: new Date('2026-12-29T04:55:09Z'), findings: {} }
};

const sse = (parts) => new Response(`data: ${JSON.stringify({ candidates: [{ content: { role: 'model', parts }, finishReason: 'STOP' }] })}\n\n`,
  { headers: { 'Content-Type': 'text/event-stream' } });

// `review` is "scripted" (finds every mistake), "blind" (finds none, like the real one), "recorded" (Gemini's own answers) or "failed".
// `asks` adds the question a good first reading would write before the search. Versions before 1.9.2 have no place for it.
export async function replay({ runWorkflow, approvedSearches, resumeFollowUp, testResults }, run, review = 'scripted', asks = false) {
  const { sources, searches, selected, cards: realCards, findings, later, now } = run;
  const seen = new Map();
  const calls = [], queries = [];
  const learn = (found) => { for (const source of found ?? []) seen.set(source.title, source.id); };
  const realId = (id) => Object.values(sources).find(({ title }) => seen.get(title) === id)?.id;
  // A blind reviewer accepts the label it is given. The quote is one that any reviewer could give: the start of what it was shown.
  let shown = [];
  const evidenceOf = (id) => { const source = shown.find((item) => item.id === id); return source?.snippet || source?.title || (sources[realId(id)] ?? lawsuit).snippet; };
  const check = ({ id, sourceId, source = sourceId, story }) => ({ card: id, ...(review === 'scripted' && findings[realId(source)] || { ...fine, story }), quote: evidenceOf(source).slice(0, 45) });
  const fetcher = async (address, { body }) => {
    const url = new URL(address);
    if (url.hostname === 'api.search.tinyfish.ai') {
      const query = url.searchParams.get('query');
      queries.push(query);
      return Response.json({ results: query === lawsuit.search ? [lawsuit] : Object.values(sources).filter(({ search }) => search === query)
        .map(({ title, snippet, publicationDate, url: page }) => ({ title, snippet, date: publicationDate, url: page })) });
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
    if (review === 'recorded') return sse([{ text: JSON.stringify(schema.properties.unused ? run.review : run.recheck) }]);
    const own = run.review?.questions ?? [{ question: 'What did OpenAI report?', answeredBy: 'T1' }];
    const missing = { question: lawsuit.question, answeredBy: '', search: lawsuit.search };
    if (schema.properties.answers && !schema.properties.unused) {
      const { newCards, openQuestions, cards = newCards, questions = openQuestions } = told;
      const answer = cards.find(({ heading }) => heading === lawsuitCard.heading);
      const checks = cards.map(check);
      return sse([{ text: JSON.stringify({ answers: answer ? questions.filter(({ question }) => question === lawsuit.question).map(({ id }) => ({ question: id, answeredBy: answer.id })) : [], checks }) }]);
    }
    const checks = told.cards.map(check);
    if (schema.properties.answers) {
      return sse([{ text: JSON.stringify({ answers: [], added: review === 'scripted' && !asks ? [missing] : own,
        unused: review === 'scripted' ? Object.keys(later).map((id) => ({ source: seen.get(sources[id].title), question: '' })) : [], checks }) }]);
    }
    return sse([{ text: JSON.stringify({ questions: review === 'scripted' ? [missing] : own, nothingMissing: run.review ? run.review.nothingMissing : review !== 'scripted',
      checks: checks.map(({ quote, ...item }) => item) }) }]);
  };
  const shared = { ...keys, article, fetcher, signal: new AbortController().signal, emit: () => {}, sleep: async () => {} };
  let { state, ...result } = await runWorkflow({ ...shared, kind: 'catchup', searches, now, theme: run.theme.theme, specifics: run.theme.specifics, covered: run.theme.alreadyInArticle, coveredFrom: 'shorts',
    ...(asks ? { questions: [{ id: 'Q1', question: lawsuit.question, search: lawsuit.search }] } : review === 'recorded' ? { questions: run.theme.questions } : {}) });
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
const one = helpers(runs.first), two = helpers(runs.second), three = helpers(runs.third);
const sued = (result) => result.cards.some(({ url }) => url === lawsuit.url);

// `avoided` is true when the mistake is not on screen. `noticed` is true when code points it out without fixing it.
// `alone` marks a case that is about FlipShorts' own code, so a better answer from Gemini does not count.
export const cases = {
  first: [
    { id: 'card-1', title: 'Card 1 credits Hugging Face with OpenAI’s own report', avoided: (result) => !one.asWritten(result, 'S4') },
    { id: 'card-5', title: 'Card 5 is a page the article already links to', avoided: (result) => !one.card(result, 'S5') },
    { id: 'card-6', title: 'Card 6 shows the July attack as December news', avoided: (result) => one.card(result, 'S6')?.about === 'July 2026', noticed: (result) => one.flagged(result, 'S6') },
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
    { id: 'count', title: 'The reviewer names the questions by their text, and the result says 0 of 3 answered', avoided: (result) => result.record.questions.some(({ answeredBy }) => answeredBy) },
    { id: 'controls', title: 'The California case and the second escape stay', control: true, avoided: (result) => ['S7', 'S1'].every((id) => three.card(result, id)) }
  ]
};

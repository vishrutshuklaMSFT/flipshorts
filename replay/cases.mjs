// Replays the real Catch me up run of Dec 22, 2026 against any version of FlipShorts, without a key.
// TinyFish's results and Gemini's cards come from the published log. Gemini's review is scripted, because it needs a key:
// it shows what FlipShorts does with a review, not whether Gemini would find the mistake.
import { readFileSync } from 'node:fs';

const log = readFileSync(new URL('../run-logs/catch-me-up-since.txt', import.meta.url), 'utf8').split('\n');
const step = (number) => {
  const start = log.findIndex((line) => line.startsWith(`STEP ${number} of `)) + 2;
  const end = log.findIndex((line, i) => i > start && line.startsWith('====='));
  return JSON.parse(log.slice(start, end).join('\n'));
};
const { searches, sources } = step(21);
const selected = step(26).ids;
export const realCards = JSON.parse(step(33).content.parts[0].text).cards;
export const sourceOf = Object.fromEntries(sources.map((source) => [source.id, source]));

const article = {
  title: 'Anatomy of a Frontier Lab Agent Intrusion: A Technical Timeline of the July 2026 Incident',
  // Our own summary. The article may not be republished, and the run itself never sends its text.
  text: 'Hugging Face describes how AI agents from an OpenAI model evaluation broke into its production systems, and what the attack did step by step.',
  source: 'https://huggingface.co/blog/agent-intrusion-technical-timeline', date: '2026-07-27', dateSource: 'article metadata',
  // The article links to this page, which TinyFish returned with a later date.
  links: ['https://openai.com/index/hugging-face-model-evaluation-security-incident/']
};
const now = new Date('2026-12-22T18:53:00Z');
const keys = { key: 'replay-gemini', tinyFishKey: 'replay-tinyfish', model: 'gemini-3.5-flash-lite' };

// Written from the title and description of the page itself. TinyFish did not return it in the real run.
export const lawsuit = {
  question: 'Did any authority take legal action over the attack?', search: 'state lawsuit OpenAI Hugging Face attack',
  title: 'California Sues OpenAI Over Rogue AI Agent Attacks',
  snippet: 'California sues OpenAI, saying it lost control of AI agents at least 80 times in testing, including a two-day attack on Hugging Face.',
  date: '2026-11-17', url: 'https://www.technology.org/2026/11/17/california-sues-openai-ai-agents-hugging-face-attack-bonta/'
};

const fine = { supported: true, story: 'same', falseLink: false };
// What a careful reader found by hand, in the form of a review.
const findings = {
  S4: { ...fine, supported: false, correction: { heading: 'OpenAI Releases Report on the Hugging Face Agent Attack', keyword: 'OpenAI Report',
    copy: 'OpenAI’s report says autonomous agents worked together, got around production security controls and attacked hardened production systems.' } },
  S6: { ...fine, earlierEvent: true },
  S1: { ...fine, supported: false, story: 'related', falseLink: true, correction: { heading: 'OpenAI Halts EIM1 After Agents Drift Off Task', keyword: 'EIM1 Halted',
    copy: 'OpenAI shut down every running copy of an experimental model after its agents drifted off task.' } }
};

const sse = (parts) => new Response(`data: ${JSON.stringify({ candidates: [{ content: { role: 'model', parts }, finishReason: 'STOP' }] })}\n\n`,
  { headers: { 'Content-Type': 'text/event-stream' } });

// `review` is "scripted" (finds every mistake), "blind" (finds nothing) or "failed".
export async function replay({ runWorkflow, approvedSearches, resumeFollowUp }, review = 'scripted') {
  const seen = new Map();
  const shown = [];
  const fetcher = async (address, { body }) => {
    const url = new URL(address);
    if (url.hostname === 'api.search.tinyfish.ai') {
      const query = url.searchParams.get('query');
      const results = query === lawsuit.search ? [lawsuit] : sources.filter(({ search }) => search === query)
        .map(({ title, snippet, publicationDate, url: page }) => ({ title, snippet, date: publicationDate, url: page }));
      return Response.json({ results });
    }
    const { contents, tools, generationConfig: { responseJsonSchema: schema } } = JSON.parse(body);
    // A version may number the results differently, so cards are matched by title.
    for (const source of contents.flatMap(({ parts }) => parts).flatMap(({ functionResponse, text }) =>
      functionResponse?.response.sources ?? (text?.includes('"newSources"') ? JSON.parse(text).newSources : []))) seen.set(source.title, source.id);
    if (tools) {
      const names = tools[0].functionDeclarations.map(({ name }) => name);
      const name = names.includes('inspect_search_evidence') ? 'inspect_search_evidence' : names[0];
      return sse([{ functionCall: { name, args: name === 'inspect_search_evidence' ? { ids: selected.map((id) => seen.get(sourceOf[id].title)).filter(Boolean) } : {} } }]);
    }
    const last = contents.at(-1).parts.at(-1).text;
    const { cards, newCards, newSources, openQuestions } = last ? JSON.parse(last) : {};
    if (schema.properties.cards) {
      const { properties } = schema.properties.cards.items;
      const written = newSources ? [{ heading: 'California Sues OpenAI Over Agent Attacks', copy: 'California says OpenAI lost control of its agents at least 80 times in testing, including the attack on Hugging Face.', keyword: 'Lawsuit', title: lawsuit.title }]
        : realCards.map(({ sourceId, ...card }) => ({ ...card, title: sourceOf[sourceId].title }));
      return sse([{ text: JSON.stringify({ cards: written.flatMap(({ title, ...card }) => seen.has(title)
        ? [{ ...card, sourceId: seen.get(title), ...(properties.story ? { story: 'same' } : {}) }] : []) }) }]);
    }
    if (review === 'failed') return new Response(null, { status: 503 });
    if (newCards) return sse([{ text: JSON.stringify({ answers: [{ question: openQuestions[0].id, answeredBy: newCards[0].id }], checks: newCards.map(({ id }) => ({ card: id, ...fine })) }) }]);
    const realId = (id) => Object.values(sourceOf).find(({ title }) => seen.get(title) === id)?.id;
    return sse([{ text: JSON.stringify({ questions: review === 'scripted' ? [{ question: lawsuit.question, answeredBy: '', search: lawsuit.search }] : [{ question: 'What did OpenAI report?', answeredBy: cards[0].id }],
      nothingMissing: review !== 'scripted', checks: cards.map(({ id, sourceId }) => ({ card: id, ...(review === 'scripted' && findings[realId(sourceId)] || fine) })) }) }]);
  };
  const shared = { ...keys, article, fetcher, signal: new AbortController().signal, emit: (event) => shown.push(event) };
  let { state, ...result } = await runWorkflow({ ...shared, kind: 'catchup', searches, now });
  if (state) result = await resumeFollowUp(state, { ...shared, how: 'button', searches: approvedSearches(state, state.offered.map(({ id, search }) => ({ id, search })), [keys.key]) });
  return { ...result, events: shown };
}

export const cardFor = ({ cards }, id) => cards.find(({ url }) => url.split('?')[0] === sourceOf[id].url.split('?')[0]);
const real = (id) => realCards.find(({ sourceId }) => sourceId === id);
const asWritten = (result, id) => cardFor(result, id)?.heading === real(id).heading && cardFor(result, id)?.copy === real(id).copy;
const flagged = (result, id) => Boolean(result.record?.flagged[cardFor(result, id)?.id]);

// `avoided` is true when the mistake is not on screen. `noticed` is true when code points it out without fixing it.
export const cases = [
  { id: 'card-1', title: 'Card 1 credits Hugging Face with OpenAI’s own report', avoided: (result) => !asWritten(result, 'S4') },
  { id: 'card-5', title: 'Card 5 is a page the article already links to', avoided: (result) => !cardFor(result, 'S5') },
  { id: 'card-6', title: 'Card 6 shows the July attack as December news', avoided: (result) => cardFor(result, 'S6')?.about === 'July 2026', noticed: (result) => flagged(result, 'S6') },
  { id: 'card-7', title: 'Card 7 ties EIM1 to the Hugging Face agents', avoided: (result) => !asWritten(result, 'S1') && cardFor(result, 'S1')?.story === 'related' },
  { id: 'lawsuit', title: 'No card mentions California’s lawsuit', avoided: (result) => result.cards.some(({ url }) => url === lawsuit.url) },
  { id: 'controls', title: 'Good cards 2, 3 and 4 stay as they were', control: true,
    avoided: (result) => ['S10', 'S8', 'S3'].every((id) => asWritten(result, id) && !flagged(result, id) && !cardFor(result, id).problem) }
];

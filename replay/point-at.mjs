// Since v1.9.8, the reviewer proves a card with the IDs of source sentences and no longer copies their words. The tests and replays still name
// a proof by its words, because that can be read. This looks up the IDs in what the reviewer was sent.
const flat = (text) => text.toLowerCase().replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/[*_]/g, '').replace(/\s+/g, ' ').trim();
export const withoutIds = (text) => text?.replace(/\[S\d+\.\d+\] ?/g, '');

// Returns a function that finds the ID of the sentence with these words. No words give "none", and words that are not there an ID that does not exist.
export function pointAt({ sources = [], sourcesWithoutCard = [] }) {
  const known = new Map([...sources, ...sourcesWithoutCard].filter((source) => source.title).map(({ id, title, page, text, snippet = '' }) => [id, [title, ...(page ?? text ?? [snippet])]
    .flatMap((part) => [...part.matchAll(/\[(S\d+\.\d+)\] (.*?)(?= \[S\d+\.\d+\] |$)/gs)].map(([, name, sentence]) => ({ name, sentence: flat(sentence) })))]));
  return (source, words) => !words ? 'none' : (known.get(source) ?? []).find(({ sentence }) => sentence.includes(flat(words)) || flat(words).includes(sentence))?.name ?? `${source}.99`;
}

// A check in the format of v1.9.6 and v1.9.7, with the quotes turned into IDs.
export function pointedCheck({ proof, omitted, storyQuote, earlierEvent, correction, ...check }, source, point, oldDate) {
  const { quote, ...better } = correction ?? {}, dated = earlierEvent && point(source, oldDate);
  return { ...check, proof: proof.map(({ quote: words, ...entry }) => ({ from: words ? [point(source, words)] : [], ...entry })), omitted: point(source, omitted), storyFrom: point(source, storyQuote),
    ...(earlierEvent === undefined ? {} : { earlierEvent: !earlierEvent ? 'none' : dated.endsWith('.99') ? `${source}.0` : dated }), ...(correction ? { correction: { ...better, from: quote ? [point(source, quote)] : [] } } : {}) };
}
export const pointedMiss = ({ storyQuote, titleSaysIt = false, news, isNew = true, sameEvent = 'none', ...item }, point) => ({ ...item, newsFrom: point(item.source, news), titleSaysIt, isNew, sameEvent, storyFrom: point(item.source, storyQuote) });

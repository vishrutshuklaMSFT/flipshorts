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

// The ID of a source's first sentence, or of its title if there is nothing else to read.
export function firstOf({ sources = [] }, id) {
  const { page, snippet = '' } = sources.find((source) => source.id === id) ?? {};
  return (page ?? [snippet]).join(' ').match(/\[(S\d+\.\d+)\]/)?.[1] ?? `${id}.0`;
}

// A check in the format of v1.9.6 and v1.9.7, with the quotes turned into IDs. Since v1.9.9 it also names the sentence with something new: `newFrom`
// is that ID. A check without it is an older one, and then nothing is said about it.
export function pointedCheck({ proof, omitted, storyQuote, earlierEvent, correction, ...check }, source, point, oldDate) {
  const { quote, ...better } = correction ?? {}, dated = earlierEvent && point(source, oldDate);
  return { ...check, proof: proof.map(({ quote: words, ...entry }) => ({ from: words ? [point(source, words)] : [], ...entry })), omitted: point(source, omitted), storyFrom: point(source, storyQuote),
    ...(earlierEvent === undefined ? {} : { earlierEvent: !earlierEvent ? 'none' : dated.endsWith('.99') ? `${source}.0` : dated }), ...(correction ? { correction: { ...better, from: quote ? [point(source, quote)] : [] } } : {}) };
}
export const pointedMiss = ({ storyQuote, titleSaysIt = false, news, newsFrom, isNew = true, sameEvent = 'none', ...item }, point) => ({ ...item, newsFrom: newsFrom ?? point(item.source, news), titleSaysIt, isNew, sameEvent, storyFrom: point(item.source, storyQuote) });

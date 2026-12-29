export const languages = { en: 'English', kn: 'Kannada', de: 'German' };
export const themes = { comic: 'Comic', field: 'Field Notes', blueprint: 'Blueprint' };
export const tones = { auto: 'Auto tone', comic: 'Playful', field: 'Observational', blueprint: 'Analytical' };
export const scenes = {
  capture: 'Device with a lit recording indicator; use for noticing or collecting a signal.',
  transcript: 'The same signal becomes a transcript; use for turning an input into notes or actions.',
  overlap: 'The same device picks up a second waveform; use for spillover or overlapping inputs.',
  pipeline: 'Three stages slide into an ordered path; use for a process with sequential steps.',
  permission: 'An access gate connects to a downstream result; use for an input enabling an unexpected action.',
  attribution: 'Two labels change places; use for mixed or mistaken attribution.',
  inference: 'Two layers separate; use to distinguish evidence from interpretation.',
  network: 'Related developments connect to a center; use for examples of a broader trend.',
  balance: 'Two sides move into comparison; use for a tension, contrast or trade-off.',
  stack: 'Notes regroup under a focal point; use for an important idea without a literal process.'
};
export const defaultModel = 'gemini-3.5-flash-lite';
export const geminiModels = {
  [defaultModel]: 'Gemini 3.5 Flash-Lite',
  'gemini-3.6-flash': 'Gemini 3.6 Flash',
  'gemini-3.8-flash': 'Gemini 3.8 Flash'
};
export const languageLimit = 60;
export const languageError = 'Enter a language name or locale, such as Arabic, 日本語, or pt-BR (up to 60 characters).';

export function outputLanguage(value) {
  if (typeof value !== 'string' || value.length > languageLimit ||
      !/^[\p{L}\p{M}\p{N} \u200c\u200d,'’().-]+$/u.test(value)) return null;
  const name = value.normalize('NFC').trim().replace(/ +/g, ' ');
  return name.length <= languageLimit && /\p{L}/u.test(name) ? name : null;
}

export function canonicalLanguageTag(value) {
  if (typeof value !== 'string' || value.length > 48 || !/^[a-z]{2,8}(?:-[a-z0-9]{1,8})*$/i.test(value)) return null;
  try {
    return Intl.getCanonicalLocales(value)[0] ?? null;
  } catch (error) {
    if (error instanceof RangeError) return null;
    throw error;
  }
}

const cardFields = {
  heading: { type: 'string' },
  copy: { type: 'string' },
  scene: { type: 'string', enum: Object.keys(scenes) },
  labels: { type: 'array', minItems: 2, maxItems: 3, items: { type: 'string' } },
  cites: { type: 'array', maxItems: 3, items: { type: 'string' } }
};
export const responseSchema = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    languageTag: { type: 'string', description: 'The BCP 47 tag of the edition language, or und if uncertain.' },
    theme: { type: 'string', enum: Object.keys(themes) },
    cards: {
      type: 'array', maxItems: 10,
      items: { type: 'object', properties: cardFields, required: ['heading', 'copy', 'scene', 'labels'], additionalProperties: false }
    }
  },
  required: ['title', 'languageTag', 'theme', 'cards'],
  additionalProperties: false
};
// Asked for after the cards, so it never delays them. It only feeds Catch me up since... and is checked apart from the deck.
export const followUpSchema = {
  type: 'object',
  properties: {
    theme: { type: 'string' },
    specifics: { type: 'array', maxItems: 5, items: { type: 'string' } },
    questions: { type: 'array', minItems: 1, maxItems: 6, items: { type: 'object', properties: { question: { type: 'string' }, search: { type: 'string' } },
      required: ['question', 'search'], additionalProperties: false } },
    covered: { type: 'array', maxItems: 8, items: { type: 'string' } }
  },
  required: ['theme', 'specifics', 'questions', 'covered'],
  additionalProperties: false
};
// The covered points come last, so an answer that breaks or stops inside them still gives everything before them.
export function parseBeforeCovered(text, depth = 1) {
  const end = text.search(/,\s*"covered"\s*:/);
  if (end < 0) return undefined;
  try { return JSON.parse(text.slice(0, end) + '}'.repeat(depth)); } catch { return undefined; }
}
export const requestSchema = {
  ...responseSchema,
  properties: { ...responseSchema.properties, followUp: followUpSchema },
  required: [...responseSchema.required, 'followUp']
};
export const answerLimit = 24000;
// The most of Gemini's thinking summary that FlipShorts keeps for one call.
export const summaryLimit = 20000;
const quoteLimit = 180;
export const requestCaptureLimit = 512000;
export const nestingLimit = 16;
export const draftLimits = { heading: 82, copy: 500 };
const titleLimit = 110;
const labelLimit = 40;
const minCards = 1;
export const maxCards = responseSchema.properties.cards.maxItems;
export const invalidCardText = /[\x00-\x1f\x7f\u202a-\u202e]/u;
export const validationRules = {
  terminal: 'The SSE stream must finish normally with STOP. MAX_TOKENS allows one retry. An interrupted stream, provider error, block or cancellation cannot be verified.',
  parse: `The complete answer must parse as JSON. The answer capture/parse limit is ${answerLimit.toLocaleString('en-US')} UTF-16 code units.`,
  incremental: `The streaming tokenizer checks JSON syntax, rejects duplicate object keys, limits nesting to ${nestingLimit}, and validates each closed card before it becomes a preview.`,
  schema: 'At the end of the stream, FlipShorts checks the JSON Schema below, also sent to Gemini for structured output. followUp is the exception: it only prepares Catch me up since..., so a missing or broken one never affects the cards.',
  local: `At least ${minCards} card. Title ≤ ${titleLimit}, heading ≤ ${draftLimits.heading}, copy ≤ ${draftLimits.copy}, and each label ≤ ${labelLimit} UTF-16 code units. Quotes over ${quoteLimit} are shortened or dropped and never fail a card. These fields must be nonblank, well-formed plain text without ASCII control characters or bidi embedding/override characters. languageTag must be a canonicalizable BCP 47 tag. For known language names and recognized short-base locales, the tag must match the language and any explicit script (inferred if omitted by the model). This does not check translation accuracy.`
};
const bounded = (value, max) => typeof value === 'string' && value.trim().length > 0 &&
  value.length <= max && value.isWellFormed() && !invalidCardText.test(value);

// Only the schema keywords used by this extension are needed. Paths contain schema keys, never model-provided keys.
export function schemaProblem(value, schema = responseSchema, path = '$') {
  if (schema.type === 'object') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return `${path}: expected object`;
    for (const key of schema.required) {
      if (!Object.hasOwn(value, key)) return `${path}.${key}: required field`;
    }
    if (schema.additionalProperties === false && Object.keys(value).some((key) => !Object.hasOwn(schema.properties, key))) {
      return `${path}: unexpected field`;
    }
    for (const [key, rule] of Object.entries(schema.properties)) {
      if (!Object.hasOwn(value, key)) continue;
      const problem = schemaProblem(value[key], rule, `${path}.${key}`);
      if (problem) return problem;
    }
  } else if (schema.type === 'array') {
    if (!Array.isArray(value)) return `${path}: expected array`;
    if (value.length < (schema.minItems ?? 0) || value.length > (schema.maxItems ?? Infinity)) return `${path}: item count`;
    for (const [index, item] of value.entries()) {
      const problem = schemaProblem(item, schema.items, `${path}[${index}]`);
      if (problem) return problem;
    }
  } else if (schema.type === 'boolean') {
    if (typeof value !== 'boolean') return `${path}: expected true or false`;
  } else if (schema.type === 'string') {
    if (typeof value !== 'string') return `${path}: expected string`;
    if (schema.enum && !schema.enum.includes(value)) return `${path}: value not allowed`;
  }
  return null;
}

export function cardProblem(card, path = '$') {
  const schemaError = schemaProblem(card, responseSchema.properties.cards.items, path);
  if (schemaError) return schemaError;
  const localError = localCardProblem(card);
  return localError && `${path}.${localError}`;
}

// Quotes only drive highlighting, so one that cannot be used never costs the card. A long one is shortened at a word if the
// article still contains it, and dropped otherwise.
export function repairCites(card, article = '') {
  if (!card || typeof card !== 'object' || !Object.hasOwn(card, 'cites')) return { card, repaired: 0 };
  const given = Array.isArray(card.cites) ? card.cites : [null];
  const cites = given.flatMap((quote) => {
    if (bounded(quote, quoteLimit)) return [quote];
    if (typeof quote !== 'string' || quote.length <= quoteLimit) return [];
    const start = quote.slice(0, quoteLimit);
    const short = (/\s/u.test(quote[quoteLimit]) ? start : start.replace(/\s+\S*$/u, '')).trimEnd();
    return bounded(short, quoteLimit) && article.split('\n\n').some((paragraph) => paragraph.includes(short)) ? [short] : [];
  }).slice(0, responseSchema.properties.cards.items.properties.cites.maxItems);
  const repaired = given.filter((quote) => !cites.includes(quote)).length;
  return repaired ? { card: { ...card, cites }, repaired } : { card, repaired };
}

export const validCard = (card) => cardProblem(card) === null;

export function deckProblem(value, requestedLanguage = '') {
  return schemaProblem(value) ?? localDeckProblem(value, requestedLanguage);
}

function localCardProblem(card) {
  if (!bounded(card.heading, draftLimits.heading)) return 'heading';
  if (!bounded(card.copy, draftLimits.copy)) return 'copy';
  for (let index = 0; index < card.labels.length; index++) {
    if (!bounded(card.labels[index], labelLimit)) return `labels[${index}]`;
  }
  if (card.cites?.some((quote) => !bounded(quote, quoteLimit))) return 'cites';
  return null;
}

export function localDeckProblem(value, requestedLanguage) {
  if (!bounded(value.title, titleLimit)) return 'title';
  const languageProblem = deckLanguageProblem(value.languageTag, requestedLanguage);
  if (languageProblem) return languageProblem;
  if (value.cards.length < minCards) return 'cards length';
  for (const [index, card] of value.cards.entries()) {
    const problem = localCardProblem(card);
    if (problem) return `cards[${index}].${problem}`;
  }
  return null;
}

export function deckLanguageProblem(tag, requestedLanguage) {
  const reported = canonicalLanguageTag(tag);
  const named = Object.keys(languages).find((tag) => languages[tag].toLowerCase() === requestedLanguage.toLowerCase());
  const requested = named || (/^[a-z]{2,3}(?:-[a-z0-9]{1,8})*$/i.test(requestedLanguage) && canonicalLanguageTag(requestedLanguage));
  if (!reported) return 'languageTag';
  if (requested) {
    const expected = new Intl.Locale(requested);
    const actual = new Intl.Locale(reported);
    if (expected.language !== actual.language || (expected.script && expected.script !== actual.maximize().script)) return 'languageTag mismatch';
  }
  return null;
}

export const validDeck = (value) => deckProblem(value) === null;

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
  labels: { type: 'array', minItems: 2, maxItems: 3, items: { type: 'string' } }
};
export const responseSchema = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    languageTag: { type: 'string', description: 'The BCP 47 tag of the edition language, or und if uncertain.' },
    theme: { type: 'string', enum: Object.keys(themes) },
    cards: {
      type: 'array', maxItems: 10,
      items: { type: 'object', properties: cardFields, required: Object.keys(cardFields), additionalProperties: false }
    }
  },
  required: ['title', 'languageTag', 'theme', 'cards'],
  additionalProperties: false
};
const exact = (value, keys) => value !== null && typeof value === 'object' && !Array.isArray(value) &&
  Object.keys(value).length === keys.length && keys.every((key) => Object.hasOwn(value, key));
export const draftLimits = { heading: 82, copy: 500 };
export const invalidCardText = /[\x00-\x1f\x7f\u202a-\u202e]/u;
const bounded = (value, max) => typeof value === 'string' && value.trim().length > 0 &&
  value.length <= max && value.isWellFormed() && !invalidCardText.test(value);

export function cardProblem(card) {
  if (!exact(card, Object.keys(cardFields))) return 'card fields';
  if (!bounded(card.heading, draftLimits.heading)) return 'heading';
  if (!bounded(card.copy, draftLimits.copy)) return 'copy';
  if (!Object.hasOwn(scenes, card.scene)) return 'scene';
  if (!Array.isArray(card.labels) || card.labels.length < 2 || card.labels.length > 3 ||
      !card.labels.every((label) => bounded(label, 40))) return 'labels';
  return null;
}

export const validCard = (card) => cardProblem(card) === null;

export function deckProblem(value, requestedLanguage = '') {
  if (!exact(value, responseSchema.required)) return 'deck fields';
  if (!bounded(value.title, 110)) return 'title';
  const reported = canonicalLanguageTag(value.languageTag);
  const named = Object.keys(languages).find((tag) => languages[tag].toLowerCase() === requestedLanguage.toLowerCase());
  const requested = named || (/^[a-z]{2,3}(?:-[a-z0-9]{1,8})*$/i.test(requestedLanguage) && canonicalLanguageTag(requestedLanguage));
  if (!reported) return 'languageTag';
  if (requested) {
    const expected = new Intl.Locale(requested);
    const actual = new Intl.Locale(reported);
    if (expected.language !== actual.language || (expected.script && expected.script !== actual.maximize().script)) return 'languageTag mismatch';
  }
  if (!Object.hasOwn(themes, value.theme)) return 'theme';
  if (!Array.isArray(value.cards) || value.cards.length < 1 || value.cards.length > 10) return 'cards length';
  for (const [index, card] of value.cards.entries()) {
    const problem = cardProblem(card);
    if (problem) return `cards[${index}].${problem}`;
  }
  return null;
}

export const validDeck = (value) => deckProblem(value) === null;

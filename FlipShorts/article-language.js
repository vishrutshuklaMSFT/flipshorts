import { canonicalLanguageTag, languages } from './contract.js';

const names = new Intl.DisplayNames('en', { type: 'language', fallback: 'none' });
const labels = { ...languages, 'zh-Hans': 'Chinese (Simplified)', 'zh-Hant': 'Chinese (Traditional)',
  'sr-Cyrl': 'Serbian (Cyrillic)', 'sr-Latn': 'Serbian (Latin)' };

export function sourceLanguage(value) {
  const tag = canonicalLanguageTag(typeof value === 'string' ? value.trim() : value);
  if (!tag || /^(?:und|mul|zxx|mis)(?:-|$)/i.test(tag)) return null;
  const label = Object.hasOwn(labels, tag) ? labels[tag] : names.of(tag);
  return label ? { tag, label } : null;
}

export const languagePresets = (`
  af am ar as az be bg bn bs ca ckb cs cy da de el en es et eu fa fi fil fr ga gl gu ha he hi hr hu hy id ig is it ja jv ka kk
  km kn ko ku ky lo lt lv mai mk ml mn mr ms mt my ne nl no or pa pa-Arab pl ps pt pt-BR ro ru sd si sk sl so sq sr-Cyrl
  sr-Latn sv sw ta te th ti tr uk ur uz vi xh yi yo zh-Hans zh-Hant zu
`).trim().split(/\s+/);

export async function detectArticleLanguage({ text, articleLang, documentLang }, detect) {
  const article = sourceLanguage(articleLang);
  try {
    const result = await detect(text.slice(0, 6000).replaceAll('[link omitted]', ' '));
    const best = result?.languages?.[0];
    if (result?.isReliable && best?.percentage >= 75) {
      const detected = sourceLanguage(best.language);
      if (detected) {
        const candidate = new Intl.Locale(detected.tag);
        const hint = article && new Intl.Locale(article.tag);
        if (hint?.language === candidate.language && (!hint.script || hint.script === candidate.maximize().script)) {
          return article;
        }
        return detected;
      }
    }
  } catch {
    // The article remains readable if Chrome's local detector is unavailable.
  }
  return article ?? sourceLanguage(documentLang);
}

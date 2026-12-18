export function readArticle() {
  const ignore = [
    'nav', 'footer', 'aside', 'form', 'dialog', 'figure', 'template', 'noscript',
    '[role="navigation"]', '[role="dialog"]', '[role="complementary"]', '[role="banner"]',
    '[aria-hidden="true"]', '[hidden]', '[inert]', '[contenteditable]',
    '[id*="cookie" i]', '[class*="cookie-banner" i]', '[class*="consent-banner" i]',
    '[class*="newsletter" i]', '[class*="social-share" i]', '[class*="related-" i]',
    '[class*="recommendation" i]', '[class*="advertisement" i]', '[class*="paywall" i]',
    '[class*="affiliate-disclaimer" i]', '[class*="author-bio" i]', '[class*="comments" i]'
  ].join(',');
  const normalize = (text) => text.replace(/\s+/gu, ' ').trim();
  // Strip visible URLs and addresses as well as structural link destinations.
  const clean = (text) => normalize(text).replace(
    /(?:https?:\/\/|www\.)[^\s<>]+|[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.[\p{L}]{2,}/giu,
    '[link omitted]'
  );
  const candidates = [...document.querySelectorAll(
    '[itemprop="articleBody"], .article-content, .entry-content, .post-content, .wp-block-post-content, article, main, [role="main"]'
  )].slice(0, 60);
  if (!candidates.length) {
    const paragraphs = [...document.querySelectorAll('p')].filter((p) => p.innerText.length >= 60);
    candidates.push(...new Set(paragraphs.slice(0, 60).flatMap(
      (p) => [p.parentElement, p.parentElement?.parentElement]
    ).filter((el) => el && el !== document.body && el !== document.documentElement)));
  }
  const cache = new Map();
  function piece(el) {
    if (cache.has(el)) return cache.get(el);
    let result;
    if (!el.closest(ignore) && !el.parentElement?.closest('li, blockquote, pre') &&
        el.checkVisibility({ visibilityProperty: true, opacityProperty: true, contentVisibilityAuto: false })) {
      const text = clean(el.innerText ?? '');
      const heading = /^H[2-4]$/.test(el.tagName);
      const linkLength = [...el.querySelectorAll('a')].reduce((n, a) => n + normalize(a.innerText ?? '').length, 0);
      if (text && linkLength / text.length < 0.65 && (heading || text.length >= (el.tagName === 'P' ? 24 : 6))) {
        result = { text, heading, paragraph: el.tagName === 'P' || el.tagName === 'BLOCKQUOTE' };
      }
    }
    cache.set(el, result);
    return result;
  }
  let best;
  for (const root of candidates) {
    if (root.closest(ignore)) continue;
    const seen = new Set();
    const pieces = [...root.querySelectorAll('p, h2, h3, h4, li, blockquote, pre')]
      .map(piece).filter((part) => part && !seen.has(part.text) && seen.add(part.text));
    const prose = pieces.filter((part) => part.paragraph && part.text.length >= 60);
    const length = prose.reduce((n, part) => n + part.text.length, 0);
    if (prose.length < 2 || length < 300) continue;
    const nested = root.querySelectorAll('article').length;
    const explicit = root.matches('[itemprop="articleBody"], .article-content, .entry-content, .post-content, .wp-block-post-content');
    const score = Math.min(length, 18000) * (explicit ? 1.65 : root.matches('article') ? 1.45 : 1) / Math.max(1, nested);
    if (!best || score > best.score) best = { root, pieces, score };
  }
  if (!best) return { error: 'No readable article body found. Try a public article page with visible text.' };
  const first = best.pieces.findIndex((part) => !part.heading);
  const last = best.pieces.findLastIndex((part) => !part.heading);
  const text = best.pieces.slice(Math.max(0, first - 1), last + 1).map((part) => part.text).join('\n\n');
  if (text.length > 70000) return { error: 'This article exceeds the 70,000-character limit. FlipShorts did not send or silently shorten it.' };
  const title = clean(best.root.querySelector('h1')?.innerText || document.querySelector('h1')?.innerText || document.title).slice(0, 240);
  const declared = best.root.closest('[lang]:not(html), [xml\\:lang]:not(html)');
  const lang = (element) => (element?.getAttribute('lang') ?? element?.getAttribute('xml:lang') ?? '').slice(0, 48);
  return { title: title || 'Untitled article', text, articleLang: lang(declared), documentLang: lang(document.documentElement) };
}

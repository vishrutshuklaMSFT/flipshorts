// Runs in the article tab. The response is parsed into an inert document that never executes or joins the page.
export async function fetchCommentsPage({ href, url, cancel }) {
  const slot = Symbol.for('flipshorts.comments-page');
  globalThis[slot]?.abort?.abort();
  delete globalThis[slot];
  if (cancel) return { status: 'canceled' };
  const articlePath = location.pathname.replace(/\/+$/, '');
  const target = URL.canParse(url) ? new URL(url) : null;
  if (location.href !== href || !articlePath || !target || target.origin !== location.origin || target.search || target.hash ||
      target.username || target.password || target.pathname.replace(/\/+$/, '') !== `${articlePath}/comments`) return { status: 'unavailable' };
  const start = performance.now();
  const abort = new AbortController();
  const pending = { abort };
  globalThis[slot] = pending;
  const timeout = AbortSignal.timeout(8000);
  const signal = AbortSignal.any([abort.signal, timeout]);
  let httpStatus;
  let bytes = 0;
  const report = (status) => ({ status, httpStatus, bytes, elapsedMs: performance.now() - start });
  try {
    const response = await fetch(target.href, { mode: 'same-origin', credentials: 'omit', redirect: 'error',
      referrerPolicy: 'no-referrer', headers: { Accept: 'text/html' }, signal });
    httpStatus = response.status;
    const html = /^text\/html\b/i.test(response.headers.get('Content-Type') ?? '');
    if (!response.ok || !html || !response.body) {
      void response.body?.cancel().catch(() => {});
      return report(response.ok ? 'not-html' : 'http-error');
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let source = '';
    for (let part; !(part = await reader.read()).done;) {
      bytes += part.value.byteLength;
      if (bytes > 3 * 1024 * 1024) {
        void reader.cancel().catch(() => {});
        return report('too-large');
      }
      source += decoder.decode(part.value, { stream: true });
    }
    if (globalThis[slot] !== pending) return report('canceled');
    globalThis[slot] = { href, url: target.href, page: new DOMParser().parseFromString(source + decoder.decode(), 'text/html') };
    return report('read');
  } catch {
    return report(abort.signal.aborted ? 'canceled' : timeout.aborted ? 'timeout' : 'unavailable');
  }
}

export function readArticle({ mode, matches, known, href, commentAction, expires, limit = 30, textLimit = 1500 } = {}) {
  if (href && location.href !== href) return { error: 'The page changed. Reopen FlipShorts.' };
  const marker = 'flipshorts-citations';
  const linked = mode === 'linked-comments';
  const slot = Symbol.for('flipshorts.comments-page');
  const fetched = linked ? globalThis[slot] : undefined;
  if (linked) {
    delete globalThis[slot];
    if (!fetched?.page || fetched.href !== href) return { error: 'The linked comments page is no longer available.' };
  }
  const page = linked ? fetched.page : document;
  if (mode === 'clear') {
    CSS.highlights.delete(marker);
    return {};
  }
  const ignore = [
    'nav', 'footer', 'aside', 'form', 'dialog', 'figure', 'template', 'noscript',
    '[role="navigation"]', '[role="dialog"]', '[role="complementary"]', '[role="banner"]',
    '[aria-hidden="true"]', '[hidden]', '[inert]', '[contenteditable]',
    '[id*="cookie" i]', '[class*="cookie-banner" i]', '[class*="consent-banner" i]',
    '[class*="newsletter-signup" i]', '[class*="newsletter-sign-up" i]', '[class*="newsletter-promo" i]',
    '[class*="newsletter-form" i]', '[class*="subscribe-widget" i]', '[class*="subscription-widget" i]',
    '[class*="social-share" i]', '[class*="related-" i]',
    '[class*="recommendation" i]', '[class*="advertisement" i]', '[class*="paywall" i]',
    '[class*="subscriber-only" i]', '[class*="paid-only" i]',
    '[class*="affiliate-disclaimer" i]', '[class*="author-bio" i]', '[class*="comments" i]',
    '#comments', '#responses', '#replies', '[data-comments]', '[data-responses]', '[itemprop~="comment"]',
    '[itemtype$="schema.org/Comment"]', '[itemtype$="schema.org/UserComments"]', '.comment-content', '.comment-body'
  ].join(',');
  const normalize = (text) => text.replace(/\s+/gu, ' ').trim();
  // Strip visible URLs and addresses as well as structural link destinations.
  const clean = (text) => normalize(text).replace(
    /(?:https?:\/\/|www\.)[^\s<>]+|[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.[\p{L}]{2,}/giu,
    '[link omitted]'
  );
  // A parsed page has no layout, so its hidden and restricted sections are recognized from markup alone.
  const unrendered = `template, noscript, .hidden, .sr-only, .visually-hidden, .screen-reader-text, [style*="display:none" i],
    [style*="display: none" i], [style*="visibility:hidden" i], [style*="visibility: hidden" i],
    [class*="paywall" i], [class*="subscriber-only" i], [class*="paid-only" i]`;
  const visible = (el, responseDialog) => !el.closest('[hidden], [inert], [aria-hidden=true], [contenteditable], form') &&
    (!el.closest('dialog, [role="dialog"]') || el.closest('dialog, [role="dialog"]') === responseDialog) &&
    (linked ? !el.closest(unrendered) : hasBox(el));
  // An element with display: contents has no box of its own, but its children can still be visible.
  function hasBox(el) {
    while (el.parentElement && getComputedStyle(el).display === 'contents') el = el.parentElement;
    return el.checkVisibility({ visibilityProperty: true, opacityProperty: true, contentVisibilityAuto: false });
  }
  function highlight(entries) {
    CSS.highlights.delete(marker);
    const ranges = entries.flatMap(({ el, blocks }) => (blocks?.length ? blocks : [el]).map((part) => {
      const range = document.createRange();
      if (part.node) {
        range.setStart(part.node, part.start);
        range.setEnd(part.node, part.end);
      } else range.selectNodeContents(part);
      return range;
    }));
    if (ranges.length) {
      CSS.highlights.set(marker, new Highlight(...ranges));
      entries[0].el.scrollIntoView({ block: 'center', behavior: 'instant' });
    }
    return { highlighted: entries.length };
  }
  if (linked || ['comments', 'highlight-comments', 'expand-comments', 'find-comments'].includes(mode)) {
    const schemaTypes = ['Comment', 'UserComments'];
    const semanticRow = [
      ...schemaTypes.flatMap((type) => [`[itemtype~="https://schema.org/${type}"]`, `[itemtype~="http://schema.org/${type}"]`,
        `[typeof~="schema:${type}"]`, `[typeof~="https://schema.org/${type}"]`, `[typeof~="http://schema.org/${type}"]`]),
      '[itemprop~="comment"][itemscope]',
      ...schemaTypes.map((type) => `[vocab="https://schema.org/"] [typeof~="${type}"], [vocab="https://schema.org/"][typeof~="${type}"], [vocab="http://schema.org/"] [typeof~="${type}"], [vocab="http://schema.org/"][typeof~="${type}"]`)
    ].join(',');
    const namedRegion = '#comments, #responses, #replies, #discussion, #disqus_thread, .comments-area, .comment-list, .wp-block-comments, .wp-block-comment-template, [data-comments], [data-responses]';
    const bodyMarkers = ['[itemprop~="text"]', '[itemprop~="commentText"]', '[property~="schema:text"]', '[property~="schema:commentText"]',
      '[property~="text"]', '[property~="commentText"]', '[property~="https://schema.org/text"]', '[property~="https://schema.org/commentText"]',
      '.comment-content', '.comment-body', '.wp-block-comment-content', '[data-comment-body]', '[data-response-body]'];
    const bodySelector = bodyMarkers.join(',');
    const rowSelector = `${semanticRow}, [data-comment-id], [data-response-id], li[id^="comment-"],
      article[id^="comment-"], li.comment, article.comment, li.response, article.response`;
    const genericRows = 'li, article, [role="listitem"]';
    const nonDiscussion = 'nav, [role="navigation"], [itemprop="articleBody"], [class*="author-bio" i], [class*="related-" i], [class*="recommendation" i], [aria-label*="related " i]';
    const comments = linked ? known.map((entry) => ({ ...entry })) : [];
    const onPage = comments.length;
    const matchedOnPage = new Set();
    const seen = new Set();
    const taken = new Set();
    // Comments found after the limit was reached. Their number is reported, not their text.
    let unread = 0;
    const articlePath = location.pathname.replace(/\/+$/, '');
    function sameSite(value) {
      const base = linked ? fetched.url : location.href;
      if (typeof value !== 'string' || value.length > 2048 || !URL.canParse(value, base)) return null;
      const url = new URL(value, base);
      return url.origin === location.origin && !url.username && !url.password ? url : null;
    }
    const reactionCounter = /^(?:[\d,.]+[kmb]?\s*(?:responses?|comments?|repl(?:y|ies)|likes?|claps?|reactions?|votes?)|(?:responses?|comments?|repl(?:y|ies)|likes?|claps?|reactions?|votes?)\s*[:(]?\s*[\d,.]+[kmb]?\)?|(?:reply|like|clap|share|report|subscribe|follow|comments?|responses?|discussion|replies|load more|read more|show more|see more|view replies|write a response|add a comment|leave a reply)(?:[.!…])?)$/iu;
    function add(el, blocks, raw, { full = raw, clipped = false, cut = false, link } = {}) {
      const whole = clean(raw);
      cut ||= whole.length > textLimit;
      let text = whole.slice(0, textLimit).toWellFormed();
      if (cut) text = text.replace(/\s+\S*$/u, '');
      if (/^\W*edited\W*$/i.test(text)) return false;
      if (!/\p{L}.*\p{L}|[\p{Script=Han}\p{Script=Hangul}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(text) ||
          reactionCounter.test(text) || /^\[link omitted\](?:\s+\[link omitted\])*$/i.test(text) ||
          /^\[?(?:(?:comment|response|reply)\s+)?(?:deleted|removed)(?: by [\w ]{1,30})?\]?\.?$/i.test(text)) return false;
      if (blocks?.some(({ node }) => taken.has(node))) return true;
      const key = full.replace(/\s+/g, '').toLowerCase();
      // Permalinks identify a comment. Otherwise compare all of its text, or the visible part of a collapsed copy.
      // Some sites give every comment by one author the same permalink, so the text has to agree as well.
      const agrees = (other) => key.startsWith(other.key.slice(0, 60)) || other.key.startsWith(key.slice(0, 60));
      const copy = comments.findIndex((other) => link && other.link ? link === other.link && agrees(other)
        : key === other.key || ((clipped || other.clipped) && text === other.text));
      if (copy >= 0) {
        comments[copy].link ??= link;
        if (copy < onPage) matchedOnPage.add(copy);
      } else if (comments.length < limit) comments.push({ el, blocks, raw, text, key, clipped, cut: cut || clipped, link });
      else unread++;
      blocks?.forEach(({ node }) => taken.add(node));
      return true;
    }
    // A long comment may have been shortened before it was cited. Mark only the part that was read.
    function readPart(comment, text) {
      if ((comment.text === text && !comment.cut) || !comment.blocks) return comment;
      let size = Math.floor(text.length / 2);
      while (size < comment.raw.length && !clean(comment.raw.slice(0, size)).startsWith(text)) size++;
      return { ...comment, blocks: comment.blocks.filter(({ at }) => at < size).map((block) => ({ ...block, end: Math.min(block.end, block.start + size - block.at) })) };
    }
    const options = 'button[aria-label="Response options" i]';
    const nonBody = 'aside, blockquote, footer, header, nav, [role="menu"], [role="toolbar"], [class*="author-bio" i], [class*="social-share" i], [class*="comment-meta" i], .comment-author, .comment-metadata, [class*="recommendation" i]';
    const linkSelector = 'a[href*="source=responses"]';
    function responseLink(link, dialog) {
      if (!visible(link, dialog) || !URL.canParse(link.href, location.href)) return false;
      const url = new URL(link.href, location.href);
      return /^https?:$/.test(url.protocol) && /-[a-f\d]{6,}\/?$/i.test(url.pathname) &&
        /^responses(?:-|$)/.test(url.searchParams.get('source') ?? '');
    }
    const structure = { visibleResponsePanels: 0, visibleResponsePermalinks: 0, matchedResponseRows: 0, visibleInlineThreads: 0 };
    const countedLinks = new Set();
    const matchedLinks = new Set();
    const controls = 'button, [role="button"], a, [role="link"]';
    function controlLabel(control, scope) {
      const labelled = control.getAttribute('aria-labelledby')?.split(/\s+/).map((id) => page.getElementById(id))
        .filter((node) => node && scope.contains(node)).map((node) => node.textContent).join(' ');
      return normalize((labelled || control.getAttribute('aria-label') || control.innerText || '').slice(0, 80));
    }
    const proseExcluded = `${nonBody}, a, [role="link"], button, [role="button"], time, [itemprop~="author"], [itemprop~="datePublished"],
      [itemprop~="creator"], [property~="schema:author"], [property~="schema:creator"], [property~="schema:commentTime"],
      form, [contenteditable], [hidden], [inert], [aria-hidden="true"], h1, h2, h3, h4, h5, h6, [role="heading"], svg, script, style, template`;
    // A wrapper can hold the author line as well as the comment's own body. A nested reply repeats its parent's marker.
    const wrapsBody = (body) => [...body.querySelectorAll(bodySelector)].slice(0, 40).some((inner) =>
      inner.closest(rowSelector) === body.closest(rowSelector) && !bodyMarkers.some((name) => body.matches(name) && inner.matches(name)) &&
      !excludedWithin(inner, body) && visible(inner) && normalize(inner.textContent));
    function permalink(body) {
      for (let el = body.parentElement, depth = 0; articlePath && el && depth < 5; depth++, el = el.parentElement) {
        if ([...el.querySelectorAll(bodySelector)].some((other) => !other.contains(body) && !body.contains(other))) return;
        for (const anchor of [...el.querySelectorAll('a[href]')].slice(0, 40)) {
          const url = body.contains(anchor) ? null : sameSite(anchor.getAttribute('href'));
          if (!url) continue;
          if (url.pathname.startsWith(`${articlePath}/`) && /^\/comments?\/[\w-]{1,64}\/?$/.test(url.pathname.slice(articlePath.length))) {
            return url.origin + url.pathname;
          }
          if (url.pathname.replace(/\/+$/, '') === articlePath && /^#(?:comment|response)-[\w-]{1,64}$/.test(url.hash)) {
            return url.origin + url.pathname + url.hash;
          }
        }
      }
    }
    function addProse(body, dialog, startAfter, endBefore, paragraphs, link = permalink(body)) {
      const earlier = (a, b) => a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING;
      const range = document.createRange();
      range.selectNodeContents(body);
      if (startAfter) range.setStartAfter(startAfter);
      if (endBefore) range.setEndBefore(endBefore);
      const more = [...body.querySelectorAll(controls)].slice(0, 100).find((control) =>
        range.intersectsNode(control) && /^(?:(?:read|show|see)\s+)?more$/i.test(controlLabel(control, body)) &&
        visible(control, dialog) && (!startAfter || earlier(startAfter, control)) &&
        (!endBefore || earlier(control, endBefore) && !control.contains(endBefore)));
      if (more) range.setEndBefore(more);
      let inspected = 0;
      const nestedReply = body.matches(bodySelector) ? `, ${bodySelector}` : '';
      const blocks = [];
      const walker = document.createTreeWalker(body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, (node) => {
        if (++inspected > 600 || !range.intersectsNode(node)) return NodeFilter.FILTER_REJECT;
        if (node.nodeType === Node.ELEMENT_NODE) {
          return node.matches(`${proseExcluded}, ${rowSelector}${nestedReply}`) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP;
        }
        const value = normalize(node.data.slice(0, textLimit * 1.5));
        return value && (!paragraphs || paragraphs.includes(node.parentElement.closest('p'))) && !reactionCounter.test(value) &&
          !/^(?:more|author|top reader|[·•…]+|\d+(?:[,.]\d+)*\s*[kmb]?|(?:\d+\s+)?(?:minutes?|hours?|days?|weeks?|months?|years?) ago|today|yesterday)$/i.test(value) &&
          !(blocks.length ? /^(?:expand|show|read|see) (?:the )?(?:full|entire) (?:comment|response|reply)$/i : /^\(?edited\)?$/i).test(value) &&
          visible(node.parentElement, dialog) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      });
      return collect(() => walker.nextNode(), blocks, { clipped: Boolean(more), link });
    }
    function collect(next, blocks, details) {
      const chunks = [];
      let remaining = textLimit;
      let cut = false;
      let full = '';
      for (let node; full.length < 8000 && (node = next());) {
        full += node.data.slice(0, 8000);
        if (blocks.length >= 75 || remaining <= 0) { cut = true; continue; }
        const raw = node.data.slice(0, textLimit * 1.5);
        const start = raw.length - raw.trimStart().length;
        const chunk = raw.trim().slice(0, remaining).toWellFormed();
        cut ||= chunk.length < node.data.trim().length;
        blocks.push({ node, start, end: start + chunk.length });
        const previous = blocks.at(-2)?.node.parentElement;
        const container = node.parentElement;
        const flow = (el) => el?.closest('p, div, li, dd, section, article');
        const prefix = previous && (flow(previous) !== flow(container) || /^\s/.test(raw) || /\s$/.test(blocks.at(-2).node.data)) ? ' ' : '';
        blocks.at(-1).at = chunks.join('').length + prefix.length;
        chunks.push(prefix + chunk);
        remaining -= chunk.length + prefix.length;
      }
      return blocks.length > 0 && add(blocks[0].node.parentElement, blocks, chunks.join(''), { ...details, cut, full });
    }
    const discussionName = /^(?:(?:reader|user|article)\s+)?(?:comments?|responses?|discussion|replies|reactions)(?:\s*\(\s*[\d,]+\s*\)|\s+[\d,]+)?$/i;
    const headings = 'h1, h2, h3, h4, h5, h6, [role="heading"]';
    const regionElements = 'section, aside, [role="region"], [role="feed"], [role="list"], [role="group"], ol, ul, div';
    const inline = new Set();
    // Where the comments are, for leaving them out of the article: rows known by their markup, and threads known by their shape.
    const rows = new Set(), threads = [];
    for (const node of [...page.querySelectorAll(`${namedRegion}, section, aside, [role="region"], [role="feed"], [role="group"], [aria-labelledby], [aria-label]`)].slice(0, 500)) {
      if (node.closest(nonDiscussion) || !visible(node)) continue;
      if (node.matches(namedRegion) || (node.matches(regionElements) && (node.hasAttribute('aria-label') || node.hasAttribute('aria-labelledby')) &&
          discussionName.test(controlLabel(node, page)))) inline.add(node);
    }
    for (const heading of [...page.querySelectorAll(headings)].slice(0, 400)) {
      if (!discussionName.test(normalize(heading.innerText)) || !visible(heading)) continue;
      const root = heading.parentElement.closest(regionElements);
      if (root && !root.closest(nonDiscussion) && !root.querySelector('[itemprop="articleBody"]') &&
          [...root.querySelectorAll('h1')].every((firstLevel) => firstLevel === heading)) inline.add(root);
    }
    structure.visibleInlineThreads = inline.size;
    const inlineScope = (node) => [...inline].find((root) => root.contains(node));
    const excludedWithin = (node, scope) => {
      const excluded = node.closest(proseExcluded);
      return scope.contains(excluded) && (excluded !== scope || !scope.matches('aside'));
    };
    function ownedBody(row, owners) {
      const bodies = [...row.querySelectorAll(bodySelector)].slice(0, 80).filter((body) =>
        body.closest(owners) === row && !excludedWithin(body, row) && visible(body) && !wrapsBody(body));
      return bodies.find((body) => !body.matches('.comment-body')) ?? bodies[0];
    }
    let shape = detectByShape(false);
    for (const row of [...page.querySelectorAll(rowSelector)].slice(0, 250)) {
      // Like and reply buttons often carry the comment's id too.
      if (!visible(row) || row.closest(`${nonDiscussion}, ${controls}`)) continue;
      const typed = row.matches(semanticRow);
      if (!typed && !inlineScope(row)) continue;
      const body = ownedBody(row, rowSelector);
      if (body && !seen.has(body)) {
        seen.add(body);
        if (addProse(body)) rows.add(row);
      } else if (!typed && !body && row.matches('[data-comment-id], [data-response-id]')) {
        if (addProse(row)) rows.add(row);
      }
    }
    for (const body of [...page.querySelectorAll(bodySelector)].slice(0, 250)) {
      const scope = inlineScope(body);
      if (seen.has(body) || !scope || excludedWithin(body, scope) || body.closest(nonDiscussion) || !visible(body) ||
          body.closest(rowSelector) || !body.matches('.comment-content, .comment-body, .wp-block-comment-content, [data-comment-body], [data-response-body]')) continue;
      if (wrapsBody(body)) continue;
      if (addProse(body)) rows.add(body);
    }
    const repliesIn = (root, dialog) => [...root.querySelectorAll(controls)].slice(0, 500).filter((control) =>
      /^(?:reply|reply to (?:this )?(?:comment|response))$/i.test(controlLabel(control, root)) && visible(control, dialog));
    function linkedResponses(panel, dialog) {
      const links = [...panel.querySelectorAll(linkSelector)].slice(0, 120)
        .filter((link) => !link.closest(nonDiscussion) && responseLink(link, dialog));
      const replies = repliesIn(panel, dialog);
      // A row owns both the response date permalink and its subsequent Reply action.
      for (const link of links) {
        if (comments.length >= limit) break;
        if (matchedLinks.has(link)) continue;
        if (!countedLinks.has(link)) {
          countedLinks.add(link);
          structure.visibleResponsePermalinks++;
        }
        let row = link.parentElement;
        for (let depth = 0; row && row !== panel && depth < 14; depth++, row = row.parentElement) {
          if (links.some((other) => other !== link && row.contains(other))) break;
          const reply = replies.find((control) => row.contains(control) &&
            (link.compareDocumentPosition(control) & Node.DOCUMENT_POSITION_FOLLOWING) && !link.contains(control));
          const { origin, pathname } = new URL(link.href, location.href);
          if (!reply || !addProse(row, dialog, link, reply, undefined, origin + pathname)) continue;
          matchedLinks.add(link);
          structure.matchedResponseRows++;
          break;
        }
      }
    }
    for (const root of [...inline].slice(0, 25)) {
      if (comments.length >= limit) break;
      linkedResponses(root);
      for (const reply of repliesIn(root)) {
        if (comments.length >= limit) break;
        const row = reply.closest(genericRows);
        if (!row || row === root || !root.contains(row) || row.closest(nonDiscussion) ||
            row.matches(rowSelector) || row.querySelector(linkSelector) || seen.has(row)) continue;
        const body = ownedBody(row, genericRows) ?? [...row.querySelectorAll('p')].slice(0, 24).find((part) =>
          part.closest(genericRows) === row && !excludedWithin(part, row) && visible(part));
        if (!body || !(body.compareDocumentPosition(reply) & Node.DOCUMENT_POSITION_FOLLOWING) || body.contains(reply)) continue;
        seen.add(row);
        if (!seen.has(body) && addProse(body)) rows.add(row);
        seen.add(body);
      }
    }
    // Comments repeat one shape: who wrote it, when, what they said and what you can do with it. This finds blocks that
    // combine that evidence. Names, headings and schemas only support it, because every site chooses its own.
    function detectByShape(dialogs) {
      const skipped = 'script, style, template, noscript, svg, [role="contentinfo"], iframe, object, video, audio, canvas, select, [hidden], [inert], [aria-hidden="true"]';
      const composerSelector = 'textarea, [contenteditable]:not([contenteditable="false"]), [role="textbox"]';
      const talkWord = /\b(?:comments?|commentary|responses?|repl(?:y|ies)|discussions?|conversations?|community|answers?|reviews?|feedback|reactions|thoughts|contributed notes)\b|kommentare?|antworten|commentaires?|réponses|comentarios?|comentários?|respuestas|commenti|risposte|комментари|ответы|コメント|评论|評論|留言|回答|댓글/iu;
      const entries = [];
      const runs = [];
      (function walk(el, up, quiet) {
        if (entries.length >= 45000 || el.matches(skipped)) return;
        // Dialogs also hold profiles and menus. Read one only if it is labeled as a discussion and not already read above.
        if (el.matches('dialog, [role="dialog"]') && (!dialogs || !talkWord.test(`${controlLabel(el, page)} ${el.querySelector(headings)?.textContent ?? ''}`.slice(0, 160)))) return;
        const composer = el.matches(composerSelector);
        if (!composer && !(linked ? !el.matches(unrendered) : hasBox(el))) return;
        quiet ||= el.matches('nav, [role="navigation"]');
        const entry = { el, up, i: entries.length, first: runs.length, own: '', composer, quiet };
        entries.push(entry);
        if (!composer) for (const node of el.shadowRoot ? [...el.shadowRoot.childNodes, ...el.childNodes] : el.childNodes) {
          if (node.nodeType === Node.ELEMENT_NODE) walk(node, entry, quiet);
          else if (!quiet && node.nodeType === Node.TEXT_NODE && /\S/.test(node.data)) {
            runs.push({ node, at: entry });
            entry.own += ` ${node.data.slice(0, 400)}`;
          }
        }
        entry.own = normalize(entry.own);
        entry.end = entries.length;
        entry.last = runs.length;
      })(page.body ?? page.documentElement, null, false);
      const lengths = [0];
      for (const { node } of runs) lengths.push(lengths.at(-1) + normalize(node.data.slice(0, 5000)).length);
      const size = (entry) => lengths[entry.last] - lengths[entry.first];
      const text = (entry, most = 120) => size(entry) > most ? '' : normalize(runs.slice(entry.first, entry.last).map(({ node }) => node.data).join(' '));
      const readable = [0];
      const holds = (outer, inner) => inner.i >= outer.i && inner.i < outer.end;
      const within = (list, entry) => list.filter((item) => holds(entry, item));
      const name = ({ el }) => `${el.localName}.${[...el.classList].filter((token) => !/\d{3}/.test(token)).sort().join('.')}`;
      const identity = ({ el }) => `${el.id} ${el.getAttribute('class') ?? ''}`;

      const month = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
      const dated = new RegExp([`\\b(?:${month})\\.?\\s+\\d{1,2}(?:st|nd|rd|th)?\\b`, `\\b\\d{1,2}(?:st|nd|rd|th)?\\s+(?:${month})\\b`,
        '\\b\\d{1,4}[./-]\\d{1,2}[./-]\\d{1,4}\\b', '\\b\\d{1,2}\\.?\\s+(?:de\\s+)?\\p{L}{3,12}\\.?\\s+(?:de\\s+)?(?:19|20)\\d\\d\\b', '(?:19|20)\\d\\d\\s*[年년]',
        '\\b(?:\\d+|an?|a few)\\+?\\s*(?:s|m|h|d|w|mo|y|secs?|seconds?|mins?|minutes?|hours?|hrs?|days?|weeks?|wks?|months?|years?|yrs?)\\b[^.!?]{0,20}\\bago\\b',
        '\\b(?:vor|il y a|hace|há)\\s+\\d+\\s+\\p{L}+', '\\d+\\s*\\p{L}+\\s+(?:назад|temu|geleden|sedan|fa)(?!\\p{L})', '\\d+\\s*(?:分|分钟|時間|小时|小時|天|日|个月|年)前',
        '^(?:just now|today|yesterday)\\b'].join('|'), 'iu');
      const briefAge = /^\d{1,3}\s?(?:s|m|h|d|w|mo|y|min|hr|yr)\.?$/i;
      const bylineWord = /\b(?:posted|published|submitted|written|commented|replied|answered|asked|edited|updated|said|wrote|says|on|at|by|in|am|pm|utc|gmt|[ecmp][sd]t|mon|tue|wed|thu|fri|sat|sun)(?:day|sday|nesday|rsday|urday)?\b/giu;
      const longBlock = (entry) => {
        for (let at = entry, depth = 0; at && depth < 4; at = at.up, depth++) if (at.el.matches('p, li, blockquote, pre, dd')) return size(at) > 160;
        return false;
      };
      const inNote = new Uint8Array(entries.length);
      for (const entry of entries) {
        if (size(entry) && size(entry) < 140 && /^\W*(?:(?:last|post|comment) )?(?:edited|modified|updated)\b/i.test(text(entry, 140)) && dated.test(text(entry, 140))) inNote.fill(1, entry.i, entry.end);
      }
      let stamps = entries.filter((entry) => {
        const { el, own } = entry;
        if (size(entry) > 120 || inNote[entry.i] || el.closest('blockquote')) return false;
        if (el.localName === 'time' || el.hasAttribute('datetime') || (el.localName.includes('-') && /time|date|ago/.test(el.localName))) return !longBlock(entry);
        if (!own || own.length > 90) return el.shadowRoot === null && !own && dated.test(el.getAttribute('title') ?? '') && size(entry) > 0 && size(entry) < 30;
        if (/https?:|www\.|\w\.\w+\//i.test(own)) return false;
        if (own.replace(dated, ' ').replace(bylineWord, ' ').match(/\p{L}[\p{L}\p{M}'’-]*/gu)?.length > 5) return false;
        return (dated.test(own) || briefAge.test(own) || (own.length < 30 && dated.test(el.getAttribute('title') ?? ''))) && !longBlock(entry);
      });
      stamps = stamps.filter((entry, i) => !stamps[i + 1] || !holds(entry, stamps[i + 1]));
      const inStamp = new Uint8Array(entries.length);
      for (const { i, end } of stamps) inStamp.fill(1, i, end);
      for (const { node, at } of runs) readable.push(readable.at(-1) + (inStamp[at.i] || inNote[at.i] || at.el.closest('button') ? 0 : normalize(node.data.slice(0, 5000)).length));
      const words = (entry) => readable[entry.last] - readable[entry.first];
      // "Quote" on its own is a control. Inside a longer label, such as shlex.quote(), it is a subject.
      const replyWord = /^(?:[^\s()]+\s+){0,4}reply\b(?!\w*\()|^respond\b|^(?:multi-?)?quote$|\bwith quote$|antworten|répondre|responder|rispondi|beantwoorden|odpowiedz|ответить|返信|回复|回覆|답글/iu;
      const actionWord = /\b(?:like|upvote|downvote|unvote|vote|recommend|report|flag|share|permalink|copy link|react|reaction|award|helpful|useful|parent|actions?|more options)\b|[▲▼👍❤]/iu;
      const controlsHere = entries.filter(({ el }) => el.matches('a, button, summary, [role="button"], [role="link"], [role="menuitem"], input[type="submit"], input[type="button"]'));
      const label = (entry) => normalize(entry.el.getAttribute('aria-label') || text(entry, 48) || (entry.quiet ? entry.el.textContent : '') || entry.el.getAttribute('title') || entry.el.value?.toString() || '').slice(0, 60);
      const replies = [...controlsHere.filter((entry) => replyWord.test(label(entry))), ...entries.filter((entry) => /^(?:reply|respond)$/i.test(entry.own) && !entry.el.closest('a, button, summary, [role="button"], [role="link"]'))]
        .sort((a, b) => a.i - b.i);
      const actions = controlsHere.filter((entry) => actionWord.test(label(entry)) || (size(entry) < 12 && actionWord.test(entry.el.getAttribute('title') ?? '')));
      const links = controlsHere.filter(({ el, quiet }) => !quiet && el.localName === 'a' && el.hasAttribute('href'));
      const profile = ({ el }) => /(?:^|\/)(?:u|user|users|member|members|memberlist|profile|profiles|people|author|authors|commenter)(?:[/?.:]|$)|\/[@~][\w-]|\buser_?profile\b|[?&](?:user|author|uid)(?:name|_?id)?=/i.test(el.getAttribute('href') ?? '');
      const topicPath = articlePath.replace(/(\/\d+)\/\d+$/, '$1');
      const ownIds = (entry) => {
        const href = entry.el.getAttribute('href');
        const hash = /#([\w:.-]+)$/.exec(href)?.[1];
        const digits = href.match(/\d{5,}/g) ?? [];
        for (let at = entry, depth = 0; at && depth < 9 && (hash || digits.length); at = at.up, depth++) {
          const { id } = at.el;
          if (id && (id === hash || digits.some((number) => id.includes(number)))) return true;
        }
        return false;
      };
      const permalinks = links.filter(ownIds);
      const permanent = new Set(permalinks);
      const pictures = entries.filter(({ el }) => el.localName === 'img' && (linked || el.getBoundingClientRect().width <= 120));
      const composers = entries.filter(({ composer }) => composer);
      const talkVerb = /\b(?:commented|replied|responded|answered)\b|^(?:\W*(?:wrote|writes|said|says))\s*:?$/i;
      const invites = /\b(?:(?:log|sign) in to (?:comment|reply|post|join)|join the (?:conversation|discussion)|(?:leave|add|write|post) an? (?:comment|reply|response))\b/i;
      const talkName = /comment|repl(?:y|ies)|respons|discuss|thread|conversation|answer|talkback|feedback/i;
      // Stricter than talkName and talkWord: live commentary, a responsive layout, answers or reviews can be the article itself.
      const commentName = /comment(?!ary|ator|isfree|s?[-_]?(?:open|closed|count|link|off))|repl(?:y|ies)|respons(?:es?(?![a-z])|e-)|discuss/i;
      const commentWord = /\b(?:comments?|repl(?:y|ies)|responses?|contributed notes)\b|kommentare?|antworten|commentaires?|réponses|comentarios?|comentários?|respuestas|commenti|risposte|комментари|ответы|コメント|评论|評論|留言|댓글/iu;
      const listing = /related|recommend|recent|popular|trending|latest|more-?(?:posts|stories|from)|sidebar|teaser|newsletter|promo/i;
      const labels = entries.filter((entry) => entry.own.length > 0 && entry.own.length <= 70 && talkWord.test(entry.own));
      const articleBodies = entries.filter(({ el }) => el.matches('[itemprop="articleBody"], .article-content, .entry-content, .post-content, .wp-block-post-content'));
      const title = entries.find((entry) => entry.el.localName === 'h1' && size(entry)) ?? entries.find((entry) => {
        const own = /^(?:h2|h3|a)$/.test(entry.el.localName) ? text(entry, 300) : '';
        return own.length >= 10 && page.title.includes(own);
      });

      function clusters(seeds) {
        const groups = new Map();
        for (const seed of seeds) {
          const key = `${name(seed)}<${seed.up?.el.localName}<${seed.up?.up?.el.localName}`;
          groups.set(key, [...(groups.get(key) ?? []), seed]);
        }
        // Replies can sit one tag away from top-level comments, so also try each kind of seed regardless of what surrounds it.
        const kinds = new Map();
        for (const [key, group] of groups) kinds.set(key.slice(0, key.lastIndexOf('<')), [...(kinds.get(key.slice(0, key.lastIndexOf('<'))) ?? []), group]);
        const merged = [...kinds.values()].filter((list) => list.length > 1 && list.length <= 4).map((list) => list.flat().sort((a, b) => a.i - b.i));
        return [...groups.values(), ...merged].filter((group) => group.length <= 3000).map((group) => group.filter((seed, i) => {
          // A created and an edited time can share a header. Keep the first.
          const before = group[i - 1];
          if (!before || lengths[seed.first] - lengths[before.last] > 25) return true;
          const between = runs.slice(before.last, seed.first).map(({ node }) => node.data).join(' ');
          return !/^(?:\W|edited|updated|modified|last|on|at)*$/i.test(between);
        }));
      }
      const ancestor = (entry, depth) => { while (depth-- && entry) entry = entry.up; return entry; };
      const limitOf = title ? (entry) => holds(entry, title) : () => false;
      const outer = (entry) => !entry?.up || entry.el.matches('main, [role="main"]') || limitOf(entry) || articleBodies.some((body) => body !== entry && holds(entry, body));

      function blockLevel(seeds, share) {
        // The comment block is the highest level at which every seed still has its own, similar ancestor.
        let depth = -1;
        for (let level = 0; level < 16; level++) {
          const parents = seeds.map((seed) => ancestor(seed, level));
          const valid = parents.filter((entry) => entry && !outer(entry));
          if (valid.length < seeds.length * .9) break;
          if (new Set(valid).size < valid.length * share) break;
          // A block belongs to the first seed inside it. If an earlier seed is in there too, this is a parent comment's block.
          if (seeds.filter((seed, i) => i && parents[i] && holds(parents[i], seeds[i - 1])).length > seeds.length * (1 - share)) break;
          const tally = new Map();
          for (const entry of valid) tally.set(name(entry), (tally.get(name(entry)) ?? 0) + 1);
          const tags = new Map();
          for (const entry of valid) tags.set(entry.el.localName, (tags.get(entry.el.localName) ?? 0) + 1);
          if (Math.max(...tally.values()) >= valid.length * .6 || Math.max(...tags.values()) >= valid.length * .95) {
            if (seeds.length > 1 || depth < 0 || size(ancestor(seeds[0], depth)) < size(seeds[0]) + 60) depth = level;
          }
        }
        return depth;
      }
      function readCluster(seeds, depth) {
        const units = [];
        for (const seed of seeds) {
          const root = ancestor(seed, depth);
          if (root && !outer(root) && units.at(-1)?.root !== root) units.push({ root, seed });
        }
        const owner = new Int32Array(entries.length).fill(-1);
        for (const [i, unit] of units.entries()) {
          Object.assign(unit, { i, isReply: owner[unit.root.i] >= 0, entries: [], runs: [], dates: [], replies: [], actions: [], links: [], pictures: [] });
          owner.fill(i, unit.root.i, unit.root.end);
        }
        const share = () => {
          for (const unit of units) unit.runs = [];
          for (const run of runs) if (owner[run.at.i] >= 0) units[owner[run.at.i]].runs.push(run);
        };
        share();
        // Some layouts put the header and its text in neighboring elements rather than in one block.
        const prose = ({ runs: own }) => own.reduce((total, { node, at }) => total + (inStamp[at.i] || at.el.closest('a, button') ? 0 : normalize(node.data).length), 0);
        if (units.length > 1 && units.filter((unit) => prose(unit) >= 25).length < units.length * .4) {
          for (const { root, i } of units) {
            const next = units[i + 1]?.root.i ?? Infinity;
            let at = root.end;
            for (let taken = 0; taken < 4 && at < next && entries[at]?.up === root.up && entries[at].end <= next; taken++) {
              owner.fill(i, at, entries[at].end);
              at = entries[at].end;
            }
          }
          share();
        }
        for (const entry of entries) if (owner[entry.i] >= 0) units[owner[entry.i]].entries.push(entry);
        for (const [list, field] of [[stamps, 'dates'], [replies, 'replies'], [actions, 'actions'], [links, 'links'], [pictures, 'pictures']]) {
          for (const entry of list) if (owner[entry.i] >= 0) units[owner[entry.i]][field].push(entry);
        }
        // Dates, reply controls, composers and other comments mark where a comment's text must end.
        const marks = new Uint32Array(entries.length + 1);
        const seedNames = new Set(seeds.map(name));
        const dates = stamps.filter((entry) => seedNames.has(name(entry)) || entry.el.matches('time, [datetime]') ||
          /^\W*(?:joined|join date|registered|member since|reg\b)/i.test(entry.own) || !entry.el.closest('table table, ul, ol, pre, code, p'));
        for (const list of [seeds, dates, replies, composers, units.map(({ root }) => root)]) for (const { i } of list) marks[i + 1] = 1;
        for (let i = 0; i < entries.length; i++) marks[i + 1] += marks[i];
        const marked = (entry) => marks[entry.end] > marks[entry.i];
        const mine = (unit, entry) => owner[entry.i] === unit.i;
        for (const unit of units) {
          // The text is the largest part of the block that holds no date, reply control or other comment.
          let largest;
          for (const entry of unit.entries) {
            if (entry === unit.root || marked(entry) || (entry.up !== unit.root && mine(unit, entry.up) && !marked(entry.up))) continue;
            if (words(entry) > (largest ? words(largest) : 1)) largest = entry;
          }
          const beside = new Map();
          for (const { node, at } of unit.runs) {
            if (!inStamp[at.i] && !inNote[at.i] && (at === unit.root || marked(at)) && !at.el.closest('a, button')) {
              beside.set(at, (beside.get(at) ?? 0) + (node.data.match(/\p{L}/gu)?.length ?? 0));
            }
          }
          for (let at = unit.seed.up; at && mine(unit, at) && !(beside.get(unit.loose) > 1); at = at.up) {
            if (beside.get(at) > 1 || (!unit.loose && at.el.matches('p, li, dd, td, div'))) unit.loose = at;
            if (at === unit.root) break;
          }
          unit.beside = beside.get(unit.loose) >= 20 && beside.get(unit.loose) > (largest ? words(largest) : 0);
          const { root, seed, links: ownLinks } = unit;
          const hasDate = (entry) => unit.dates.some((stamp) => holds(entry, stamp));
          const candidates = ownLinks.filter((entry) => size(entry) > 0 && size(entry) <= 45 && !(largest && holds(largest, entry)) &&
            !hasDate(entry) && !unit.actions.includes(entry) && !unit.replies.includes(entry) && /\p{L}/u.test(text(entry)) && !dated.test(text(entry)));
          unit.author = candidates.find(profile) ?? candidates[0] ?? unit.entries.find((entry) => entry.own.length > 1 && entry.own.length <= 45 &&
            Math.abs(entry.i - seed.i) < 25 && !(largest && holds(largest, entry) && (!/^(?:b|strong|cite|h[2-6])$/.test(entry.el.localName) || lengths[entry.first] > lengths[largest.first])) && /^(?:b|strong|cite|span|h[2-6]|div|em|i|p)$/.test(entry.el.localName) &&
            /\p{L}{2}/u.test(entry.own) && !unit.dates.includes(entry) && !dated.test(entry.own) && !actionWord.test(entry.own) && !replyWord.test(entry.own)) ??
            ownLinks.find((entry) => !size(entry) && unit.pictures.some((picture) => holds(entry, picture)));
          // A post can also link to this page plus its position, such as /topic/123/14.
          const position = ownLinks.map((entry) => sameSite(entry.el.getAttribute('href'))?.pathname ?? '').filter((path) => topicPath && path.startsWith(`${topicPath}/`))
            .map((path) => /^\/(\d{1,6})\/?$/.exec(path.slice(topicPath.length))?.[1]).find(Boolean);
          unit.permalink = Boolean(position) || ownLinks.some((entry) => permanent.has(entry) || (/\d{3}|#/.test(entry.el.getAttribute('href')) &&
            unit.dates.some((stamp) => holds(entry, stamp) || holds(stamp, entry))));
          const elsewhere = (entry) => {
            const url = sameSite(entry.el.getAttribute('href'));
            return !url || url.pathname !== location.pathname || Boolean(url.search && url.search !== location.search);
          };
          const heading = unit.entries.find((entry) => entry.el.matches('h1, h2, h3, h4, h5, h6, [role="heading"]') && size(entry) >= 12 &&
            !hasDate(entry) && !(unit.author && holds(entry, unit.author)));
          unit.card = Boolean(heading && ownLinks.some((entry) => (holds(heading, entry) || holds(entry, heading)) && elsewhere(entry) && !permanent.has(entry) && !unit.titled)) ||
            unit.runs.some(({ at }) => /^(?:read|continue|view|learn)\s+(?:more|reading|(?:the\s+)?(?:post|article|story))|\bmin(?:ute)? read\b/i.test(at.own));
          unit.number = unit.entries.map(({ own }) => own.length < 16 && /^(?:#|no\.?|comment|post|reply)\s*#?\s*(\d{1,6})$/i.exec(own)?.[1]).find(Boolean) ?? position;
          unit.titled = Boolean(heading && /^re:/i.test(text(heading, 300)));
          unit.counter = unit.runs.some(({ at }) => at.own.length < 24 && /^\W*\d+\s+comments?$/i.test(at.own));
          if (!largest) continue;
          let body = largest;
          if (unit.author && holds(body, unit.author)) {
            // The name leads the text inside one element. Read what follows it.
            const after = unit.entries.filter((entry) => entry.up === body && entry.i > unit.author.i && words(entry) > 1);
            if (after.length) body = after.sort((a, b) => words(b) - words(a))[0];
          }
          // A long link outside the text is a headline leading somewhere else, as on a story card.
          unit.card ||= ownLinks.some((entry) => entry !== unit.author && !profile(entry) && size(entry) >= 24 && text(entry, 220).split(' ').length >= 4 &&
            elsewhere(entry) && !hasDate(entry) && !holds(body, entry) && !permanent.has(entry) && !unit.titled);
          unit.body = body;
          unit.weight = Math.min(size(body), 800);
        }
        // On wikis and older pages a comment has no element of its own: its text sits beside its signature and controls.
        if (units.filter(({ beside }) => beside).length >= units.length * .4) {
          for (const unit of units) {
            unit.body = null;
            if (!unit.loose) continue;
            // The text can mention other people, so the signature is the name closest to the date or controls.
            const near = (a, b) => Math.abs(a.i - unit.seed.i) - Math.abs(b.i - unit.seed.i);
            const date = [...unit.dates].sort(near)[0];
            const sign = date ?? unit.seed;
            const names = unit.links.filter((entry) => profile(entry) && size(entry) && !unit.dates.some((stamp) => holds(entry, stamp)));
            if (names.length) unit.author = names.sort((a, b) => Math.abs(a.i - sign.i) - Math.abs(b.i - sign.i))[0];
            const adjoins = unit.author && Math.min(Math.abs(lengths[sign.first] - lengths[unit.author.last]), Math.abs(lengths[unit.author.first] - lengths[sign.last])) < 40;
            const ends = [adjoins && unit.author, ...unit.dates, ...unit.replies, ...unit.actions.filter((entry) => label(entry).split(' ').length < 3)].filter(Boolean);
            const pieces = [[]];
            for (const run of unit.runs) {
              if (!holds(unit.loose, run.at)) continue;
              if (ends.some((entry) => holds(entry, run.at))) pieces.push([]);
              else pieces.at(-1).push(run);
            }
            const length = (piece) => piece.reduce((n, { node }) => n + normalize(node.data).length, 0);
            const text = pieces.sort((a, b) => length(b) - length(a))[0];
            // A signature closes the last paragraph, so the ones before it belong to the same comment.
            const parts = [unit.loose];
            const signed = date && unit.loose.el.matches('p, dd') && holds(unit.loose, date) && !(text[0]?.at.i > date.i);
            for (let at = signed ? unit.loose.i - 1 : -1; at > 0 && parts.length < 12;) {
              let before = entries[at];
              while (before && before.up !== unit.loose.up && before.i > unit.loose.up.i) before = before.up;
              if (!before || before.up !== unit.loose.up || !before.el.matches('p, ul, ol, pre, dd') || (owner[before.i] >= 0 && owner[before.i] !== unit.i) || marked(before)) break;
              parts.unshift(before);
              at = before.i - 1;
            }
            if (parts.length < 2 && !length(text)) continue;
            unit.parts = parts;
            unit.text = [...parts.slice(0, -1).flatMap((part) => runs.slice(part.first, part.last)), ...text];
            for (const part of parts.slice(0, -1)) owner.fill(unit.i, part.i, part.end);
          }
          return { units, owner, beside: true };
        }
        // Agree on where the text sits from all blocks, so a one-word comment is read from the same place as a long one.
        const route = (unit, body) => {
          const path = [body.i > unit.seed.i ? 'after' : 'before'];
          for (let at = body; at && at !== unit.root && path.length < 14; at = at.up) path.push(at.el.localName);
          return path.join('<');
        };
        const votes = new Map();
        for (const unit of units) if (unit.body) {
          const key = route(unit, unit.body);
          const vote = votes.get(key) ?? { weight: 0, count: 0, sample: unit.body, key };
          vote.weight += unit.weight;
          vote.count++;
          votes.set(key, vote);
        }
        const winner = [...votes.values()].sort((a, b) => b.weight - a.weight)[0];
        if (!winner) return null;
        const tokens = new Set(winner.sample.el.classList);
        const overlap = (entry) => [...entry.el.classList].filter((token) => tokens.has(token)).length;
        // When most texts share a class, a different element in the same place is something else, such as a status change.
        const classed = tokens.size > 0 && units.filter(({ body }) => body && overlap(body)).length >= units.filter(({ body }) => body).length * .5;
        for (const unit of units) {
          if (!unit.body || route(unit, unit.body) !== winner.key || (classed && !overlap(unit.body))) {
            const same = [];
            for (const entry of unit.entries) {
              if (entry.el.localName === winner.sample.el.localName && size(entry) && !marked(entry) && !(unit.author && holds(entry, unit.author)) &&
                  (route(unit, entry) === winner.key || (tokens.size && overlap(entry) >= tokens.size * .75))) same.push(entry);
            }
            const match = same.sort((a, b) => overlap(b) - overlap(a))[0];
            const alike = match && (!tokens.size || overlap(match) >= tokens.size / 2);
            if (alike) unit.body = match;
            else if (unit.body && (size(unit.body) < 60 || classed || winner.count > units.length * .5)) unit.body = null;
          }
          if (!unit.body) continue;
          // Paragraphs can sit directly in the block, beside its header and controls.
          const parts = [unit.body];
          if (unit.body.el.matches('p, ul, ol, pre, blockquote, h2, h3, h4, h5, h6')) {
            const siblings = unit.entries.filter((entry) => entry.up === unit.body.up && entry.el.matches('p, ul, ol, pre, blockquote, h2, h3, h4, h5, h6') &&
              !marked(entry) && !(unit.author && holds(entry, unit.author)));
            parts.splice(0, 1, ...siblings.length ? siblings : [unit.body]);
          }
          unit.parts = parts;
        }
        return { units, owner };
      }

      function inReplyForm({ root }, { el }) {
        const form = el.closest('form');
        return Boolean(form) && form !== root.el && root.el.contains(form);
      }
      function judge({ units, owner, beside }) {
        const total = units.length;
        const rate = (test) => units.filter(test).length / total;
        let region = units[0].root.up ?? units[0].root;
        const last = units.reduce((end, { root }) => Math.max(end, root.end), 0);
        while (region.up && !(region.i <= units[0].root.i && region.end >= last)) region = region.up;
        let label = 0, named = units.some(({ root }) => talkName.test(identity(root))), composer = false, promoted = false, headed = false;
        for (let at = region, depth = 0; at && depth < 5 && !(depth && limitOf(at) && depth > 2); at = at.up, depth++) {
          const before = labels.filter((entry) => holds(at, entry) && owner[entry.i] < 0);
          for (const entry of before) {
            const gap = entry.i < units[0].root.i ? lengths[units[0].root.first] - lengths[entry.last] : Infinity;
            const titled = entry.el.closest('h1, h2, h3, h4, h5, h6, [role="heading"]') || /^\W*\d[\d,]*\s+\S+$/.test(entry.own);
            label = Math.max(label, gap < 150 && titled ? 2.5 : gap < 400 ? 1.5 : 0);
            headed ||= gap < 150 && Boolean(entry.el.closest(headings)) && commentWord.test(entry.own);
          }
          composer ||= within(composers, at).length > 0 || before.some((entry) => invites.test(entry.own));
          if (depth < 4) named ||= talkName.test(identity(at));
          if (depth < 3) promoted ||= listing.test(identity(at)) && !talkName.test(identity(at));
        }
        const inArticle = articleBodies.some((body) => units.every(({ root }) => holds(body, root)));
        const linkedText = rate(({ parts, links: own }) => parts?.some(({ el }) => el.closest('a')) || (parts && parts.reduce((n, part) => n + within(own, part).reduce((m, entry) => m + size(entry), 0), 0) > parts.reduce((n, part) => n + size(part), 0) * .7));
        const evidence = { body: rate(({ parts }) => parts), author: rate(({ author }) => author), date: rate(({ dates }) => dates.length), reply: rate(({ replies: own }) => own.length),
          action: rate(({ actions: own }) => own.length), permalink: rate(({ permalink }) => permalink), picture: rate(({ pictures: own }) => own.length), nested: rate(({ isReply }) => isReply),
          card: rate(({ card }) => card), counter: rate(({ counter }) => counter) };
        const spoken = rate(({ runs: own, parts }) => own.some(({ at }) => at.own.length <= 60 && talkVerb.test(at.own) && !parts?.some((part) => holds(part, at))));
        const numbers = units.map(({ number }) => Number(number)).filter(Boolean);
        const numbered = total > 1 && numbers.length >= total * .6 && numbers.filter((value, i) => i && value > numbers[i - 1]).length >= (numbers.length - 1) * .8;
        const talk = (numbered ? 2 : 0) + (rate(({ titled }) => titled) >= .3 ? 1 : 0) + (evidence.reply >= .3 ? 2 : 0) + (spoken >= .3 ? 2 : 0) + label + (named ? 1 : 0) + (composer ? 1 : 0) + (evidence.nested > 0 ? 1.5 : 0);
        const score = talk + (evidence.action >= .5 ? 1 : 0) + (evidence.permalink >= .5 && evidence.author >= .5 ? 1 : 0) + (evidence.picture >= .5 ? .5 : 0) -
          (evidence.card >= .5 ? 4 : evidence.card >= .3 ? 2 : 0) - (linkedText >= .5 ? 4 : 0) - (evidence.counter >= .5 ? 3 : 0) - (promoted ? 3 : 0) - (inArticle ? 2 : 0);
        const base = evidence.author + evidence.date + evidence.body + evidence.permalink * .75 + (evidence.reply >= .5 ? .5 : 0);
        // Activity logs also put text beside a date, and one block alone repeats nothing, so both need clearer signs of talk.
        const direct = evidence.reply >= .3 || spoken >= .3;
        return { region, evidence, score, talk, direct, signs: { label, composer, inArticle, headed,
          called: commentName.test(identity(region)) || rate(({ root }) => commentName.test(identity(root))) >= .5 }, accepted: talk > 0 && evidence.body >= .4 && base >= 1.75 && score >= (total > 2 ? 2.5 : 4) &&
          (!beside || direct || numbered || label >= 1.5) && (total > 1 || direct || (label > 0 && evidence.date > 0)) };
      }

      const found = [];
      for (const [kind, seeds] of [['date', stamps], ['reply', replies], ['author', links.filter(profile)], ['permalink', permalinks]]) {
        for (const group of clusters(seeds)) {
          // A strict level suits deep threads; a tolerant one suits comments that mention other dates.
          const levels = new Set([.96, .8].map((share) => blockLevel(group, share)).filter((depth) => depth >= 0));
          // Issue trackers mix comments with status changes. Rows of one kind are also judged on their own.
          const kinds = [...levels].flatMap((depth) => {
            const rows = new Map();
            for (const seed of group) {
              const root = ancestor(seed, depth);
              if (root) rows.set(name(root), [...(rows.get(name(root)) ?? []), seed]);
            }
            return [[group, depth], ...(rows.size > 1 && rows.size <= 12 ? [...rows.values()].filter((row) => row.length > 1)
              .flatMap((row) => [...new Set([.96, .8].map((share) => blockLevel(row, share)))].map((level) => [row, level])) : [])];
          });
          const readings = kinds.filter(([, depth]) => depth >= 0).map(([seedsOfKind, depth]) => readCluster(seedsOfKind, depth)).filter((cluster) => cluster?.units.length)
            .map((cluster) => ({ kind, ...cluster, ...judge(cluster) }));
          const amount = ({ accepted, evidence, units }) => (accepted ? 1e6 : 0) + evidence.body * units.length;
          readings.sort((a, b) => amount(b) - amount(a));
          const rows = readings.filter((reading) => reading.accepted && reading.evidence.body >= .85 && reading.units.length < readings[0].units.length);
          const best = readings[0]?.evidence.body < .7 && rows.sort((a, b) => b.units.length - a.units.length)[0];
          if (readings.length) found.push(best || readings[0]);
        }
      }
      const reach = ({ score, units }) => score * Math.log2(1 + units.length);
      found.sort((a, b) => reach(b) - reach(a));
      const accepted = [];
      const judged = new Set();
      for (const cluster of found) {
        if (!cluster.accepted) continue;
        const { units, region, owner } = cluster;
        // Once a discussion is found, other lists on the page need clearer evidence. They are often previews of other topics.
        if (accepted.some(({ read }) => read > 2) && !cluster.direct && cluster.score < 4) continue;
        // A table or list inside one comment is part of that comment.
        if (accepted.some((other) => other.units.some(({ parts }) => parts?.some((part) => holds(part, region))))) continue;
        // Rows between accepted comments that were not themselves recognized as comments are status changes.
        if (!cluster.direct && accepted.some((other) => holds(other.region, region) && units.every(({ root }) => !other.units.some((unit) => holds(unit.root, root) || holds(root, unit.root))) &&
            units.some(({ root }) => root.i > other.units[0].root.i))) continue;
        const titles = units.filter(({ parts }) => parts?.some(({ el }) => el.querySelector('h1, h2, h3, h4, h5, h6'))).length > units.length * .6;
        // With no separate article, the first block under the title is the topic itself, not a reply to it.
        const first = units[0];
        // Blocks numbered from above 1 continue a topic. A "last reply" link in the topic itself also holds a high number.
        const continues = Number(first.number) > 1 && !(Number(units[1]?.number) < Number(first.number));
        if (title && title.i < first.root.i && !continues) {
          const between = runs.slice(title.last, first.root.first);
          const prose = between.reduce((n, { node, at }) => n + (at.own.length >= 60 && !at.el.closest('a, button') ? normalize(node.data).length : 0), 0);
          // A Reply button, a forum's name or a count of replies says nothing about where the topic ends.
          const separated = between.some(({ at }) => at.own.length <= 70 && talkWord.test(at.own) &&
            (/^\W*\d[\d,]*\s+(?!repl)\S+$/i.test(at.own) || !(/^\W*\d/.test(at.own) || at.el.closest('a, button, summary, [role="button"], nav')))) || composers.some((entry) => entry.i > title.i && entry.i < first.root.i) ||
            // On a wiki discussion page every signed paragraph under a topic heading is a comment.
            (cluster.beside && between.some(({ at }) => at.el.closest('h2, h3')));
          const writer = first.author && text(first.author);
          if (prose < 200 && (!separated || (writer && between.some(({ at }) => at.own === writer)))) first.topic = true;
        }
        let kept = 0;
        const blocks = [];
        const unreadBefore = unread;
        const usual = cluster.evidence.date >= .7;
        for (const unit of units) {
          // An author profile can share the comments' design, but it has no date, link or reply control of its own.
          if (usual && units.length > 2 && !unit.dates.length && !unit.replies.length && !unit.permalink) continue;
          if (unit.topic) runs.slice(unit.root.first, unit.root.last).forEach(({ node, at }) => { if (owner[at.i] === unit.i) taken.add(node); });
          // A block that wraps marked-up comments is their container, not a comment.
          if (!unit.parts || unit.topic ||
              judged.has(unit.root) || unit.parts.some(({ el }) => el.querySelector(rowSelector))) continue;
          const own = (unit.text ?? unit.parts.flatMap((part) => runs.slice(part.first, part.last))).filter(({ at }) => owner[at.i] === unit.i && !inNote[at.i] &&
            !at.el.closest(`button, [role="button"], aside, blockquote, time, [class*="signature" i]${titles ? ', h1, h2, h3, h4, h5, h6' : ''}`) && !inReplyForm(unit, at) && !reactionCounter.test(at.own));
          if (!own.length || own.some(({ node }) => taken.has(node))) continue;
          let at = 0;
          const permalinkOf = unit.links.find((entry) => unit.dates.some((stamp) => holds(entry, stamp) || holds(stamp, entry)));
          const url = permalinkOf && sameSite(permalinkOf.el.getAttribute('href'));
          for (const param of [...url?.searchParams.keys() ?? []]) if (/^(?:source|ref|utm_.+)$/i.test(param)) url.searchParams.delete(param);
          if (collect(() => own[at++]?.node, [], { link: url && /\d{3}|#/.test(url.href) ? url.href : undefined })) {
            kept++;
            blocks.push(unit.root.el, ...unit.parts.map(({ el }) => el));
          }
          own.forEach(({ node }) => taken.add(node));
        }
        if (kept) for (const { root } of units) judged.add(root);
        if (kept) threads.push({ region: region.el, blocks, ...cluster.evidence, ...cluster.signs });
        if (kept) accepted.push({ kind: cluster.kind, blocks: units.length, read: kept - (unread - unreadBefore), score: Math.round(cluster.score * 10) / 10, region, units });
      }
      for (const { region } of accepted) if (region.up) inline.add(region.el);
      return { accepted: accepted.map(({ kind, blocks, read, score }) => ({ kind, blocks, read, score })), candidates: found.length,
        rejected: found.filter((cluster) => !cluster.accepted && cluster.units.length > 1).slice(0, 6).map(({ kind, units, score, talk, evidence }) => ({ kind, blocks: units.length, score, talk, evidence })) };
    }

    if (mode === 'find-comments') return { rows, threads };
    const panels = new Set();
    let signIn = false;
    for (const dialog of [...page.querySelectorAll('[role="dialog"][aria-modal="true"], dialog[aria-modal="true"]')].slice(0, 8)) {
      if (!visible(dialog, dialog)) continue;
      const accessHeading = [...dialog.querySelectorAll(headings)].slice(0, 12).find((heading) => visible(heading, dialog));
      const accessLabel = dialog.hasAttribute('aria-label') || dialog.hasAttribute('aria-labelledby')
        ? controlLabel(dialog, dialog) : normalize(accessHeading?.innerText ?? '');
      signIn ||= /^(?:sign[ -]?(?:in|up)|log[ -]?in|(?:create|join) (?:an? )?account|subscribe to (?:read|continue))\b/i.test(accessLabel);
      for (const panel of [...dialog.children].slice(0, 8)) {
        if (panel.getAttribute('aria-hidden') !== 'false' || !visible(panel, dialog) ||
            ![...panel.querySelectorAll(`${headings}, div, span`)].slice(0, 160).some((node) =>
              node.textContent.length <= 80 && discussionName.test(normalize(node.innerText)) && visible(node, dialog))) continue;
        structure.visibleResponsePanels++;
        panels.add(panel);
        linkedResponses(panel, dialog);
      }
    }
    const responseButtons = page.querySelector('button[aria-label="responses" i]') ? page.querySelectorAll(options) : [];
    response: for (const button of [...responseButtons].slice(0, 120)) {
      if (comments.length >= limit) break;
      const dialog = button.closest('dialog, [role="dialog"]');
      const panel = dialog && [...dialog.children].find((child) => child.contains(button) && child.getAttribute('aria-hidden') === 'false');
      if (!panel || !visible(button, dialog)) continue;
      let branch = button;
      let headerDepth = -1;
      // Find the response's header and then its first prose sibling without crossing into another response.
      for (let depth = 0; depth < 7; depth++) {
        const parent = branch.parentElement;
        if (!parent || parent === panel || parent.querySelectorAll(options).length !== 1) break;
        if (headerDepth >= 0) {
          if (depth - headerDepth > 2) break;
          for (let sibling = branch.nextElementSibling, i = 0; sibling && i < 12; sibling = sibling.nextElementSibling, i++) {
            const paragraphs = sibling.matches('p') ? [sibling] : [...sibling.querySelectorAll('p')].slice(0, 60);
            const blocks = paragraphs.filter((p) => !p.closest(nonBody) && !p.closest('a, button') && !p.querySelector('button') &&
              visible(p, dialog) && normalize(p.innerText) !== normalize([...p.querySelectorAll('a')].map((a) => a.innerText).join(' ')));
            if (blocks.length && addProse(sibling, dialog, undefined, undefined, blocks)) continue response;
          }
        } else {
          const permalink = [...parent.querySelectorAll(linkSelector)].slice(0, 20).find((a) => responseLink(a, dialog));
          if (matchedLinks.has(permalink)) continue response;
          if (permalink) headerDepth = depth;
        }
        branch = parent;
      }
    }
    if (!comments.length && !panels.size && !signIn && page.querySelector('dialog, [role="dialog"]')) shape = detectByShape(true);
    const indexed = comments.map((entry, i) => ({ ...entry, id: `C${i + 1}` }));
    if (mode === 'highlight-comments') return highlight(indexed.flatMap((comment) => {
      const cited = matches.find(({ id, text, cut }) => id === comment.id && (text === comment.text || (cut && comment.text.startsWith(text))));
      return cited ? [readPart(comment, cited.text)] : [];
    }));
    const providers = [['Disqus', /(?:^|\.)disqus\.com/], ['Facebook Comments', /facebook\.com\/(?:v[\d.]+\/)?plugins\/(?:feedback|comments)/], ['giscus', /giscus\.app/],
      ['utterances', /utteranc\.es/], ['Commento', /commento\.io/], ['Hyvor Talk', /hyvor\.com/], ['Coral', /coral(?:project)?\./], ['OpenWeb', /spot\.im|openweb\.com/],
      ['Viafoura', /viafoura/], ['FastComments', /fastcomments\.com/], ['GraphComment', /graphcomment\.com/], ['Cusdis', /cusdis\.com/], ['Remark42', /remark42/], ['IntenseDebate', /intensedebate\.com/],
      ['Vuukle', /vuukle\.com/], ['Discourse', /\/embed\/comments\?.*embed_url/]];
    const containers = [['Disqus', '#disqus_thread'], ['Facebook Comments', '.fb-comments'], ['giscus', '.giscus, giscus-widget'], ['utterances', '.utterances'], ['Commento', '#commento'],
      ['Hyvor Talk', 'hyvor-talk-comments, #hyvor-talk-view'], ['OpenWeb', '[data-spotim-module], [data-spot-im-module-default-area]'], ['Coral', '#coral_thread, #coral-container'], ['Viafoura', 'vf-conversations'], ['Remark42', '#remark42']];
    function whyEmpty() {
      if (signIn) return { kind: 'sign-in' };
      for (const frame of [...page.querySelectorAll('iframe[src]')].slice(0, 80)) {
        const known = providers.find(([, address]) => address.test(frame.src));
        if (known) return { kind: 'embed', provider: known[0] };
        if (/\b(?:comments?|discussion)\b/i.test(`${frame.title} ${frame.name} ${frame.id}`) && URL.canParse(frame.src) && new URL(frame.src).origin !== location.origin) {
          return { kind: 'embed', provider: new URL(frame.src).hostname.slice(0, 80) };
        }
      }
      const container = containers.find(([, selector]) => page.querySelector(selector));
      if (container) return { kind: 'embed', provider: container[0] };
      const topics = '(?:comments?|responses?|replies|discussion|conversation)';
      const gated = new RegExp(`\\b(?:log|sign)[ -]?in\\b.{0,20}\\b(?:view|see|read)\\b.{0,20}\\b${topics}\\b`, 'i');
      const opens = new RegExp(`^(?:(?:show|view|see|read|load|open|expand)\\b.{0,24}\\b${topics}\\b.{0,12}|[1-9][\\d,]*\\s+${topics}|${topics}\\s*\\(?\\s*[1-9][\\d,]*\\s*\\)?)$`, 'i');
      let opener;
      let vacant = false;
      for (const control of [...page.querySelectorAll('button, a, summary, [role="button"], [role="tab"], p, span, div')].slice(0, 6000)) {
        if (control.childElementCount > 3 || control.textContent.length > 120 || control.closest('nav, [role="navigation"], [role="contentinfo"]')) continue;
        const label = normalize(control.getAttribute('aria-label') || control.textContent);
        if (gated.test(label) && visible(control)) return { kind: 'sign-in' };
        vacant ||= /\b(?:no|0|zero) (?:comments|replies|responses)\b|\bbe the first (?:one )?to (?:comment|reply|respond)\b/i.test(label) && visible(control);
        // A comment count that leads to another page belongs to that page.
        const away = control.hasAttribute('href') && sameSite(control.getAttribute('href'))?.pathname !== location.pathname;
        if (!opener && !away && control.matches('button, a, summary, [role="button"], [role="tab"]') && opens.test(label) && visible(control) &&
            !control.closest('li, article article, [class*="card" i], [class*="related" i], [class*="recommend" i]')) opener = label.slice(0, 60);
      }
      return opener ? { kind: 'closed', label: opener } : { kind: vacant ? 'no-comments' : 'none' };
    }
    const count = (digits) => /^\d[\d,]{0,8}$/.test(digits ?? '') ? Number(digits.replaceAll(',', '')) : undefined;
    if (linked) {
      let listed;
      for (let el = [...inline][0]?.parentElement, depth = 0; listed === undefined && el && depth < 5; depth++, el = el.parentElement) {
        for (const label of [...el.querySelectorAll('h1, h2, h3, h4, h5, h6, div, span, p')].slice(0, 400)) {
          if (label.childElementCount || label.closest(`${rowSelector}, ${bodySelector}`) || !visible(label)) continue;
          const total = /^(?:([\d,]+)\s+comments?|comments?\s*\(\s*([\d,]+)\s*\))$/i.exec(normalize(label.textContent.slice(0, 60)));
          listed = count(total?.[1] ?? total?.[2]);
          if (listed !== undefined) break;
        }
      }
      return { comments: indexed.map(({ id, text, cut, link }, i) => ({ id, text, cut, ...(i < onPage ? {} : { url: link ?? fetched.url }) })),
        added: comments.length - onPage, alreadyOnPage: matchedOnPage.size, listed };
    }
    // Some sites link the rest of a discussion to the article's own comments page rather than loading it in place.
    let linkedDiscussion;
    for (const anchor of articlePath ? [...document.querySelectorAll('a[href*="/comments"]')].slice(0, 60) : []) {
      const url = sameSite(anchor.getAttribute('href'));
      if (url?.pathname.replace(/\/+$/, '') !== `${articlePath}/comments` || anchor.closest(`${nonDiscussion}, ${bodySelector}`) || !visible(anchor)) continue;
      const label = /^(?:(?:load|see|show|view|read)\s+)?(all\s+)?(?:([\d,]+)\s+)?(more\s+)?(?:comments?|responses?|replies)\s*(?:…|\.{3}|[→›»])?$/i
        .exec(controlLabel(anchor, document));
      const number = count(label?.[2]);
      if (!label || !(label[1] || label[3] || number > comments.length)) continue;
      linkedDiscussion = { url: url.origin + url.pathname, ...(number === undefined ? {} : label[3] ? { more: number } : { listed: number }) };
      break;
    }
    const openPattern = /^(?:see|show|view|open)\s+all(?:\s+[\d,]+)?\s+(?:comments|responses|replies)$/i;
    const loadPattern = /^(?:(?:load|see|show|view)\s+(?:[\d,]+\s+)?more|(?:load|show|view)\s+(?:the\s+)?next(?:\s+[\d,]+)?)\s+(?:comments|responses|replies)$/i;
    const signatures = { open: new Set(), load: new Set() };
    const scopes = panels.size ? panels : inline;
    for (const scope of [...scopes].slice(0, 25)) {
      const dialog = scope.closest('dialog, [role="dialog"]') ?? undefined;
      for (const control of [...scope.querySelectorAll('button, div[role="button"], span[role="button"]')].slice(0, 250)) {
        if (control.closest('form, [contenteditable], a, [role="link"]') || control.closest(`${rowSelector}, ${genericRows}`) ||
            control.closest(nonDiscussion) || control.closest('[aria-disabled="true"], [aria-busy="true"]') ||
            control.matches(':disabled') || control.hasAttribute('disabled') || !visible(control, dialog) ||
            (control.tagName !== 'BUTTON' && control.tabIndex < 0 && !control.hasAttribute('aria-controls'))) continue;
        const label = controlLabel(control, scope);
        if (!panels.size && openPattern.test(label)) signatures.open.add(control);
        if (loadPattern.test(label)) signatures.load.add(control);
      }
    }
    const discussionControls = { open: signatures.open.size, load: signatures.load.size, signIn };
    if (mode === 'expand-comments') {
      if (signIn) return { action: 'sign-in' };
      if (!href || typeof expires !== 'number' || Date.now() >= expires || !['open', 'load'].includes(commentAction)) {
        return { action: 'unavailable' };
      }
      const candidates = signatures[commentAction];
      if (candidates.size !== 1) return { action: candidates.size ? 'ambiguous' : 'unavailable' };
      candidates.values().next().value.click();
      return { action: 'clicked' };
    }
    return { comments: indexed.map(({ id, text, key, clipped, cut, link }) => ({ id, text, key, clipped, cut, link })),
      ...(unread ? { foundOnPage: comments.length + unread } : {}), structure, discussionControls, linkedDiscussion, shape, ...(comments.length < 2 ? { empty: whyEmpty() } : {}) };
  }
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
        result = { el, text, heading, paragraph: el.tagName === 'P' || el.tagName === 'BLOCKQUOTE' };
      }
    }
    cache.set(el, result);
    return result;
  }
  const amount = (pieces) => pieces.reduce((n, part) => n + part.text.length, 0);
  const inside = (el, roots) => { while (el && !roots.has(el)) el = el.parentElement; return Boolean(el); };
  function readBody(apart) {
    let best;
    for (const root of candidates) {
      if (root.closest(ignore)) continue;
      const seen = new Set();
      const pieces = [...root.querySelectorAll('p, h2, h3, h4, li, blockquote, pre')].map(piece)
        .filter((part) => part && !inside(part.el, apart) && !seen.has(part.text) && seen.add(part.text));
      const prose = pieces.filter((part) => part.paragraph && part.text.length >= 60);
      const length = amount(prose);
      if (prose.length < 2 || length < 300) continue;
      const nested = root.querySelectorAll('article').length;
      const explicit = root.matches('[itemprop="articleBody"], .article-content, .entry-content, .post-content, .wp-block-post-content');
      const score = Math.min(length, 18000) * (explicit ? 1.65 : root.matches('article') ? 1.45 : 1) / Math.max(1, nested);
      if (!best || score > best.score) best = { root, pieces, score, apart };
    }
    return best;
  }
  // Reader comments can sit in the same container as the article. The detection for Kya bolti public? finds them, but the
  // article loses only what is clearly a discussion below it. In doubt, the text stays.
  function commentsBelow() {
    const { rows, threads } = readArticle({ mode: 'find-comments', limit: Infinity });
    const clear = threads.filter(({ reply, date, author, nested, label, composer, inArticle, headed, called }) =>
      (reply >= .3 && (called || headed || label >= 1.5 || (!inArticle && (composer || nested > 0)))) || ((called || headed) && date >= .5 && author >= .5));
    const roots = new Set(candidates.filter((root) => !root.closest(ignore)));
    const pieces = [...document.querySelectorAll('p, h2, h3, h4, li, blockquote, pre')].map(piece).filter((part) => part && inside(part.el, roots));
    const spoken = new Set([...rows, ...clear.flatMap(({ blocks }) => blocks)]);
    const article = (parts) => amount(parts.filter(({ el, heading }) => !heading && !inside(el, spoken)));
    const apart = new Set(rows);
    for (const { region, blocks, label, headed, called } of clear) {
      const own = new Set(blocks);
      const first = pieces.findIndex(({ el }) => inside(el, own));
      const last = pieces.findLastIndex(({ el }) => inside(el, own));
      if (first < 0 || article(pieces.slice(0, first)) < 300) continue;
      const container = article(pieces.filter(({ el }) => region.contains(el))) < 300;
      // Posts quoted in an article have article text around them. A discussion has none, or a container and a name.
      if (article(pieces.slice(first, last)) >= 300 ||
          (article(pieces.slice(last + 1)) >= 300 && !(container && (called || headed || label >= 1.5)))) continue;
      for (const el of container ? [region] : blocks) apart.add(el);
      for (const { el, text } of pieces.slice(last + 1)) {
        if (text.length < 80 && /\b(?:log|sign)[ -]?(?:in|up)\b.*\b(?:comment|reply|respond|join)\b/i.test(text)) apart.add(el);
      }
    }
    return apart;
  }
  function withoutComments() {
    try { return readBody(commentsBelow()); } catch { return null; }
  }
  const best = withoutComments() ?? readBody(new Set());
  if (!best) return { error: 'No readable article body found. Try a public article page with visible text.' };
  const first = best.pieces.findIndex((part) => !part.heading);
  const last = best.pieces.findLastIndex((part) => !part.heading);
  const parts = best.pieces.slice(Math.max(0, first - 1), last + 1);
  if (mode === 'highlight-article') return highlight(parts.filter(({ text }) => matches.some((quote) => text.includes(quote))));
  const text = parts.map((part) => part.text).join('\n\n');
  if (text.length > 70000) return { error: 'This article exceeds the 70,000-character limit. FlipShorts did not send or silently shorten it.' };
  const heading = best.root.querySelector('h1') ?? best.root.closest('article')?.querySelector('h1') ?? document.querySelector('h1');
  const title = clean(heading?.innerText || document.title).slice(0, 240);
  const scope = best.root.closest('article') ?? best.root;
  const subtitle = [...scope.querySelectorAll('.subtitle, .post-subtitle, .subheadline, [itemprop="alternativeHeadline"]')]
    .find((element) => (element.compareDocumentPosition(parts[0].el) & Node.DOCUMENT_POSITION_FOLLOWING) &&
      !element.closest(ignore) && visible(element));
  const declared = best.root.closest('[lang]:not(html), [xml\\:lang]:not(html)');
  const lang = (element) => (element?.getAttribute('lang') ?? element?.getAttribute('xml:lang') ?? '').slice(0, 48);
  function publishDate() {
    const months = 'january february march april may june july august september october november december'.split(' ');
    function parseDate(value, allowByline = false) {
      if (typeof value !== 'string' || value.length > 64) return null;
      value = normalize(value);
      if (allowByline) value = value.replace(/^(?:originally published|published)(?: on)?[:\s]+/i, '');
      let part = /^\d{4}-\d{2}-\d{2}$/.test(value) ||
        (/^\d{4}-\d{2}-\d{2}T/.test(value) && Number.isFinite(Date.parse(value))) ? value.slice(0, 10) : '';
      if (!part && allowByline) {
        const words = /^([a-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})$/i.exec(value);
        const word = words?.[1].toLowerCase();
        const month = months.findIndex((name) => name === word || name.slice(0, 3) === word || (name === 'september' && word === 'sept'));
        if (words && month >= 0) part = `${words[3]}-${String(month + 1).padStart(2, '0')}-${words[2].padStart(2, '0')}`;
      }
      const checked = new Date(`${part}T00:00:00Z`);
      return part && Number.isFinite(+checked) && checked.toISOString().slice(0, 10) === part ? part : null;
    }
    const articleRoot = heading?.closest('article') ?? best.root.closest('article');
    const scope = articleRoot ?? (heading && best.root.contains(heading) ? best.root : null);
    const firstProse = best.pieces.find(({ paragraph }) => paragraph)?.el;
    const visibleDates = [], scopedDates = [], structured = [];
    if (scope && heading && firstProse) {
      const byline = 'header, .byline, .entry-meta, .post-meta';
      const explicit = '[itemprop~="datePublished"], time.published, time.entry-date';
      const other = `${ignore}, [role="dialog"], [class*="response" i], [itemprop~="dateModified"], [class~="updated"], [class*="last-updated" i], [class*="modified" i], [data-testid*="modified" i]`;
      const hasResponses = !!scope.querySelector('button[aria-label="responses" i]');
      const follows = (a, b) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
      for (const element of [...scope.querySelectorAll(`${explicit}, time, :is(${byline}) span${hasResponses ? ', span' : ''}`)].slice(0, 300)) {
        if (element.closest(other) || element.closest('article') !== articleRoot ||
            element.closest('[itemscope]')?.matches('[itemprop]')) continue;
        const precise = element.matches(explicit);
        const beforeBody = !firstProse.contains(element) && follows(element, firstProse);
        if (!beforeBody || (!precise && !follows(heading, element))) continue;
        const body = normalize(element.innerText ?? '');
        const row = normalize(element.parentElement?.innerText ?? '');
        if (/\b(?:updated|edited|modified|revised)\b/i.test(element.getAttribute('aria-label') ?? '') ||
            /^(?:updated|edited|modified|revised)\b/i.test(body) ||
            /\b(?:updated|edited|modified|revised)(?:\s+on)?\s*:?\s*$/i.test(row.split(body)[0] ?? '')) continue;
        const readTimeRow = hasResponses && !element.closest('p, h1, a, button, figure') &&
          !element.firstElementChild && /\b\d+\s+min read\b/i.test(row);
        if (visible(element) && (precise || element.closest(byline) || readTimeRow)) {
          const original = parseDate(body, true) ?? (precise ? parseDate(element.getAttribute('datetime')) : null);
          if (original) visibleDates.push(original);
        } else if (precise && element.matches('meta[itemprop~="datePublished"]')) {
          const original = parseDate(element.content);
          if (original) scopedDates.push(original);
        }
      }
    }
    function identity(value) {
      if (typeof value !== 'string' || value.length > 2048 || !URL.canParse(value, location.href)) return '';
      const url = new URL(value, location.href);
      return /^https?:$/.test(url.protocol) && !url.username && !url.password ? url.origin + url.pathname.replace(/\/$/, '') : '';
    }
    const page = identity(location.href);
    const declaredCanonical = identity(document.querySelector('link[rel~="canonical"]')?.href);
    const canonical = declaredCanonical.startsWith(`${location.origin}/`) ? declaredCanonical : '';
    for (const script of [...document.querySelectorAll('script[type="application/ld+json"]')].slice(0, 12)) {
      if (script.textContent.length > 50000) continue;
      try {
        const json = JSON.parse(script.textContent);
        const entries = (Array.isArray(json) ? json : [json]).slice(0, 20)
          .flatMap((entry) => Array.isArray(entry?.['@graph']) ? entry['@graph'].slice(0, 20) : [entry]);
        for (const node of entries) {
          if (![node?.['@type']].flat().some((kind) => typeof kind === 'string' &&
              /^(?:https?:\/\/schema\.org\/)?(?:Article|NewsArticle|BlogPosting|TechArticle)$/i.test(kind))) continue;
          const original = parseDate(node.datePublished);
          if (!original) continue;
          const urls = [node.url, node.mainEntityOfPage, node['@id']].filter(Boolean)
            .map((value) => typeof value === 'string' ? value : value?.['@id'] ?? value?.url)
            .filter((value) => typeof value === 'string' && !value.startsWith('#'));
          const matched = urls.some((url) => page === identity(url) || (canonical && canonical === identity(url)));
          if (matched || (!urls.length && typeof node.headline === 'string' && clean(node.headline) === title)) {
            structured.push(original);
          }
        }
      } catch { /* Invalid page metadata is not evidence of publication. */ }
    }
    const metadata = [...document.head.querySelectorAll('meta[property="article:published_time"], meta[name="article:published_time"]')]
      .slice(0, 16).map((element) => parseDate(element.content)).filter(Boolean);
    for (const [values, dateSource] of [[visibleDates, 'visible byline'], [[...scopedDates, ...structured], 'article metadata'], [metadata, 'page metadata']]) {
      const unique = [...new Set(values)];
      if (unique.length === 1) return { date: unique[0], dateSource };
      if (unique.length > 1) return { dateIssue: 'conflicting dates' };
    }
    return {};
  }
  // Only compared with search results on this device. These pages existed before the article, so they are not later news.
  function articleLinks() {
    const links = [...best.root.querySelectorAll('a[href]')].slice(0, 2000)
      .filter((anchor) => /^https?:$/.test(anchor.protocol) && anchor.href.length <= 2048 && !anchor.closest(ignore) && !inside(anchor, best.apart)).map((anchor) => anchor.href.split('#')[0]);
    return [...new Set(links)].slice(0, 400);
  }
  return { title: title || 'Untitled article', subtitle: subtitle ? clean(subtitle.innerText).slice(0, 240) : undefined,
    text, links: articleLinks(), ...publishDate(), href: location.href,
    articleLang: lang(declared), documentLang: lang(document.documentElement) };
}

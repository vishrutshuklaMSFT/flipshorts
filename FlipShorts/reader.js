import { canonicalLanguageTag, languageError, languageLimit, languages, outputLanguage, themes, tones, validDeck } from './contract.js';
import { demoDeck, demoLanguage, demoSource } from './demo.js';
import { animateScene, renderVisual } from './visuals.js';

const $ = (id) => document.getElementById(id);
const set = (id, text) => { $(id).textContent = text; };
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const embedded = window.parent !== window && Boolean(globalThis.chrome?.runtime?.id);
const extension = Boolean(globalThis.chrome?.runtime?.id);
const unavailable = extension && !embedded && new URLSearchParams(location.search).get('notice') === 'unsupported';
const locale = {
  en: { beat: 'CARD', next: 'COMING UP', end: 'END OF STORY', done: 'You’ve reached the last card.' },
  de: { beat: 'KARTE', next: 'ALS NÄCHSTES', end: 'ENDE', done: 'Du bist bei der letzten Karte.' },
  kn: { beat: 'ಕಾರ್ಡ್', next: 'ಮುಂದೆ', end: 'ಕಥೆಯ ಕೊನೆ', done: 'ಇದು ಕೊನೆಯ ಕಾರ್ಡ್.' }
};
const pad = (number) => String(number).padStart(2, '0');
let article;
let live;
let demo;
let index = 0;
let view = embedded ? 'setup' : 'demo';
let request = false;
let showMotion = true;
let hasKey;
let keyCheck = 0;

function addOptions(select, options) {
  for (const [value, label] of Object.entries(options)) select.add(new Option(label, value));
}
for (const name of Object.values(languages)) $('language-picks').append(new Option(name));
$('language').maxLength = languageLimit;
addOptions($('style'), { auto: 'Auto style', ...themes });
addOptions($('tone'), tones);

function selected() {
  return { language: outputLanguage($('language').value), tone: $('tone').value };
}

function current() {
  return view === 'demo' ? demo : live;
}

function useMotion() {
  return showMotion && !reduce.matches;
}

function updateMotion() {
  $('app').dataset.motion = useMotion() ? 'on' : 'off';
  $('motion').setAttribute('aria-pressed', String(useMotion()));
  $('motion').disabled = reduce.matches;
  $('motion').title = reduce.matches ? 'Reduced motion is enabled on this device' : 'Toggle motion';
  $('replay').hidden = !useMotion();
  if (!useMotion()) {
    for (const animation of $('app').getAnimations({ subtree: true })) animation.cancel();
  }
}

function updateStyle() {
  const choice = $('style').value;
  const style = choice === 'auto' ? current()?.deck.theme ?? 'field' : choice;
  $('app').dataset.style = style;
  set('edition-style', themes[style]);
}

function status(text = '') {
  $('request-status').hidden = !text;
  set('request-status', text);
}

function showDemo() {
  const preference = selected();
  const language = demoLanguage(preference.language);
  demo = language ? { deck: demoDeck(language, preference.tone), ...preference } : null;
  view = 'demo';
  index = 0;
  refresh();
  if (!demo) $('options').open = true;
}

function updateOptions() {
  const snapshot = current();
  const { language, tone } = selected();
  const changed = snapshot && (snapshot.language !== language || snapshot.tone !== tone);
  $('language').setAttribute('aria-invalid', String(!language));
  $('apply-demo').hidden = view !== 'demo' || Boolean(snapshot && !changed);
  $('review-live').hidden = view !== 'live';
  set('option-hint', !language ? languageError : changed && view !== 'setup'
    ? 'The current edition is unchanged. Apply the new language and tone to create another edition.'
    : 'Style changes instantly. Language and tone apply to the next edition.');
  updateStyle();
}

function renderProgress(deck) {
  const bar = $('progress');
  bar.replaceChildren(...deck.cards.map((card, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.lang = canonicalLanguageTag(deck.languageTag);
    button.setAttribute('aria-label', `${i + 1}. \u2068${card.heading}\u2069`);
    button.title = card.heading;
    button.addEventListener('click', () => step(i, true));
    return button;
  }));
}

function showCard(direction = 1, focus = false, animate = false) {
  const { deck } = current();
  const lang = canonicalLanguageTag(deck.languageTag);
  const strings = view === 'demo' ? locale[lang] : locale.en;
  const card = deck.cards[index];
  const next = deck.cards[index + 1];
  const total = deck.cards.length;
  for (const id of ['deck-title', 'heading', 'copy']) $(id).lang = lang;
  $('kicker').lang = view === 'demo' ? lang : 'en';
  set('kicker', `${strings.beat} / ${pad(index + 1)}`);
  set('heading', card.heading);
  set('copy', card.copy);
  renderVisual($('diagram'), card, $('caption'), lang);
  $('cue').replaceChildren();
  const eyebrow = document.createElement('span');
  eyebrow.textContent = next ? strings.next : strings.end;
  eyebrow.lang = view === 'demo' ? lang : 'en';
  const cueText = document.createElement('bdi');
  cueText.dir = 'auto';
  cueText.lang = next || view === 'demo' ? lang : 'en';
  cueText.textContent = next?.heading ?? strings.done;
  $('cue').append(eyebrow, cueText);
  set('counter', `${pad(index + 1)} / ${pad(total)}`);
  $('prev').disabled = index === 0;
  $('next').disabled = !next;
  for (const [i, button] of Array.from($('progress').children).entries()) {
    button.classList.toggle('read', i < index);
    if (i === index) button.setAttribute('aria-current', 'step');
    else button.removeAttribute('aria-current');
  }
  $('source').hidden = Boolean(next);
  if (animate && useMotion()) {
    animateScene($('diagram'), direction);
    for (const animation of $('copy').getAnimations()) animation.cancel();
    $('copy').animate([{ transform: `translateX(${8 * direction}px)` }, { transform: 'translateX(0)' }], { duration: 280, easing: 'ease-out' });
  }
  if (focus) $('heading').focus({ preventScroll: true });
}

function step(target, focus = false) {
  if (view === 'setup' || !current() || target === index || target < 0 || target >= current().deck.cards.length) return;
  const direction = Math.sign(target - index);
  index = target;
  showCard(direction, focus || document.activeElement?.disabled, true);
  if (document.activeElement?.disabled) $('heading').focus({ preventScroll: true });
}

function refresh() {
  const snapshot = current();
  const setup = view === 'setup';
  $('setup').hidden = !setup;
  $('edition').hidden = setup || !snapshot;
  $('sample-empty').hidden = view !== 'demo' || Boolean(snapshot);
  $('live-actions').hidden = !setup;
  $('review').hidden = !embedded || !article;
  $('key-alert').hidden = !embedded || view === 'demo' || hasKey !== false;
  $('back').hidden = !live;
  set('footer-note', embedded ? 'FLIPSHORTS / LIVE ARTICLE READER' : 'SAMPLE / NOT THIS TAB');
  if (!setup && snapshot) {
    set('deck-title', snapshot.deck.title);
    set('edition-type', view === 'demo' ? 'OFFLINE SAMPLE / NO GEMINI' : 'LIVE / GEMINI SUMMARY');
    set('byline', view === 'demo' ? `${languages[snapshot.deck.languageTag]} sample · TechCrunch · Amanda Silberling · Dec 9, 2026` : `Based on extracted text from ${new URL(article.source).hostname}`);
    $('source').href = view === 'demo' ? demoSource : article.source;
    renderProgress(snapshot.deck);
    showCard();
  }
  updateOptions();
}

async function refreshKeyStatus() {
  const check = ++keyCheck;
  try {
    const response = await send('flipshorts:key-status');
    if (check !== keyCheck) return;
    hasKey = response.hasKey;
    const alert = $('key-alert');
    if (hasKey && alert.contains(document.activeElement)) $('gear').focus();
    alert.hidden = view === 'demo' || hasKey;
    if (!hasKey) {
      const missing = 'No Gemini key configured. Add your Google AI Studio key to summarize this article.';
      if ($('key-message').textContent !== missing) set('key-message', missing);
    } else {
      set('key-message', '');
    }
  } catch {
    if (check === keyCheck && view !== 'demo') {
      status('Could not check the Gemini key. Open settings or reopen FlipShorts if the problem continues.');
    }
  }
}

async function send(type, data = {}) {
  const result = await chrome.runtime.sendMessage({ type, ...data });
  if (!result || result.error) throw new Error(result?.error ?? 'FlipShorts did not receive an extension response.');
  return result;
}

async function prepare() {
  set('article-message', 'Finding readable article text in this tab…');
  try {
    ({ article } = await send('flipshorts:article'));
    set('article-title', article.title);
    set('article-host', new URL(article.source).hostname);
    $('current-article').hidden = false;
    set('article-message', 'Article text is ready to review. Nothing has been sent.');
    $('consent').hidden = false;
    $('review').hidden = false;
    set('preview-count', `${article.text.length.toLocaleString()} article characters, plus title`);
    set('article-preview', `${article.title}\n\n${article.text}`);
    $('summarize').disabled = false;
  } catch (error) {
    set('article-message', error.message);
  }
}

function reviewLive() {
  view = 'setup';
  status();
  refresh();
  $('options').open = true;
  $('setup-heading').focus();
}

async function runSummary(event) {
  if (!event.isTrusted || view !== 'setup' || request || !article) return;
  const preference = selected();
  if (!preference.language) {
    status(languageError);
    $('options').open = true;
    $('language').focus();
    return;
  }
  request = true;
  $('summarize').disabled = true;
  $('summarize').setAttribute('aria-busy', 'true');
  set('summarize', 'Summarizing this article…');
  $('back').disabled = true;
  status(hasKey === false ? 'Checking Gemini settings…' : 'Creating cards from this article with Gemini…');
  try {
    const { deck } = await send('flipshorts:summarize', { article, ...preference });
    if (!validDeck(deck)) throw new Error('FlipShorts received invalid card data. No new cards were loaded.');
    live = { deck, ...preference };
    view = 'live';
    index = 0;
    status();
    refresh();
    $('reader-body').scrollTop = 0;
    $('heading').focus({ preventScroll: true });
  } catch (error) {
    status(error.message);
    refreshKeyStatus();
  } finally {
    request = false;
    $('summarize').disabled = false;
    $('summarize').removeAttribute('aria-busy');
    set('summarize', 'Summarize this article with Gemini');
    $('back').disabled = false;
  }
}

$('prev').addEventListener('click', () => step(index - 1));
$('next').addEventListener('click', () => step(index + 1));
$('replay').addEventListener('click', () => { if (useMotion()) animateScene($('diagram')); });
$('motion').addEventListener('click', () => { showMotion = !showMotion; updateMotion(); });
reduce.addEventListener('change', updateMotion);
$('style').addEventListener('change', updateStyle);
$('tone').addEventListener('change', updateOptions);
$('language').addEventListener('input', updateOptions);
$('language').addEventListener('change', updateOptions);
$('apply-demo').addEventListener('click', () => {
  if (!selected().language) {
    $('language').focus();
    return;
  }
  showDemo();
  if (demo) {
    $('options').open = false;
    $('heading').focus();
  } else {
    $('language').focus();
  }
});
$('review-live').addEventListener('click', reviewLive);
$('summarize').addEventListener('click', runSummary);
function showSettings(show, returnFocus = false) {
  const panel = $('inline-settings');
  panel.hidden = !show;
  for (const id of ['gear', 'settings-link']) $(id).setAttribute('aria-expanded', String(show));
  set('settings-link', show ? 'Hide Gemini settings' : 'Configure Gemini');
  if (show) {
    $('inline-settings-status').hidden = true;
    const frame = document.createElement('iframe');
    frame.title = 'Gemini settings';
    frame.className = 'inline-settings-frame';
    frame.src = chrome.runtime.getURL('settings.html?inline') + location.hash;
    frame.referrerPolicy = 'no-referrer';
    panel.append(frame);
    $('reader-body').scrollTop = 0;
  } else {
    panel.replaceChildren();
    if (returnFocus) $('gear').focus({ preventScroll: true });
  }
}

function enableSettings() {
  const toggle = () => showSettings($('inline-settings').hidden, true);
  $('settings-link').addEventListener('click', toggle);
  $('gear').addEventListener('click', toggle);
  const optionsUrl = chrome.runtime.getURL('settings.html');
  const inlineUrl = `${optionsUrl}?inline${location.hash}`;
  const tabId = Number(location.hash.slice(1).split(':')[0]);
  chrome.runtime.onMessage.addListener((message, sender, reply) => {
    if (!['flipshorts:settings-saved', 'flipshorts:key-cleared', 'flipshorts:settings-closed'].includes(message?.type) ||
        sender.id !== chrome.runtime.id || sender.origin !== `chrome-extension://${chrome.runtime.id}`) return;
    const fromInline = sender.url === inlineUrl && sender.tab?.id === tabId && sender.frameId > 0;
    if (!fromInline && !(sender.url === optionsUrl && sender.frameId === 0)) return;
    if (fromInline && message.type !== 'flipshorts:key-cleared') {
      showSettings(false, true);
      if (message.type === 'flipshorts:settings-saved') {
        $('inline-settings-status').hidden = false;
        set('inline-settings-status', 'Gemini settings saved. No request was sent to Google.');
      }
    }
    refreshKeyStatus();
    reply();
  });
}
$('back').addEventListener('click', () => {
  view = 'live';
  index = Math.min(index, live.deck.cards.length - 1);
  status();
  refresh();
  $('heading').focus();
});
function close() {
  if (embedded) window.parent.postMessage('flipshorts:close', '*');
}
$('close').addEventListener('click', close);
function enableGrip() {
  const grip = $('grip');
  let pointer;
  const sendMove = (type, event) => window.parent.postMessage({ type, x: event.screenX, y: event.screenY, pointerType: event.pointerType }, '*');
  grip.addEventListener('pointerdown', (event) => {
    if (!event.isTrusted || !event.isPrimary || event.button !== 0 || pointer !== undefined) return;
    pointer = event.pointerId;
    grip.setPointerCapture(pointer);
    sendMove('flipshorts:drag-start', event);
  });
  window.addEventListener('pointermove', (event) => {
    if (event.pointerId === pointer) sendMove('flipshorts:drag-move', event);
  });
  const end = (event) => {
    if (event.pointerId !== pointer) return;
    pointer = undefined;
    sendMove('flipshorts:drag-end', event);
  };
  for (const name of ['pointerup', 'pointercancel']) window.addEventListener(name, end);
  window.addEventListener('lostpointercapture', (event) => {
    if (event.pointerType !== 'mouse') end(event);
  });
  window.addEventListener('message', (event) => {
    if (event.source === window.parent && event.data === 'flipshorts:drag-ended') pointer = undefined;
  });
  grip.addEventListener('keydown', (event) => {
    if (!event.isTrusted || event.altKey || event.ctrlKey || event.metaKey ||
        !['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home'].includes(event.key)) return;
    event.preventDefault();
    window.parent.postMessage({ type: 'flipshorts:move-key', key: event.key }, '*');
  });
}

function showTransparency(show, returnFocus = false) {
  $('transparency-panel').hidden = !show;
  $('transparency').setAttribute('aria-expanded', String(show));
  if (show) {
    ($('surface-transparency').disabled ? $('transparency') : $('surface-transparency')).focus({ preventScroll: true });
  } else if (returnFocus) {
    $('transparency').focus({ preventScroll: true });
  }
}

function enableTransparency() {
  const control = $('transparency');
  const slider = $('surface-transparency');
  const reduced = matchMedia('(prefers-reduced-transparency: reduce), (forced-colors: active)');
  function apply() {
    slider.disabled = reduced.matches;
    const percent = slider.disabled ? 0 : Number(slider.value);
    $('app').style.setProperty('--cp-surface-opacity', `${100 - percent}%`);
    slider.setAttribute('aria-valuetext', percent ? `${percent}% transparent` : 'Opaque');
    set('transparency-note', slider.disabled ? 'Your system preferences keep this panel opaque.' : 'Only the panel background changes.');
  }
  slider.addEventListener('input', apply);
  reduced.addEventListener('change', apply);
  control.addEventListener('click', () => showTransparency($('transparency-panel').hidden));
  document.addEventListener('pointerdown', (event) => {
    if (!$('transparency-panel').hidden && !control.contains(event.target) && !$('transparency-panel').contains(event.target)) {
      showTransparency(false);
    }
  });
  apply();
}
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && embedded) {
    if (!$('transparency-panel').hidden) showTransparency(false, true);
    else if (!$('inline-settings').hidden) showSettings(false, true);
    else close();
    return;
  }
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey ||
      event.shiftKey || view === 'setup' || event.target.closest('input, select, textarea, summary, [contenteditable]')) return;
  if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
    event.preventDefault();
    step(index + (event.key === 'ArrowRight' ? 1 : -1), true);
  }
});

updateMotion();
if (embedded) {
  $('close').hidden = false;
  $('gear').hidden = false;
  $('grip').hidden = false;
  $('transparency').hidden = false;
  enableGrip();
  enableTransparency();
  enableSettings();
  refresh();
  window.parent.postMessage('flipshorts:ready', '*');
  refreshKeyStatus();
  window.addEventListener('focus', refreshKeyStatus);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshKeyStatus(); });
  prepare();
} else {
  $('notice').hidden = false;
  set('notice', !extension
    ? 'Offline sample only. This HTML is not the Chrome extension and cannot summarize a tab. Install FlipShorts from the ZIP for live Gemini summaries.'
    : unavailable
      ? 'FlipShorts couldn’t open on that page. Open a public article and click FlipShorts in the Chrome toolbar.'
      : 'Bundled offline sample. For live summaries, open a public article and click FlipShorts in the Chrome toolbar.');
  if (unavailable) {
    $('options').hidden = true;
    $('footer').hidden = true;
    $('motion').hidden = true;
  } else {
    showDemo();
  }
}

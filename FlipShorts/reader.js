import { answerLimit, canonicalLanguageTag, deckProblem, draftLimits, invalidCardText, languageError, languageLimit, languages, maxCards, outputLanguage, summaryLimit, themes, tones, validCard } from './contract.js';
import { demoDeck, demoLanguage, demoSource } from './demo.js';
import { animateScene, renderScene, renderVisual } from './visuals.js';
import { createDebugView } from './debug-view.js';
import { playCadence, playText, recordCadence } from './card-replay.js';
import { formatJsonSource, formattedJsonNote, rawJsonNote } from './json-display.js';
import { languagePresets, sourceLanguage } from './article-language.js';
import { startWorkflowView } from './workflow-view.js';
import { showMessage } from './messages.js';
import { createNote } from './notes.js';

const $ = (id) => document.getElementById(id);
const set = (id, text) => { $(id).textContent = text; };
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const embedded = window.parent !== window && Boolean(globalThis.chrome?.runtime?.id);
const extension = Boolean(globalThis.chrome?.runtime?.id);
const unavailable = extension && !embedded && new URLSearchParams(location.search).get('notice') === 'unsupported';
const debug = embedded ? createDebugView({ simulateFailure: (event) => runSummary(event, true),
  beforeOpen() { showTransparency(false); workflows?.leaving(); }, afterClose: () => workflows?.returned(), article: () => article, other: () => workflows?.debugRun() }) : null;
const shortsNote = createNote($('shorts-note'));
const locale = {
  en: { beat: 'CARD', next: 'COMING UP', end: 'END OF STORY', done: 'You’ve reached the last card.' },
  de: { beat: 'KARTE', next: 'ALS NÄCHSTES', end: 'ENDE', done: 'Du bist bei der letzten Karte.' },
  kn: { beat: 'ಕಾರ್ಡ್', next: 'ಮುಂದೆ', end: 'ಕಥೆಯ ಕೊನೆ', done: 'ಇದು ಕೊನೆಯ ಕಾರ್ಡ್.' }
};
const pad = (number) => String(number).padStart(2, '0');
let article;
let live;
let incomplete;
let demo;
let index = 0;
let view = embedded ? 'setup' : 'demo';
let request;
let showMotion = true;
let hasKey;
let keyCheck = 0;
let jsonFace = false;
let rawJson = false;
let displayedJson = '';
let cancelReplay;
let replayControl;
let cardFlip;
let workflows;
let concealed = false;

function articleCites(card) {
  return card?.cites?.filter((quote) => quote.length >= 24 && article?.text.split('\n\n').some((part) => part.includes(quote))) ?? [];
}

async function highlight(kind, ids, sourceArticle, report) {
  try {
    const reply = await chrome.runtime.sendMessage({ type: 'flipshorts:highlight', kind, ids,
      source: sourceArticle?.source, documentId: sourceArticle?.documentId });
    report(reply?.kind ?? 'error', reply?.message ?? 'Could not highlight these cites. Reopen FlipShorts and try again.');
  } catch { report('error', 'Could not highlight these cites. Reopen FlipShorts and try again.'); }
}

function addOptions(select, options) {
  for (const [value, label] of Object.entries(options)) select.add(new Option(label, value));
}
const languagePreset = $('language-preset');
const customLanguage = $('language');
const presets = (embedded ? languagePresets : Object.keys(languages)).map(sourceLanguage).filter(Boolean);
let languageChosen = false;
function setLanguageOptions(detected, detecting = false) {
  const selected = languageChosen ? languagePreset.value : detected?.tag ?? (detecting ? '' : 'en');
  const list = detected && !presets.some(({ tag }) => tag === detected.tag) ? [...presets, detected] : [...presets];
  list.sort((a, b) => a.label.localeCompare(b.label, 'en'));
  const options = list.map(({ tag, label }) => new Option(tag === detected?.tag ? `${label} (default as detected)` : label, tag));
  if (detecting) {
    const pending = new Option('Detecting source language…', '');
    pending.disabled = true;
    options.unshift(pending);
  }
  languagePreset.replaceChildren(...options, new Option('Custom language…', 'custom'));
  languagePreset.value = selected;
}
setLanguageOptions(null, embedded);
customLanguage.maxLength = languageLimit;
addOptions($('style'), { auto: 'Auto style', ...themes });
addOptions($('tone'), tones);

function selected() {
  return { language: outputLanguage(languagePreset.value === 'custom' ? customLanguage.value : languagePreset.value),
    tone: $('tone').value };
}

function current() {
  return view === 'demo' ? demo : view === 'stream' ? request : view === 'incomplete' ? incomplete : live;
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
  $('card-cites').classList.toggle('solo', !useMotion());
  if (!useMotion()) {
    stopReplay();
    workflows?.stopReplay();
    for (const animation of $('app').getAnimations({ subtree: true })) animation.cancel();
  }
}

function updateStyle() {
  const choice = $('style').value;
  const style = choice === 'auto' ? current()?.deck.theme ?? 'field' : choice;
  $('app').dataset.style = style;
  set('edition-style', themes[style]);
}

function status(kind = 'info', text = '', focus = false) {
  $('request-status').hidden = !text;
  showMessage($('request-status'), kind, text, { focus });
}
function streamStatus(text, kind = 'progress') {
  showMessage($('stream-status'), kind, text, kind === 'notice' ? { icon: 'wait' } : {});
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
  customLanguage.setAttribute('aria-invalid', String(languagePreset.value === 'custom' && !language));
  $('apply-demo').hidden = view !== 'demo' || Boolean(snapshot && !changed);
  set('option-hint', !language ? languageError : changed && view !== 'setup'
    ? `The current edition is unchanged. ${view === 'live' ? 'Select Regenerate' : 'Apply the new language and tone'} to create another edition.`
    : 'Style changes instantly. Language and tone apply to the next edition.');
  updateStyle();
}

function renderProgress(deck) {
  const bar = $('progress');
  while (bar.children.length > deck.cards.length) bar.lastElementChild.remove();
  for (const [i, card] of deck.cards.entries()) {
    let button = bar.children[i];
    if (!button) {
      button = document.createElement('button');
      button.type = 'button';
      button.addEventListener('click', () => step(i, true));
      bar.append(button);
    }
    button.lang = canonicalLanguageTag(deck.languageTag) ?? 'und';
    button.setAttribute('aria-label', `${i + 1}. \u2068${card.heading}\u2069`);
    button.title = card.heading;
  }
}

function animateFormation() {
  if (!useMotion() || jsonFace || debug?.open) return;
  $('card-front').animate([{ borderColor: 'var(--cp-accent)' }, { borderColor: 'var(--cp-border)' }], { duration: 360 });
  animateScene($('diagram'));
}

function updateReplayControls() {
  const available = Boolean(current()?.cadences?.[index]);
  const primary = $('replay-card');
  const slow = $('replay-slow');
  const note = $('replay-timing-note');
  primary.disabled = replayControl === slow;
  slow.hidden = !available;
  slow.disabled = replayControl === primary;
  primary.title = available ? 'Use the timing between draft updates and formation observed by FlipShorts'
      : 'Original timing unavailable. Reveals the card at a steady local pace.';
  note.hidden = available;
  set('replay-card', replayControl === primary ? 'Show full text' : 'Replay streaming');
  set('replay-slow', replayControl === slow ? 'Show full text' : 'Replay slowly');
  $('replay-json').disabled = !displayedJson;
  set('replay-json', replayControl === $('replay-json') ? 'Show full text' : 'Replay JSON');
}

function stopReplay(complete = false) {
  if (!cancelReplay) return;
  cancelReplay();
  cancelReplay = undefined;
  replayControl = undefined;
  $('card').classList.remove('replaying');
  for (const id of ['replay-heading', 'replay-copy']) {
    $(id).hidden = true;
    set(id, '');
  }
  if (jsonFace) set('card-raw', displayedJson);
  updateReplayControls();
  if (complete) animateFormation();
}

function resetCardFace() {
  stopReplay();
  cardFlip?.cancel();
  cardFlip = undefined;
  jsonFace = false;
  rawJson = false;
  displayedJson = '';
  set('card-raw', '');
  syncCardFace();
  $('card-tools').hidden = true;
}

function syncCardFace() {
  $('card-turn').dataset.face = jsonFace ? 'json' : 'reading';
  $('card-front').inert = jsonFace;
  $('card-json').inert = !jsonFace;
  $('flip-card').setAttribute('aria-expanded', String(jsonFace));
}

function updateCardFace(formed) {
  const raw = current()?.raw?.[index];
  $('card-tools').hidden = !formed || !embedded;
  if (!jsonFace) {
    updateReplayControls();
    return;
  }
  const formatted = raw ? formatJsonSource(raw) : undefined;
  const showingRaw = rawJson || formatted === undefined;
  displayedJson = (showingRaw ? raw : formatted) ?? '';
  $('card-json-mode').hidden = formatted === undefined;
  $('card-json-mode').setAttribute('aria-pressed', String(showingRaw));
  $('card-raw').hidden = !raw;
  if (!cancelReplay) set('card-raw', displayedJson);
  set('card-json-note', !raw ? 'Exact source JSON wasn’t captured for this card.'
    : formatted === undefined ? 'Formatting unavailable. Showing original source text.'
      : showingRaw ? rawJsonNote : formattedJsonNote);
  updateReplayControls();
}

function replayCard(control) {
  if (cancelReplay) return stopReplay();
  const snapshot = current();
  const card = snapshot?.deck.cards[index];
  if (!card || (jsonFace && !displayedJson)) return;
  if (jsonFace) {
    set('card-raw', '');
    $('card-raw').scrollTo(0, 0);
  } else {
    $('replay-heading').dir = getComputedStyle($('heading')).direction;
    $('replay-copy').dir = getComputedStyle($('copy')).direction;
    for (const id of ['replay-heading', 'replay-copy']) $(id).hidden = false;
    for (const animation of $('card-front').getAnimations({ subtree: true })) animation.cancel();
    $('card').classList.add('replaying');
  }
  replayControl = control;
  updateReplayControls();
  const draw = ([heading, copy]) => {
    if (jsonFace) {
      const output = $('card-raw');
      const following = output.scrollHeight - output.clientHeight - output.scrollTop < 4;
      output.textContent = heading;
      if (following) output.scrollTop = output.scrollHeight;
    } else {
      set('replay-heading', heading);
      set('replay-copy', copy);
    }
  };
  const finish = () => stopReplay(true);
  const cadence = !jsonFace && control === $('replay-card') && snapshot.cadences?.[index];
  cancelReplay = cadence ? playCadence(card, cadence, draw, finish)
    : playText(jsonFace ? [displayedJson] : [card.heading, card.copy], jsonFace ? 95 : 43, draw, finish);
}

function renderNeighbors(deck, lang) {
  if (!embedded) return;
  const alone = !deck.cards[index - 1] && !deck.cards[index + 1];
  for (const [id, target, edge] of [['earlier-cards', index - 1, 'Start of story'],
    ['later-cards', index + 1, view === 'stream' ? 'Writing the next card…' : view === 'incomplete' ? 'Preview ends here' : 'End of story']]) {
    const group = $(id);
    const card = deck.cards[target];
    group.hidden = alone;
    if (!card) {
      // An empty place keeps both sides the same shape on the first and last card.
      const place = document.createElement('p');
      place.className = 'neighbor-edge';
      place.textContent = edge;
      group.replaceChildren(place);
      continue;
    }
    let button = group.firstElementChild;
    if (Number(button?.dataset.index) !== target) {
      button = document.createElement('button');
      button.type = 'button';
      button.dataset.index = target;
      const number = document.createElement('span');
      number.className = 'neighbor-number';
      number.textContent = `CARD / ${pad(target + 1)}`;
      const title = document.createElement('bdi');
      title.dir = 'auto';
      const thumbnail = document.createElement('span');
      thumbnail.className = 'neighbor-scene';
      thumbnail.setAttribute('aria-hidden', 'true');
      button.append(number, title, thumbnail);
      button.addEventListener('click', () => step(target, true));
      group.replaceChildren(button);
    }
    button.title = card.heading;
    button.setAttribute('aria-label', `Card ${target + 1}: \u2068${card.heading}\u2069`);
    const title = button.querySelector('bdi');
    title.lang = lang;
    title.textContent = card.heading;
    renderScene(button.lastElementChild, card.scene);
  }
}

function showCard(direction = 1, focus = false, animate = false) {
  const { deck } = current();
  const lang = canonicalLanguageTag(deck.languageTag) ?? 'und';
  const strings = view === 'demo' ? locale[lang] : locale.en;
  const formed = deck.cards[index];
  const card = formed ?? request.draft;
  for (const id of ['deck-title', 'heading', 'copy', 'replay-heading', 'replay-copy']) $(id).lang = lang;
  $('kicker').lang = view === 'demo' ? lang : 'en';
  $('card').classList.toggle('writing-card', !formed);
  set('kicker', formed ? `${strings.beat} / ${pad(index + 1)}` : 'Writing card…');
  set('heading', card.heading);
  set('copy', card.copy);
  if (formed) renderVisual($('diagram'), card, $('caption'), lang);
  else $('caption').replaceChildren();
  $('card-cites').hidden = !embedded || !formed;
  $('card-cites').title = articleCites(formed).length ? 'Highlight the cites' : 'No exact source citations verified for this card';
  $('citation-status').hidden = true;
  updateCardFace(formed);
  updatePager(deck);
  if (formed && animate && useMotion() && !jsonFace) {
    animateScene($('diagram'), direction);
    for (const animation of $('copy').getAnimations()) animation.cancel();
    $('copy').animate([{ transform: `translateX(${8 * direction}px)` }, { transform: 'translateX(0)' }], { duration: 280, easing: 'ease-out' });
  }
  if (focus) $('heading').focus({ preventScroll: true });
}

function updatePager(deck) {
  const lang = canonicalLanguageTag(deck.languageTag) ?? 'und';
  const strings = view === 'demo' ? locale[lang] : locale.en;
  const next = deck.cards[index + 1];
  const total = deck.cards.length;
  const streaming = view === 'stream';
  $('cue').replaceChildren();
  const eyebrow = document.createElement('span');
  eyebrow.textContent = next ? strings.next : streaming ? 'IN PROGRESS' : view === 'incomplete' ? 'PREVIEW ENDS HERE' : strings.end;
  eyebrow.lang = view === 'demo' ? lang : 'en';
  const cueText = document.createElement('bdi');
  cueText.dir = 'auto';
  cueText.lang = next || view === 'demo' ? lang : 'en';
  cueText.textContent = next?.heading ?? (streaming ? 'More cards may follow.' : view === 'incomplete' ? 'The summary could not be completed.' : strings.done);
  $('cue').append(eyebrow, cueText);
  set('counter', streaming ? `${total} ${total === 1 ? 'card' : 'cards'} ready` : `${pad(index + 1)} / ${pad(total)}`);
  $('prev').disabled = index === 0;
  $('next').disabled = !next;
  for (const [i, button] of Array.from($('progress').children).entries()) {
    button.classList.toggle('read', i < index);
    if (i === index) button.setAttribute('aria-current', 'step');
    else button.removeAttribute('aria-current');
  }
  $('source').hidden = streaming || view === 'incomplete' || Boolean(next);
  renderNeighbors(deck, lang);
}

function step(target, focus = false) {
  if (view === 'setup' || !current() || target === index || target < 0 || target >= current().deck.cards.length) return;
  const direction = Math.sign(target - index);
  resetCardFace();
  index = target;
  if (view === 'live') live.position = index;
  showCard(direction, focus || document.activeElement?.disabled, true);
  if (document.activeElement?.disabled) $('heading').focus({ preventScroll: true });
}

function refresh() {
  const snapshot = current();
  const setup = view === 'setup';
  $('setup').hidden = !setup;
  $('edition').hidden = setup || !snapshot;
  $('sample-empty').hidden = view !== 'demo' || Boolean(snapshot);
  $('live-actions').hidden = !setup && view !== 'incomplete';
  $('shorts-saved').hidden = view !== 'live';
  set('summarize', view === 'incomplete' ? 'Retry summary with Gemini' : 'Summarize this article with Gemini');
  $('stream-tools').hidden = view !== 'stream';
  shortsNote.show(view === 'stream' || view === 'live' ? [{ text: snapshot?.reasoning, cut: snapshot?.cut }] : [],
    view === 'live' && Boolean(live?.notes));
  $('review').hidden = !embedded || !article;
  $('key-alert').hidden = !embedded || view === 'demo' || hasKey !== false;
  $('back').hidden = !live;
  set('footer-note', embedded ? 'FLIPSHORTS / LIVE ARTICLE READER' : 'SAMPLE / NOT THIS TAB');
  if (!setup && snapshot) {
    set('deck-title', snapshot.deck.title);
    set('edition-type', view === 'demo' ? 'OFFLINE SAMPLE / NO GEMINI' : view === 'stream'
      ? snapshot.simulate ? 'LOCAL SIMULATION / NO GEMINI' : 'PREVIEW / NOT YET VERIFIED'
      : view === 'incomplete' ? 'INCOMPLETE PREVIEW / NOT A VALIDATED DECK' : 'LIVE / GEMINI SUMMARY');
    set('byline', view === 'demo' ? `${languages[snapshot.deck.languageTag]} sample · TechCrunch · Amanda Silberling · Dec 9, 2026`
      : snapshot.simulate ? 'Fictional local test fixture. No article text sent.' : `Based on extracted text from ${new URL(article.source).hostname}`);
    if (!snapshot.simulate) $('source').href = view === 'demo' ? demoSource : article.source;
    renderProgress(snapshot.deck);
    showCard();
    if (view === 'stream') updateDraftTray();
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
      status('error', 'Could not check the Gemini key. Open settings or reopen FlipShorts if the problem continues.');
    }
  }
}

async function send(type, data = {}) {
  const result = await chrome.runtime.sendMessage({ type, ...data });
  if (!result || result.error) {
    throw Object.assign(new Error(result?.error ?? 'FlipShorts did not receive an extension response.'), { kind: result?.kind });
  }
  return result;
}

async function prepare() {
  showMessage($('article-message'), 'progress', 'Finding readable article text in this tab…');
  try {
    const loaded = await send('flipshorts:article');
    article = loaded.article;
    setLanguageOptions(sourceLanguage(loaded.language?.tag));
    if (!loaded.language) {
      $('language-help').append(' Source language could not be detected; English is the fallback.');
    }
    updateOptions();
    set('article-title', article.title);
    set('article-host', new URL(article.source).hostname);
    $('current-article').hidden = false;
    showMessage($('article-message'), 'info', 'Article text is ready to review. Reviewing it sends nothing.');
    $('consent').hidden = false;
    $('review').hidden = false;
    set('preview-count', `${article.text.length.toLocaleString()} article characters, plus title`);
    set('article-preview', `${article.title}\n\n${article.text}`);
    $('summarize').disabled = false;
  } catch (error) {
    setLanguageOptions();
    updateOptions();
    showMessage($('article-message'), error.kind ?? 'error', error.message);
  } finally {
    workflows?.updateArticle();
  }
}

function updateDraftTray() {
  const { deck, draft } = request;
  $('next-draft').hidden = !deck.cards.length;
  set('next-draft-label', deck.cards.length === maxCards ? 'Verifying the preview…' : `Writing card ${deck.cards.length + 1}…`);
  set('next-draft-heading', draft.heading);
  set('next-draft-copy', draft.copy);
}

function previewSnapshot(active, position) {
  return {
    attempt: active.attempt, position, raw: active.raw, cadences: active.cadences,
    deck: { ...active.deck }, language: active.language, tone: active.tone
  };
}

function finishRequest(active, message, deck, previewAttempt, kind = 'error', followUp = undefined) {
  if (request !== active) return;
  const preview = !active.simulate && previewAttempt
    ? previewAttempt === active.attempt && active.deck.cards.length ? previewSnapshot(active, index)
      : active.previousPreview?.attempt === previewAttempt ? active.previousPreview : null
    : null;
  if (!deck) resetCardFace();
  request = undefined;
  active.port.disconnect();
  $('summarize').disabled = !article;
  $('summarize').removeAttribute('aria-busy');
  set('summarize', 'Summarize this article with Gemini');
  $('back').disabled = false;
  for (const id of ['heading', 'copy', 'next-draft-heading', 'next-draft-copy']) set(id, '');
  if (deck) {
    view = 'live';
    index = Math.min(index, deck.cards.length - 1);
    live = { deck, raw: active.raw, cadences: active.cadences, language: active.language, tone: active.tone, reasoning: active.reasoning, cut: active.cut, notes: active.notes, followUp, position: index };
    $('shorts-restored').hidden = true;
  } else if (preview) {
    incomplete = preview;
    view = 'incomplete';
    index = Math.min(preview.position, preview.deck.cards.length - 1);
    kind = 'notice';
    message += ` Showing ${preview.deck.cards.length} ${preview.deck.cards.length === 1 ? 'card' : 'cards'} from attempt ${preview.attempt} as an incomplete preview. This is not a validated deck.`;
  } else if (active.previousIndex !== undefined && live) {
    view = 'live';
    index = active.previousIndex;
  } else {
    view = 'setup';
    index = 0;
    $('progress').replaceChildren();
    $('caption').replaceChildren();
    $('cue').replaceChildren();
  }
  debug.finish(message, deck ? 'detail' : kind);
  const focusing = !deck && Boolean(message) && !concealed && !debug.open && workflows.selected === 'shorts';
  status(kind, active.simulate && message ? `Simulated failure — ${message}` : message, focusing);
  refresh();
  if (concealed) return;
  workflows.shortsEnded();
  if (!deck) {
    refreshKeyStatus();
    if (!debug.open) (message ? $('request-status') : $('summarize')).focus({ preventScroll: false });
    if (focusing) $('request-status').scrollIntoView({ block: 'nearest' });
  } else if (document.activeElement?.closest('[hidden]') || document.activeElement === document.body) {
    $('heading').focus({ preventScroll: true });
  }
}

function updateStream(active, event) {
  if (request !== active || !event || event.id !== active.id) return;
  if (event.type === 'run') {
    active.notes = event.notes === true;
    debug.settings(event);
    return;
  }
  if (event.type === 'attempt') {
    if (event.attempt !== active.attempt + 1 || event.attempt > 2) return;
    if (event.previousPreview === active.attempt && active.deck.cards.length && !active.simulate) {
      active.previousPreview = previewSnapshot(active, index);
    }
    active.attempt = event.attempt;
    debug.beginAttempt(event.attempt);
    resetCardFace();
    active.raw = [];
    active.cadences = [];
    active.cadence = undefined;
    active.deck.cards = [];
    active.draft = { heading: '', copy: '' };
    active.reasoning = '';
    active.cut = false;
    index = 0;
    if (event.attempt === 1) streamStatus('Waiting for Gemini…');
    else streamStatus(event.transient ? 'Retrying the same request after HTTP 503…' : event.truncated
      ? 'Gemini reached its output limit. Retrying once…' : 'The first preview didn’t validate. Retrying once…', 'notice');
    refresh();
    return;
  }
  if (event.attempt !== active.attempt) return;
  if (event.type === 'retry-wait') {
    streamStatus('Gemini is temporarily unavailable (HTTP 503). Waiting briefly before one retry…', 'notice');
    debug.retryWait();
  } else if (event.type === 'request') {
    debug.request(event.attempt, event.body);
  } else if (event.type === 'diagnostic') {
    debug.report(event.attempt, event.report);
  } else if (event.type === 'error') {
    finishRequest(active, event.message, undefined, event.previewAttempt, event.kind === 'cancelled' ? 'cancelled' : 'error');
  } else if (event.type === 'final') {
    if (active.simulate || !active.attempt || deckProblem(event.deck, active.language)) {
      finishRequest(active, 'The final Gemini edition could not be verified. Try summarizing again.');
    } else finishRequest(active, '', event.deck, undefined, 'detail', event.followUp);
  } else if (event.type === 'reasoning' && active.notes && typeof event.text === 'string' && event.text.length <= summaryLimit) {
    active.reasoning = event.text;
    active.cut = event.cut === true;
    shortsNote.show([active].map(({ reasoning: text, cut }) => ({ text, cut })));
    debug.thinking(event.attempt, event);
  } else if (event.index === active.deck.cards.length && event.index < maxCards) {
    if (event.type === 'draft' && Object.hasOwn(draftLimits, event.field) && typeof event.text === 'string' &&
        event.text.length <= draftLimits[event.field] && !invalidCardText.test(event.text)) {
      active.draft[event.field] = event.text;
      if (!active.simulate) {
        const now = performance.now();
        (active.cadence ??= recordCadence(now)).observe(active.draft, now);
      }
      if (!active.deck.cards.length) set(event.field, event.text);
      streamStatus('Writing a preview. Cards are verified at the end.');
      updateDraftTray();
    } else if (event.type === 'card' && validCard(event.card)) {
      const first = !active.deck.cards.length;
      active.deck.cards.push(event.card);
      if (typeof event.raw === 'string' && event.raw.length <= answerLimit) active.raw[event.index] = event.raw;
      active.cadences[event.index] = active.cadence?.finish(active.draft, event.card, performance.now());
      active.cadence = undefined;
      active.draft = { heading: '', copy: '' };
      streamStatus('Cards are available to preview while Gemini finishes.');
      renderProgress(active.deck);
      if (first) {
        showCard();
        animateFormation();
      } else updatePager(active.deck);
      updateDraftTray();
    }
  }
}

function runSummary(event, simulate = false) {
  if (!event.isTrusted || concealed || request || (!simulate && (!['setup', 'incomplete', 'live'].includes(view) || !article))) return;
  const preference = simulate ? { language: 'en', tone: 'auto' } : selected();
  if (!preference.language) {
    status('error', languageError);
    $('options').open = true;
    $('language').focus();
    return;
  }
  let port;
  debug.start(simulate);
  try {
    port = chrome.runtime.connect({ name: 'flipshorts:stream' });
  } catch {
    const message = 'Could not connect to FlipShorts. Reopen the reader and try again.';
    debug.finish(message, 'error');
    status('error', message);
    return;
  }
  resetCardFace();
  incomplete = undefined;
  const active = {
    ...preference, port, id: crypto.randomUUID(), attempt: 0, simulate,
    previousIndex: live?.position,
    notes: false, reasoning: '',
    draft: { heading: '', copy: '' }, raw: [], cadences: [],
    deck: { title: simulate ? 'Simulate validation failure' : article.title,
      languageTag: canonicalLanguageTag(preference.language) ?? 'und', theme: 'field', cards: [] }
  };
  request = active;
  view = 'stream';
  index = 0;
  $('summarize').disabled = true;
  $('summarize').setAttribute('aria-busy', 'true');
  set('summarize', 'Summarizing this article…');
  $('back').disabled = true;
  status();
  streamStatus(simulate ? 'Running local simulation…' : hasKey === false ? 'Checking Gemini settings…' : 'Connecting to Gemini…');
  refresh();
  $('reader-body').scrollTop = 0;
  if (!debug.open) $('heading').focus({ preventScroll: true });
  port.onMessage.addListener((message) => updateStream(active, message));
  port.onDisconnect.addListener(() => finishRequest(active, 'The summary connection closed early. Try summarizing again.'));
  try {
    port.postMessage({ type: 'start', id: active.id, article: simulate ? undefined : article,
      ...preference, simulate });
  } catch {
    finishRequest(active, 'Could not start the summary. Reopen the reader and try again.');
  }
}

function cancelSummary(event) {
  if (!event.isTrusted || !request) return;
  try { request.port.postMessage({ type: 'cancel', id: request.id }); }
  catch { finishRequest(request, 'The summary connection closed early. No preview was kept.'); }
}
$('cancel-summary').addEventListener('click', cancelSummary);
$('cancel-debug').addEventListener('click', cancelSummary);
$('prev').addEventListener('click', () => step(index - 1));
$('next').addEventListener('click', () => step(index + 1));
$('replay').addEventListener('click', () => { if (useMotion()) animateScene($('diagram')); });
$('card-cites').addEventListener('click', (event) => {
  if (!event.isTrusted) return;
  const card = current()?.deck.cards[index];
  const cites = articleCites(card);
  const report = (kind, message) => {
    if (current()?.deck.cards[index] !== card) return;
    showMessage($('citation-status'), kind, message);
    $('citation-status').hidden = false;
  };
  if (cites.length) highlight('article', cites, article, report);
  else report('notice', 'No exact source citations were verified for this card.');
});
$('replay-card').addEventListener('click', (event) => replayCard(event.currentTarget));
$('replay-slow').addEventListener('click', (event) => replayCard(event.currentTarget));
$('replay-json').addEventListener('click', (event) => replayCard(event.currentTarget));
function flipCard() {
  const turn = $('card-turn');
  const motion = useMotion();
  const transform = (isBack) => `perspective(1200px) rotateY(${isBack ? 180 : 0}deg)`;
  const from = motion && cardFlip?.playState === 'running' ? getComputedStyle(turn).transform : transform(jsonFace);
  stopReplay();
  cardFlip?.cancel();
  jsonFace = !jsonFace;
  syncCardFace();
  updateCardFace(current()?.deck.cards[index]);
  if (jsonFace) $('card-raw').scrollTo(0, 0);
  (jsonFace ? $('flip-back') : $('flip-card')).focus({ preventScroll: true });
  if (!motion) {
    cardFlip = undefined;
    if (!jsonFace) set('card-raw', '');
    return;
  }
  const flip = turn.animate([{ transform: from }, { transform: transform(jsonFace) }],
    { id: 'card-flip', duration: 360, easing: 'ease-in-out' });
  cardFlip = flip;
  flip.finished.then(clearFlip, clearFlip);
  function clearFlip() {
    if (cardFlip !== flip) return;
    cardFlip = undefined;
    if (!jsonFace) set('card-raw', '');
  }
}
$('flip-card').addEventListener('click', flipCard);
$('flip-back').addEventListener('click', flipCard);
$('card-json-mode').addEventListener('click', () => {
  stopReplay();
  rawJson = !rawJson;
  updateCardFace(current()?.deck.cards[index]);
  $('card-raw').scrollTo(0, 0);
});
$('motion').addEventListener('click', () => { showMotion = !showMotion; updateMotion(); });
reduce.addEventListener('change', updateMotion);
$('style').addEventListener('change', updateStyle);
$('tone').addEventListener('change', updateOptions);
languagePreset.addEventListener('change', () => {
  languageChosen = true;
  $('custom-language').hidden = languagePreset.value !== 'custom';
  updateOptions();
});
customLanguage.addEventListener('input', updateOptions);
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
$('summarize').addEventListener('click', runSummary);
$('regenerate').addEventListener('click', runSummary);
let settingsOpener;
function showSettings(show, returnFocus = false, opener = $('gear')) {
  const panel = $('inline-settings');
  const slot = $('settings-frame-slot');
  for (const control of document.querySelectorAll('[aria-controls="inline-settings"]')) {
    control.setAttribute('aria-expanded', String(show));
  }
  if (show) {
    if (panel.open) return;
    settingsOpener = opener;
    showTransparency(false);
    panel.hidden = false;
    panel.show();
    $('settings-close').focus({ preventScroll: true });
    const frame = document.createElement('iframe');
    frame.title = 'Gemini and TinyFish settings';
    frame.className = 'inline-settings-frame';
    frame.src = chrome.runtime.getURL('settings.html?inline') + location.hash;
    frame.referrerPolicy = 'no-referrer';
    slot.replaceChildren(frame);
  } else {
    panel.close();
    panel.hidden = true;
    slot.replaceChildren();
    if (returnFocus) (settingsOpener?.getClientRects().length ? settingsOpener : $('gear')).focus({ preventScroll: true });
    settingsOpener = undefined;
  }
}

function enableSettings() {
  const toggle = (event) => showSettings($('inline-settings').hidden, true, event.currentTarget);
  $('settings-link').addEventListener('click', toggle);
  $('gear').addEventListener('click', toggle);
  $('settings-close').addEventListener('click', () => showSettings(false, true));
  document.addEventListener('pointerdown', (event) => {
    if (!$('inline-settings').hidden && !event.target.closest('#inline-settings, [aria-controls="inline-settings"]')) showSettings(false);
  });
  const optionsUrl = chrome.runtime.getURL('settings.html');
  const inlineUrl = `${optionsUrl}?inline${location.hash}`;
  const tabId = Number(location.hash.slice(1).split(':')[0]);
  chrome.runtime.onMessage.addListener((message, sender, reply) => {
    if (!['flipshorts:settings-saved', 'flipshorts:key-cleared', 'flipshorts:settings-closed'].includes(message?.type) ||
        sender.id !== chrome.runtime.id || sender.origin !== `chrome-extension://${chrome.runtime.id}`) return;
    const fromInline = sender.url === inlineUrl && sender.tab?.id === tabId && sender.frameId > 0;
    if (!fromInline && !(sender.url === optionsUrl && sender.frameId === 0)) return;
    if (fromInline && message.type === 'flipshorts:settings-closed') showSettings(false, true);
    if (message.type === 'flipshorts:settings-saved') workflows.settingsSaved();
    refreshKeyStatus();
    reply();
  });
}
$('back').addEventListener('click', () => {
  resetCardFace();
  incomplete = undefined;
  view = 'live';
  index = live.position;
  status();
  refresh();
  $('heading').focus();
});
function suspendReader() {
  if (concealed) return;
  concealed = true;
  if (request) finishRequest(request, 'Summary canceled when the reader closed.', undefined, undefined, 'cancelled');
  if (view === 'incomplete') {
    incomplete = undefined;
    view = live ? 'live' : 'setup';
    index = live?.position ?? 0;
    resetCardFace();
    status();
    refresh();
  }
  stopReplay();
  for (const animation of $('app').getAnimations({ subtree: true })) {
    // The loading placeholder loops, and an endless animation cannot be finished.
    if (Number.isFinite(animation.effect.getComputedTiming().endTime)) animation.finish();
  }
  $('citation-status').hidden = true;
  workflows.suspend();
  showSettings(false);
  showTransparency(false);
}
function close(event) {
  if (!embedded || !event.isTrusted) return;
  suspendReader();
  window.parent.postMessage('flipshorts:close', '*');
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
    else close(event);
    return;
  }
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey ||
      event.shiftKey || debug?.open || (workflows && workflows.selected !== 'shorts') || view === 'setup' ||
      event.target.closest('input, select, textarea, summary, pre, [contenteditable]')) return;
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
  $('debug-toggle').hidden = false;
  enableGrip();
  enableTransparency();
  enableSettings();
  workflows = startWorkflowView({
    article: () => article, motion: useMotion, openSettings: (event) => showSettings(true, false, event.currentTarget), highlight, debug,
    shorts: { running: () => Boolean(request && !request.simulate), followUp: () => live?.followUp }
  });
  window.addEventListener('message', (event) => {
    if (event.source !== window.parent || event.data?.launch !== location.hash) return;
    if (event.data.type === 'flipshorts:conceal') suspendReader();
    if (event.data.type === 'flipshorts:restore' && concealed) {
      concealed = false;
      $('shorts-restored').hidden = !live;
      workflows.restore();
      $(debug.open ? 'debug-panel' : 'reader-body').focus({ preventScroll: true });
    }
  });
  refresh();
  window.parent.postMessage('flipshorts:ready', '*');
  refreshKeyStatus();
  window.addEventListener('focus', refreshKeyStatus);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshKeyStatus(); });
  prepare();
} else {
  $('notice').hidden = false;
  showMessage($('notice'), 'info', !extension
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

import { historyText, searchHistory, testResults, testsText } from './checks.js';
import { add, seconds, showMessage, showStart } from './messages.js';
import { createNote } from './notes.js';
import { createQuestions, topicOrigins } from './questions.js';
import { addUsage, createSteps, legend, notesOff, runText, timesLine } from './steps.js';
import { createTests } from './tests-view.js';
import { showTopic } from './topic.js';
import { publicSource } from './tinysearch.js';

function button(parent, text, action, className = '') {
  const control = add(parent, 'button', text, className);
  control.type = 'button';
  control.addEventListener('click', action);
  return control;
}

export function citationButton(control) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  path.setAttribute('d', 'm6 12 6 6 8-8-6-6zM10 16l-4 4H3l3-3m5-9 5 5M3 21h16');
  svg.append(path);
  control.append(svg);
  control.setAttribute('aria-label', 'Highlight the cites');
  control.title = 'Highlight the cites';
  return control;
}

function dateLabel(date) {
  return new Intl.DateTimeFormat('en', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' })
    .format(new Date(`${date}T00:00:00Z`));
}

export function renderWorkflow(target, kind, result, highlight) {
  target.replaceChildren();
  const timeline = kind === 'catchup';
  if (!result.cards.length) return;
  const jumps = add(target, 'nav', '', 'workflow-jumps');
  jumps.setAttribute('aria-label', 'Jump to a card');
  jumps.hidden = result.cards.length < 3;
  const list = add(target, 'ol', '', timeline ? 'workflow-timeline' : 'workflow-cards');
  if (timeline) {
    const origin = add(list, 'li', '', 'workflow-origin');
    add(origin, 'span', `ORIGINAL ARTICLE · ${dateLabel(result.published)}`, 'workflow-tag');
    add(origin, 'p', result.title);
  }
  for (const [i, card] of result.cards.entries()) {
    const item = add(list, 'li', '', 'workflow-card');
    if (card.id) item.dataset.card = card.id;
    const meta = add(item, 'div', '', 'workflow-meta');
    const number = String(i + 1).padStart(2, '0');
    add(meta, 'span', timeline
      ? `${number} · ${card.about ? `ADDED ${dateLabel(card.sourceDate)}, ABOUT ${card.about}` : card.eventDate ? `EVENT ${dateLabel(card.eventDate)}` : `REPORTED ${dateLabel(card.sourceDate)}`}`
      : `${number} · ${card.ids.length} ${card.ids.length === 1 ? 'COMMENT' : 'COMMENTS'}`, 'workflow-tag');
    if (card.story) {
      const label = add(meta, 'span', card.story === 'same' ? 'Same story' : 'Related', 'story-tag');
      label.dataset.story = card.story;
    }
    if (card.added === 'late') add(meta, 'span', 'New', 'new-tag');
    const cites = timeline ? [] : card.citations ?? [];
    const onPage = cites.filter(({ url }) => !url);
    const linked = cites.filter(({ url }) => url && URL.canParse(url) && /^https?:$/.test(new URL(url).protocol));
    if (!timeline && (onPage.length || !linked.length)) {
      citationButton(button(meta, '', (event) => {
        if (event.isTrusted) highlight(onPage, linked.length);
      }, 'icon'));
    }
    const title = add(item, 'h2', card.heading);
    title.tabIndex = -1;
    title.dir = 'auto';
    // A quoted card holds nothing but the source's title and what it says itself. Sometimes the title is all there is.
    if (card.copy) add(card.quoted ? add(item, 'blockquote', '', 'source-quote') : item, 'p', card.quoted ? `“${card.copy}”` : card.copy).dir = 'auto';
    if (card.quoted) add(item, 'p', card.headline ? 'The source’s own headline' : 'In the source’s own words', 'hint source-quote-note');
    if (timeline) {
      // Other sources on the same event follow the one the card was written from.
      for (const [n, { title: name, url }] of [{ title: '', url: card.url }, ...card.also ?? []].entries()) {
        const source = publicSource(url);
        if (!source) continue;
        if (n) add(item, 'span', ' · ', 'hint');
        const link = add(item, 'a', n ? 'Another source ↗' : 'Read source ↗', 'source-link');
        if (name) link.title = name;
        link.href = source.href;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
      }
      add(item, 'span', ` · Source published: ${dateLabel(card.sourceDate)}${card.added ? { search: ' · Found by an extra search', late: ' · Added later' }[card.added] ?? ' · Added after the review' : ''}`, 'hint');
      const answers = (result.record?.questions ?? []).filter(({ answeredBy }) => answeredBy === card.id);
      if (answers.length) add(item, 'p', `About: ${answers.map(({ question }) => question).join(' ')}`, 'card-answers').dir = 'auto';
    }
    if (linked.length) {
      // These comments are not in this document, so they are linked rather than highlighted.
      const sources = add(item, 'p', 'Cited on the comments page:', 'hint workflow-elsewhere');
      for (const { id, url } of linked) {
        const link = add(sources, 'a', `${id} ↗`);
        link.href = url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.setAttribute('aria-label', `Open cited comment ${id} in a new tab`);
      }
    }
    if (!jumps.hidden) button(jumps, `${number} ${card.keyword}`, () => {
      title.focus({ preventScroll: true });
      item.scrollIntoView({ block: 'nearest' });
    }).dataset.jump = card.id ?? '';
  }
}

const descriptions = {
  catchup: {
    title: 'What happened next?',
    help: 'Gemini works out what this article is about and writes the questions a reader would ask next. When you select Search, TinyFish searches the web for anything new about the story, for the latest news about its main names and for the first questions. Gemini writes a timeline from the dated results, and a separate review checks it and says which card is closest to each question.',
    action: 'Search with TinyFish',
    disclosure: 'Opening this tab sends the article text to Google Gemini, unless Shorts please! already did. A second, small request then sends its title, date, theme, names and main facts to get the questions. Reader comments below the article are left out if FlipShorts recognizes them. TinyFish gets only searches, dates and, for the latest news, sites to leave out, when you select Search, and then the addresses of the results it should open. Parts of those pages go to Gemini. You can turn off reading pages in Settings. A page or search that fails for a moment is asked for up to twice more in the background, and a Gemini step that fails once more. If questions were not searched yet or are still open, up to 3 more searches follow. They go to TinyFish after 7 seconds unless you pause or skip, or at once if you turned that on in Settings. Each service uses its own key and may charge separately.'
  },
  comments: {
    title: 'What are readers saying?',
    help: 'See distinct views from this discussion. When you summarize, FlipShorts tries supported same-page buttons and the article’s own comments page to find more.',
    action: 'Summarize comments',
    disclosure: 'Only use public discussions. Readable comment text goes to Gemini; cross-origin embeds and hidden comments are not included. This is not a poll.'
  }
};

const didNotFinish = ({ failedSearches }) => failedSearches ? ` ${failedSearches.length} ${failedSearches.length === 1 ? 'search' : 'searches'} did not finish: ${failedSearches.join('; ')}.` : '';
const activityOrder = ['date', 'search', 'evidence', 'pages', 'write', 'review', 'gap', 'morepages', 'read', 'more', 'recheck', 'later', 'laststep', 'latepages', 'late', 'latecheck'];
const answeredText = (questions) => questions.length ? ` ${questions.filter(({ answeredBy }) => answeredBy !== 'unanswered').length} of ${questions.length} ${questions.length === 1 ? 'question' : 'questions'} linked to a card.` : '';
const pagesText = (count) => `${count} source ${count === 1 ? 'page' : 'pages'}`;
const cardsText = (count) => `${count} ${count === 1 ? 'card' : 'cards'}`;
const searchesText = (count) => `${count} ${count === 1 ? 'search' : 'searches'}`;
// The one line above the cards while something is still being tried in the background.
const stillText = ({ sources, searches }) => sources ? `Still checking ${sources} ${sources === 1 ? 'source' : 'sources'}${searches ? ` and ${searchesText(searches)}` : ''}…` : searches ? `Still running ${searchesText(searches)}…` : 'Still checking these cards…';
const checkingText = 'Checking these cards…';

function activityText({ stage, data }) {
  switch (stage) {
    case 'date-start': return 'FlipShorts · Checking the original publication date…';
    case 'date-done': return `FlipShorts · Looking for updates from ${data.output.earliestInclusive} through ${data.output.latestInclusive}.`;
    case 'search-start': return 'TinyFish · Searching the web for dated sources…';
    case 'search-done': return `TinyFish · Web search finished: ${data.output.count} usable dated ${data.output.count === 1 ? 'source' : 'sources'} from ${data.output.searches} ${data.output.searches === 1 ? 'search' : 'searches'}.${didNotFinish(data.output)}`;
    case 'search-error': return 'TinyFish · Web search did not finish.';
    case 'evidence-start': return 'FlipShorts · Checking source dates and references…';
    case 'evidence-done': return `FlipShorts · Checked ${data.output.selected.length} selected ${data.output.selected.length === 1 ? 'source' : 'sources'}.`;
    case 'pages-start':
    case 'latepages-start':
    case 'morepages-start': return `TinyFish · Reading ${pagesText(data.count)}…`;
    case 'pages-done':
    case 'latepages-done':
    case 'morepages-done': return data.read === data.of ? `TinyFish · Read ${pagesText(data.read)}.` : `TinyFish · Read ${data.read} of ${pagesText(data.of)}. For the rest, the search results are used.`;
    case 'write-start': return 'Gemini · Writing the timeline from the checked sources…';
    case 'write-done': return `FlipShorts · Validated ${data.retainedCards} timeline ${data.retainedCards === 1 ? 'card' : 'cards'}.`;
    case 'review-start': return 'Reviewer · Checking the cards against their sources and the questions…';
    case 'review-done': return `Reviewer · Checked ${cardsText(data.checked.length)}.${answeredText(data.questions)}${data.unusedSourcesToUse.length ? ` ${data.unusedSourcesToUse.length} ${data.unusedSourcesToUse.length === 1 ? 'result' : 'results'} already found should get a card.` : ''}`;
    case 'review-error': return `Reviewer · Did not finish. ${data.message}`;
    case 'gap-wait': return `FlipShorts · Waiting for you before running ${data.searches.length} extra ${data.searches.length === 1 ? 'search' : 'searches'}.`;
    case 'gap-start': return `TinyFish · Running ${data.searches.length} extra ${data.searches.length === 1 ? 'search' : 'searches'} (${{ countdown: 'the 7 seconds passed', button: 'you selected Search now', setting: 'without asking, as set in Settings' }[data.how]})…`;
    case 'gap-done': return `TinyFish · Extra searches finished: ${data.count} new ${data.count === 1 ? 'source' : 'sources'}.${didNotFinish(data)}`;
    case 'gap-error': return `TinyFish · Extra searches did not finish. ${data.message}`;
    case 'read-start': return 'Gemini · Reading the review…';
    case 'read-done': return `Gemini · Read the review. ${data.output.sourcesToUse.length} ${data.output.sourcesToUse.length === 1 ? 'source needs' : 'sources need'} a card.`;
    case 'more-error': return `Gemini · Did not add more cards. ${data.message}`;
    case 'more-start': return 'Gemini · Writing cards for these sources only…';
    case 'more-done': return `FlipShorts · Added ${cardsText(data.retainedCards)}.`;
    case 'recheck-start': return data.cards ? 'Reviewer · Checking the new cards…' : 'Reviewer · Looking for what is still missing…';
    case 'recheck-done': return `Reviewer · Checked ${cardsText(data.checked.length)}. ${data.stillUnanswered.length} ${data.stillUnanswered.length === 1 ? 'question' : 'questions'} without a card.${data.importantWithoutCard?.some(({ card }) => card) ? ` Added ${cardsText(data.importantWithoutCard.filter(({ card }) => card).length)} for results that had none.` : ''}`;
    case 'recheck-error': return `Reviewer · Did not finish checking the new cards. ${data.message}`;
    case 'later-start': return `TinyFish · Trying ${data.pages ? pagesText(data.pages) : searchesText(data.searches)} again in the background, with more time…`;
    case 'later-done': return `TinyFish · Later tries: ${[data.pages && `${data.pages.loaded} of ${pagesText(data.pages.of)} loaded`, data.searches && `${data.searches.loaded} of ${searchesText(data.searches.of)} finished`].filter(Boolean).join(', ')}.`;
    case 'laststep-start': return `Gemini · Trying the step that failed once more in ${data.seconds} seconds…`;
    case 'laststep-done': return 'Gemini · Tried the step that failed once more.';
    case 'late-skip': return `FlipShorts · Left out ${data.skipped.length} late ${data.skipped.length === 1 ? 'source' : 'sources'} that would add nothing.`;
    case 'late-start': return 'Gemini · Writing cards for sources that arrived later…';
    case 'late-done': return `FlipShorts · ${data.retainedCards ? `Wrote ${cardsText(data.retainedCards)}` : 'No more cards'} for them.`;
    case 'latecheck-start': return 'Reviewer · Checking them…';
    case 'latecheck-done': return `Reviewer · Checked ${cardsText(data.checked.length)}.`;
    case 'latecheck-error': return `FlipShorts · Added no more cards. ${data.message}`;
    default: return '';
  }
}

const retryText = ({ reason, retryInSeconds, attempt, of }) => reason === 'unusable' ? 'Gemini’s answer could not be used. Asking once more and saying what was wrong…' : `${{ network_or_interruption: 'The connection to Gemini was lost.', interrupted: 'Gemini stopped in the middle of its answer.' }[reason] ?? 'Gemini is busy.'} Trying again in ${
  retryInSeconds} ${retryInSeconds === 1 ? 'second' : 'seconds'}, attempt ${attempt + 1} of ${of}.`;
const tabNames = { shorts: 'Shorts please!', catchup: 'Catch me up since...', comments: 'Kya bolti public?' };

export function startWorkflowView({ article, highlight, openSettings, motion, debug: debugView, shorts }) {
  const get = (id) => document.getElementById(id);
  const tabs = get('reader-tabs');
  tabs.hidden = false;
  const buttons = [...tabs.querySelectorAll('button')];
  const debug = get('workflow-debug');
  let selected = 'shorts';
  let port;
  let replay;
  let dateNote;
  const scroll = {};
  const views = {};

  function stopReplay() {
    if (!replay) return;
    clearTimeout(replay.timer);
    const { view } = replay;
    replay.entry?.removeAttribute('aria-current');
    view.play.textContent = 'Replay recorded workflow';
    view.debugReplay.textContent = 'Replay recorded workflow';
    if (view.activity) {
      clearActivity(view);
      for (const event of view.trace.events) present(view, event, false);
    }
    view.preview.hidden = true;
    replay = undefined;
    showNote(view);
    showFinal(view);
  }
  function setStatus(view, kind, text, options) {
    showMessage(view.status, kind, text, options);
    // What the reader came for leads: how much is new.
    const [, count, rest] = view.editor && kind === 'detail' ? /^(\d+ updates?)( .*)$/s.exec(text) ?? [] : [];
    if (count) {
      view.status.textContent = '';
      add(view.status, 'strong', count, 'update-count');
      add(view.status, 'span', rest);
    }
    showMessage(view.debugStatus, kind, text);
  }
  // What the run is doing now. A retry replaces it for a moment.
  function progress(view, text) {
    view.progress = text;
    showMessage(view.status, 'progress', text);
  }
  // How the run ended. After a failure that can be repeated, the box says what each button does.
  function showFinal(view, options) {
    setStatus(view, view.final.kind, view.final.text, options);
    view.offered = undefined;
    offer(view);
  }
  // Try again belongs to the searches that ran. Once the reader changes one, only a new run fits.
  function offer(view) {
    if (!view.retry || view.cancelRun || replay?.view === view) return;
    const same = !view.editor || view.editor.signature === view.retry.searches;
    if (view.offered === same) return;
    view.offered = same;
    view.status.querySelector('.try-again')?.remove();
    const box = add(view.status, 'span', '', 'try-again');
    const again = view.start.textContent;
    if (same) button(box, 'Try again', (event) => { if (event.isTrusted) tryAgain(view); });
    add(box, 'span', same ? `Try again continues from the step that failed and keeps ${view.editor ? 'what was already found' : 'the comments already read'}. ${again} starts over.`
      : `You changed a search, so only a new run is possible. ${again} starts over.`);
  }
  function tryAgain(view) {
    if (!view.retry) return;
    if (port) {
      say(view, 'notice', 'Another workflow is running. Wait for it to finish, then select Try again.');
      return;
    }
    say(view);
    follow(view, { kind: view.kind, ticket: view.retry.ticket, again: true }, view.retry);
    // The button is gone, so keyboard focus moves to the line that says what happens now.
    view.status.tabIndex = -1;
    view.status.focus({ preventScroll: true });
  }
  // Passing messages get their own line, so the result of the run stays in the tab and in Debug.
  function say(view, kind = 'info', text = '') {
    showMessage(view.brief, kind, text);
    view.brief.hidden = !text;
    if (text) view.brief.scrollIntoView({ block: 'nearest' });
  }
  // The note belongs to the cards on screen, so a rerun does not replace it until its own cards arrive.
  function showNote(view) {
    const { notes, missing } = view.savedNote ?? view;
    view.note.show(notes, missing);
  }
  function clearActivity(view) {
    if (!view.activity) return;
    view.steps.replaceChildren();
    view.activity.hidden = true;
    view.requestFocus.hidden = true;
    view.requestFocus.textContent = '';
    view.sentSearches = [];
  }
  function present(view, event, showDraft = true) {
    if (event.stage === 'reasoning' && replay?.view === view) {
      replay.notes.push({ turn: event.data.turn, text: event.data.summary, cut: event.data.cut });
      view.note.show(replay.notes);
    }
    if (view.activity) {
      if (showDraft && view.activity.hidden) view.activity.open = true;
      const text = activityText(event);
      if (text) {
        const step = event.stage.split('-')[0];
        let entry = view.steps.querySelector(`[data-step="${step}"]`);
        if (!entry) {
          entry = add(view.steps, 'li');
          entry.dataset.step = step;
          const later = [...view.steps.children].find((other) => activityOrder.indexOf(other.dataset.step) > activityOrder.indexOf(step));
          if (later) later.before(entry);
        }
        entry.toggleAttribute('data-pending', event.stage.endsWith('-start'));
        entry.textContent = text;
        view.activity.hidden = false;
      }
      if (event.stage === 'outcome') {
        for (const pending of view.steps.querySelectorAll('[data-pending]')) {
          pending.removeAttribute('data-pending');
          pending.append(' (Stopped before completion.)');
        }
      }
      if (event.stage === 'search-request') {
        view.sentSearches.push(event.data.topic);
        view.requestFocus.textContent = `Searches sent to TinyFish: ${view.sentSearches.join('; ')}`;
        view.requestFocus.hidden = false;
      }
      if (showDraft && event.stage === 'draft' && event.data.draft) {
        const { number, heading, copy } = event.data.draft;
        view.draftLabel.textContent = `Gemini · Live draft card ${number} (unverified)`;
        view.draftHeading.textContent = heading ?? '';
        view.draftCopy.textContent = copy ?? '';
        view.preview.hidden = false;
        view.activity.hidden = false;
      }
    } else if (showDraft && event.stage === 'draft') {
      view.preview.hidden = false;
      view.preview.textContent = event.data.text.slice(-1800);
    }
  }
  function trace(view, event) {
    view.trace.add(event);
    if (event.kind === 'model') view.called = true;
    if (event.stage === 'reasoning') {
      view.notes.push({ turn: event.data.turn, text: event.data.summary, cut: event.data.cut });
      showNote(view);
    }
    present(view, event);
    // The same call starts over, so its unfinished draft goes.
    if (event.stage === 'retry') view.preview.hidden = true;
  }
  function play(view, diagnostic = false) {
    if (replay) {
      stopReplay();
      return;
    }
    const recorded = !diagnostic && !view.restored.hidden ? view.savedRecords : view.trace.events;
    // The theme call happened before the run, so it is not part of the replay.
    const original = recorded.filter(({ early }) => !early);
    if (!original.length || port) return;
    if (!motion()) {
      say(view, 'info', 'Motion is off, so there is nothing to replay. The recorded steps are in Debug.');
      return;
    }
    say(view);
    view.play.textContent = 'Stop replay';
    view.debugReplay.textContent = 'Stop replay';
    clearActivity(view);
    view.preview.hidden = true;
    view.note.show();
    const running = { view, notes: [] };
    replay = running;
    let i = 0;
    const tick = () => {
      if (replay !== running) return;
      const item = original[i];
      running.entry?.removeAttribute('aria-current');
      running.entry = recorded === view.trace.events ? view.trace.entryFor(item) : undefined;
      i++;
      running.entry?.setAttribute('aria-current', 'step');
      if (running.entry?.isConnected && !get('debug-panel').hidden) running.entry.scrollIntoView({ block: 'nearest' });
      const timerLabel = `Replay · +${seconds(item.ms)} · ${item.label}`;
      if (view.activity) {
        showMessage(view.status, 'progress', item.stage === 'outcome' ? `Replay ended · ${item.data.message}` : 'Replaying recorded steps. No new requests.');
        showMessage(view.debugStatus, 'progress', timerLabel);
      } else setStatus(view, 'progress', timerLabel);
      present(view, item);
      if (i < original.length) running.timer = setTimeout(tick, Math.min(1400, Math.max(12, original[i].ms - item.ms)));
      else running.timer = setTimeout(stopReplay, 650);
    };
    tick();
  }
  function select(kind) {
    if (get('app').dataset.readerTab === kind) return;
    if (selected !== kind) {
      stopReplay();
      if (!debugView.open) leaving();
      scroll[selected] = debugView.readerScroll;
    }
    debugView.showTab(tabNames[kind]);
    selected = kind;
    get('app').dataset.readerTab = kind;
    for (const control of buttons) {
      const active = control.dataset.tab === kind;
      control.tabIndex = active ? 0 : -1;
      control.setAttribute('aria-selected', String(active));
      get(control.getAttribute('aria-controls')).hidden = !active;
    }
    get('shorts-debug').hidden = kind !== 'shorts';
    debug.hidden = kind === 'shorts';
    if (views[kind]) debug.replaceChildren(views[kind].debug);
    debugView.showTab(tabNames[kind]);
    debugView.readerScroll = scroll[kind] ?? 0;
    if (!debugView.open) returned();
    if (kind === 'catchup') suggest();
  }
  for (const control of buttons) control.addEventListener('click', () => select(control.dataset.tab));
  tabs.addEventListener('keydown', (event) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const current = buttons.findIndex((control) => control.dataset.tab === selected);
    const index = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1
      : (current + (event.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length;
    select(buttons[index].dataset.tab);
    buttons[index].focus();
  });
  for (const [kind, labels] of Object.entries(descriptions)) {
    const panel = get(`${kind}-panel`);
    const head = add(panel, 'header', '', 'workflow-head');
    add(head, 'p', kind === 'catchup' ? 'FOLLOW-UP / PUBLIC SOURCES' : 'DISCUSSION / THIS PAGE', 'eyebrow');
    add(head, 'h1', labels.title);
    const intro = add(head, 'p', labels.help, 'hint');
    let editor;
    if (kind === 'catchup') {
      dateNote = add(head, 'p', 'Finding the original publication date…', 'hint');
      dateNote.id = 'catchup-original-date';
    }
    const status = document.createElement('p');
    status.className = 'workflow-status';
    status.id = `${kind}-status`;
    status.setAttribute('role', 'status');
    // How long it took, right below the result. It is not read out with it.
    const resultTimes = document.createElement('p');
    resultTimes.className = 'hint result-times';
    const brief = document.createElement('p');
    brief.className = 'workflow-brief';
    brief.id = `${kind}-brief`;
    brief.setAttribute('role', 'status');
    brief.hidden = true;
    if (kind === 'catchup') {
      // The result comes first, right below the date.
      panel.append(status, resultTimes, brief);
      editor = createQuestions(panel, { describedBy: `${dateNote.id} ${kind}-status`, retry: () => suggest(true), jump: (id) => {
        const card = views.catchup.results.querySelector(`[data-card="${CSS.escape(id)}"]`);
        card?.querySelector('h2').focus({ preventScroll: true });
        card?.scrollIntoView({ block: 'nearest' });
      }, approve: resume, skip: () => views.catchup.waiting?.unused || views.catchup.waiting?.more ? resume([], 'skipped') : decline(),
      shift: (change) => glide(views.catchup, change),
      hold() {
        if (views.catchup.waiting?.more) chrome.runtime.sendMessage({ type: 'flipshorts:hold-tries' }).catch(() => { /* Without the worker nothing is tried again. */ });
      },
      watching: () => selected === 'catchup' && !debugView.open && document.visibilityState === 'visible' && get('inline-settings').hidden });
    }
    const controls = add(panel, 'div', '', 'workflow-controls');
    const saved = add(controls, 'div', '', 'page-result-status');
    saved.hidden = true;
    saved.setAttribute('aria-live', 'polite');
    add(saved, 'span', 'Saved for this page', 'saved-badge');
    const restored = add(saved, 'span', 'Restored without new requests.', 'hint');
    restored.hidden = true;
    const start = button(controls, labels.action, (event) => {
      if (event.isTrusted) run(kind);
    }, 'primary');
    start.id = `${kind}-start`;
    const cancel = button(controls, 'Cancel', () => views[kind].cancelRun?.());
    cancel.hidden = true;
    const settings = button(controls, 'Settings', openSettings);
    settings.setAttribute('aria-haspopup', 'dialog');
    settings.setAttribute('aria-controls', 'inline-settings');
    const playButton = button(controls, 'Replay recorded workflow', () => play(views[kind]));
    playButton.hidden = true;
    const disclosure = add(panel, 'p');
    showMessage(disclosure, 'info', labels.disclosure);
    if (kind === 'comments') panel.append(status, brief);
    if (editor) editor.box.addEventListener('change', () => { start.disabled = !editor.values.some(Boolean) || Boolean(views[kind]?.cancelRun); if (views[kind]) offer(views[kind]); });
    const reading = {};
    let preview;
    if (kind === 'catchup') {
      const activity = add(panel, 'details', '', 'workflow-activity');
      activity.hidden = true;
      add(activity, 'summary', 'Follow-up activity');
      const steps = add(activity, 'ol', '', 'workflow-steps');
      const requestFocus = add(activity, 'p', '', 'hint workflow-query');
      requestFocus.hidden = true;
      preview = add(activity, 'section', '', 'workflow-draft');
      const draftLabel = add(preview, 'p', '', 'workflow-tag');
      const draftHeading = add(preview, 'h3');
      const draftCopy = add(preview, 'p');
      draftHeading.dir = draftCopy.dir = 'auto';
      Object.assign(reading, { activity, steps, requestFocus, draftLabel, draftHeading, draftCopy });
    } else {
      preview = add(panel, 'pre', '', 'debug-raw workflow-preview');
      preview.setAttribute('aria-label', 'Streaming unverified draft JSON');
    }
    preview.hidden = true;
    const checking = kind === 'catchup' ? add(panel, 'p', checkingText, 'cards-checking') : undefined;
    if (checking) checking.hidden = true;
    const results = add(panel, 'div', '', 'workflow-results');
    const note = createNote(panel);
    if (kind === 'catchup') {
      const more = add(panel, 'details', '', 'workflow-activity workflow-more');
      more.hidden = true;
      add(more, 'summary', 'About this timeline');
      const basis = add(more, 'p', '', 'hint workflow-basis');
      const times = add(more, 'p', '', 'hint workflow-times');
      const topic = add(more, 'div', '', 'topic');
      const topicNote = add(more, 'p', '', 'hint topic-note');
      // The slim countdown bar sticks to the end of the panel.
      panel.append(panel.querySelector('.approval-slim'));
      Object.assign(reading, { head, intro, more, basis, timing: times, resultTimes, topic, topicNote, disclosure, controls, settings, checking });
    }
    const debugGroup = document.createElement('section');
    const tests = kind === 'catchup' ? createTests(debugGroup) : undefined;
    const about = (text) => showMessage(add(debugGroup, 'p'), 'info', text);
    about('Action trace for the latest run in this tab. Gemini’s full thinking and opaque provider metadata are not displayed. USD estimates are Standard text list prices, not actual charges.');
    if (kind === 'catchup') about('TinyFish handles web search. Gemini coordinates the tools and writes the timeline. This trace shows the theme call, each search, retained TinyFish results, which source pages were read, and Gemini model output. It omits API keys and TinyFish’s raw error body. Replay makes no requests.');
    const debugStatus = add(debugGroup, 'p');
    showMessage(debugStatus, 'info', 'No workflow run yet.');
    const debugTime = add(debugGroup, 'p');
    const debugTimes = add(debugGroup, 'p', '', 'hint workflow-times');
    const debugNotes = add(debugGroup, 'p');
    const debugReplay = button(debugGroup, 'Replay recorded workflow', () => play(views[kind], true));
    debugReplay.hidden = true;
    legend(debugGroup);
    const trace = createSteps(debugGroup);
    views[kind] = { ...reading, kind, start, cancel, saved, restored, editor, play: playButton, status, brief, preview, results, debug: debugGroup,
      debugStatus, debugTime, debugTimes, times: {}, debugNotes, debugReplay, trace, note, tests, notes: [], sentSearches: [] };
    if (editor) start.disabled = true;
  }
  // What the reader needs changes with the run. Before it: what this is, the questions and what gets sent. Afterwards the timeline comes
  // first, and everything else waits, folded, at the end. Nodes are moved rather than reordered with CSS, so the keyboard follows.
  function arrange(phase) {
    const view = views.catchup, { editor, more } = view;
    const focused = document.activeElement;
    const after = phase !== 'before';
    if (after) {
      editor.bar.append(view.controls);
      more.append(view.saved, view.intro, ...(phase === 'done' ? [view.activity] : []), view.play, view.disclosure);
      if (phase === 'running') editor.box.after(view.activity);
    } else {
      view.head.querySelector('h1').after(view.intro);
      editor.body.append(view.controls, view.disclosure);
      view.controls.append(view.play);
      editor.box.after(view.activity);
    }
    view.settings.hidden = after;
    view.basis.hidden = view.timing.hidden = !after;
    view.after = after;
    showAbout(view);
    if (focused !== document.activeElement && focused?.isConnected) focused.focus({ preventScroll: true });
  }
  // About this timeline. Before a run it holds only what Gemini worked out about the article, once the questions are there.
  function showAbout(view) {
    const known = showTopic(view.topic, about);
    view.topicNote.textContent = about ? topicOrigins[about.from] : view.guessed ? topicOrigins.guess : '';
    view.more.hidden = !view.after && !known;
  }
  // Changes something above the cards without moving the card that is being read.
  function steady(view, change) {
    const reading = debugView.open || selected !== view.kind ? [] : inSight(view);
    change();
    stay(view, reading);
  }
  // Lets everything below the questions slide to its new place when they open or close. The layout itself changes at once, so nothing can get lost in
  // between, and a card that is being read does not move at all.
  function glide(view, change, then) {
    const top = () => view.results.getBoundingClientRect().top, before = top();
    steady(view, change);
    const moved = before - top();
    // Whatever measures or scrolls does so before the slide, while everything is in its real place.
    then?.();
    if (!motion() || !view.results.childElementCount || Math.abs(moved) < 3) return;
    for (let part = view.editor.box.nextElementSibling; part; part = part.nextElementSibling) if (!part.classList.contains('approval-slim')) part.animate([{ transform: `translateY(${moved}px)` }, { transform: 'none' }], { duration: 200, easing: 'ease-out' });
  }
  // The first cards of a run take the place of the questions. A reader who has scrolled since the run began, and has the questions in view, keeps them.
  function makeRoom(view) {
    if (view.placed || !view.results.childElementCount) return;
    view.placed = true;
    if (view.scrolled && view.editor.body.getBoundingClientRect().bottom > get('reader-body').getBoundingClientRect().top + 40) return;
    let tucked;
    glide(view, () => { tucked = view.editor.tuck(); }, () => {
      const card = view.results.querySelector('.workflow-card')?.getBoundingClientRect(), { bottom, top } = get('reader-body').getBoundingClientRect();
      if (tucked && !view.scrolled && selected === view.kind && !debugView.open && card && (card.top < top || card.top + Math.min(card.height, 120) > bottom)) view.status.scrollIntoView({ block: 'start', behavior: motion() ? 'smooth' : 'auto' });
    });
  }
  const cardsOf = (view) => [...view.results.querySelectorAll('[data-card]')];
  // The cards on screen and where they are, if the reader has scrolled.
  function inSight(view) {
    const body = get('reader-body'), edge = body.getBoundingClientRect().top;
    return body.scrollTop < 1 ? [] : cardsOf(view).filter((card) => card.getBoundingClientRect().bottom > edge + 24 && card.getBoundingClientRect().top < innerHeight)
      .map((card) => [card.dataset.card, card.getBoundingClientRect().top]);
  }
  function stay(view, reading) {
    if (!reading.length) return;
    const settle = () => {
      const cards = cardsOf(view), [id, from] = reading.find(([other]) => cards.some(({ dataset }) => dataset.card === other)) ?? [];
      const card = id && cards.find(({ dataset }) => dataset.card === id);
      if (card) get('reader-body').scrollTop += card.getBoundingClientRect().top - from;
    };
    settle();
    // Chrome may correct the position too, a frame later.
    requestAnimationFrame(settle);
  }
  // Cards can come in while another tab or Debug is open. Then the place among them is found again on the way back.
  function leaving() {
    const view = views[selected];
    if (view) view.place = inSight(view);
  }
  function returned() {
    const view = views[selected];
    if (view?.place) stay(view, view.place);
    if (view) view.place = undefined;
  }
  // Gemini reads the article once per page, when this tab first opens. Shorts already read it if it finished here.
  let known;
  // The theme, the names and the facts the article covers. They outlast a failed request for the questions.
  let about;
  arrange('before');
  let asking;
  let themeEvents = [];
  const untouched = () => !port && !views.catchup.final;
  function early(event) {
    themeEvents.push(event);
    // A finished run keeps its own record. The next run starts with these steps.
    if (!views.catchup.final) views.catchup.trace.add(event);
  }
  const plugin = (title, data) => early({ early: true, ms: 0, kind: 'plugin', actor: 'FlipShorts', title, group: 'Theme', data });
  const begin = (details) => {
    if (untouched()) views.catchup.info = { startedAt: new Date(), title: article().title, url: article().source, ...details };
  };
  function settle(result, from) {
    known = { ...result, from };
    views.catchup.editor.show(known);
    views.catchup.guessed = from === 'guess';
    showAbout(views.catchup);
    if (untouched() && views.catchup.info) {
      Object.assign(views.catchup.info, { duration: themeEvents.at(-1)?.ms ?? 0, outcome: 'No search has run yet. These are the steps that suggested the searches.' });
    }
  }
  // Whether the reader has scrolled in this run. The panel also scrolls by itself when something above gets shorter, so only what they do counts.
  const scrolls = () => { if (views[selected]) views[selected].scrolled = true; };
  for (const type of ['wheel', 'touchmove']) get('reader-body').addEventListener(type, scrolls, { passive: true });
  get('reader-body').addEventListener('pointerdown', ({ target }) => { if (target === get('reader-body')) scrolls(); });
  get('reader-body').addEventListener('keydown', ({ key }) => { if (['PageDown', 'PageUp', 'ArrowDown', 'ArrowUp', 'Home', 'End'].includes(key)) scrolls(); });
  const nothingKnown = () => ({ theme: '', specifics: [], ...about, searches: [] });
  function suggest(again = false) {
    const view = views.catchup;
    if (!view || selected !== 'catchup' || asking || !article()) return;
    if (!again && (known?.from === 'gemini' || known?.from === 'shorts' || known?.skip === 'private' || known?.skip === 'date')) return;
    // The article is read once per page. After that, only the small request for the questions is made, here or when asking again.
    const found = about ? undefined : shorts.followUp();
    if (known?.from === 'guess' && !again && !found?.theme) return;
    if (!about && !found?.theme && shorts.running()) {
      view.editor.wait('Shorts please! is reading this article. The questions will appear here when it finishes…');
      return;
    }
    const { source, documentId } = article();
    if (found?.theme) {
      const { coveredRejected, ...theme } = found;
      about = { ...theme, from: 'shorts' };
      begin({ notes: true });
      plugin('Theme reused from Shorts', { theme: theme.theme, specifics: theme.specifics, alreadyInArticle: theme.covered, ...(coveredRejected.length ? { pointsRejected: coveredRejected } : {}), articleSentAgain: false });
    } else if (found) plugin('Shorts gave no usable theme', { specifics: found.specifics, alreadyInArticle: found.covered });
    const waitText = () => about ? 'Gemini is writing the questions a reader would ask next…' : 'Gemini is reading the article to work out what it is about…';
    const waitOn = () => view.editor.wait(waitText(), about);
    waitOn();
    let connection;
    const mine = {};
    asking = mine;
    const end = (finish) => {
      if (asking !== mine) return;
      asking = undefined;
      finish?.();
      connection?.disconnect();
    };
    mine.cancel = () => end(() => view.editor.idle());
    try {
      connection = chrome.runtime.connect({ name: 'flipshorts:searches' });
      connection.onDisconnect.addListener(() => end(() => settle({ ...nothingKnown(), problem: 'The connection closed early.' }, 'guess')));
      connection.onMessage.addListener((event) => {
        if (asking !== mine) return;
        if (event.type === 'run') {
          begin({ model: event.model, notes: event.notes });
        } else if (event.type === 'theme') {
          about = { ...event.theme, from: about?.from ?? 'gemini' };
          waitOn();
        } else if (event.type === 'trace') {
          early(event);
          if (event.stage === 'retry') view.editor.busy(retryText(event.data));
          else if (event.stage === 'retry-start') waitOn();
        }
        else if (event.type === 'error') end(() => settle({ ...nothingKnown(), problem: event.message }, 'guess'));
        else if (event.type === 'complete') end(() => {
          if (untouched()) view.trace.finish();
          const { result } = event;
          if (result.skip) {
            known = result;
            if (untouched()) view.info = undefined;
            view.editor.skip(result.message);
          } else {
            settle(result, result.guess ? 'guess' : about?.from ?? 'gemini');
          }
        });
      });
      connection.postMessage({ source, documentId, ...(about ? { theme: about } : {}) });
    } catch { end(() => settle({ ...nothingKnown(), problem: 'Reopen the reader and try again.' }, 'guess')); }
  }
  // Redraws the cards in place, so a reader who is already reading keeps their spot. A card that changed comes in softly.
  function showCards(view, kind, result) {
    const texts = () => new Map([...view.results.querySelectorAll('[data-card]')].map((card) => [card.dataset.card, card.querySelector('h2').textContent + card.querySelector('h2 ~ :is(p, blockquote)')?.textContent]));
    const before = texts();
    const active = document.activeElement, controls = (card) => [...card?.querySelectorAll('h2, a, button') ?? []];
    const holder = active?.closest('[data-card]'), focused = holder?.dataset.card, spot = controls(holder).indexOf(active), jump = view.results.contains(active) && active.dataset.jump;
    const draw = () => {
      renderWorkflow(view.results, kind, result, (ids, linked) =>
        highlight('comments', ids, article(), (outcome, message) => say(view, outcome, linked
          ? `${message} ${linked} more ${linked === 1 ? 'cite is' : 'cites are'} on the comments page. Use the ${linked === 1 ? 'link' : 'links'} on the card.`
          : message)));
    };
    steady(view, () => {
      draw();
      if (!result.cards.length) return;
      reached(view, 'first');
      if (view.resultTimes) view.resultTimes.textContent = timesLine(view.times);
    });
    const card = (id) => [...view.results.querySelectorAll('[data-card]')].find((item) => item.dataset.card === id);
    if (before.size) for (const [id, text] of texts()) card(id).toggleAttribute('data-changed', before.get(id) !== text);
    if (focused) (controls(card(focused))[spot] ?? controls(card(focused))[0])?.focus({ preventScroll: true });
    else if (jump) [...view.results.querySelectorAll('[data-jump]')].find(({ dataset }) => dataset.jump === jump)?.focus({ preventScroll: true });
    view.saved.hidden = false;
    view.start.textContent = 'Run again';
  }
  // When the reader of a timeline had something to read, from the start of the run and without the time spent waiting for them. Each moment counts
  // once, when it is reached: `first` when a card of this run is on the page, and `ready` when the run gives back control with its cards.
  function reached(view, moment) {
    if (view.editor) view.times[moment] ??= { ms: performance.now() - view.started - view.waited, waited: view.waited };
  }
  function record(view, value, cards) {
    if (!view.tests || !value) return;
    view.record = value;
    view.cards = cards ?? [];
    view.tests.show(view.record, view.cards);
    view.editor.mark(value, view.cards);
  }
  // What the timeline rests on, and how much was left out.
  function showBasis(view) {
    const { record: basis, times } = view.fresh ? view : view.savedResult ?? view;
    view.timing.textContent = timesLine(times);
    // After a run that brought nothing, the times belong to the timeline that is still there, and not to the message above them.
    view.resultTimes.textContent = view.timing.textContent && !view.fresh ? `Timeline below: ${view.timing.textContent}` : view.timing.textContent;
    const removed = basis?.settled.filter(({ how }) => how === 'removed').length ?? 0;
    view.basis.textContent = `Cards use ${basis?.pages?.read ? `passages from ${pagesText(basis.pages.read)}, and ` : ''}the titles and short extracts of search results.${removed ? ` ${removed} ${removed === 1 ? 'result was' : 'results were'} left out because ${removed === 1 ? 'it' : 'they'} could not be confirmed or had nothing new.` : ''}`;
  }
  // The run is over. With a timeline on screen the questions fold to one line and everything else goes to the end.
  function settleView(view, failed) {
    if (!view.editor) return;
    const shown = view.shown = view.results.childElementCount > 0;
    if (!view.fresh && view.savedResult) {
      // The run left nothing new, so the questions describe the timeline that is still there.
      view.editor.mark(view.savedResult.record, view.savedResult.cards);
    }
    view.checking.hidden = true;
    steady(view, () => {
      showBasis(view);
      arrange(shown ? 'done' : 'before');
      view.editor.finish(shown, { fold: shown && !failed });
    });
  }
  // The run stopped before Gemini or the extra searches were done, so their tests must not look finished.
  function unfinished(view, how) {
    if (!view.record) return;
    if (view.record.review === 'none') view.record.review = how;
    else if (view.record.review === 'done') view.record.gap = how;
    record(view, view.record, view.cards);
  }
  // `more` says what goes on in the background. `late` is the end of that, which changes nothing the reader has opened or scrolled to.
  function end(view, message, outcome, { saved = false, field, ticket, more, late = false } = {}) {
    view.start.disabled = Boolean(view.editor) && !view.editor.values.some(Boolean);
    view.preview.hidden = true;
    view.info.duration = performance.now() - view.started - view.waited;
    view.info.waited = view.waited;
    view.info.outcome = message;
    // A run that stopped can go on with Try again, and is ready only after that.
    if (view.fresh && view.cards?.length && !ticket && outcome !== 'error' && outcome !== 'cancelled') reached(view, 'ready');
    if (view.editor) view.debugTimes.textContent = timesLine(view.times);
    const title = more ? 'Cards ready' : ticket ? 'Run stopped' : 'Run ended';
    trace(view, { ...(more ? {} : { stage: 'outcome' }), kind: outcome === 'error' ? 'error' : 'plugin', actor: 'FlipShorts', title, group: 'Result',
      label: `FlipShorts · ${title}`, ms: performance.now() - view.started, data: { message, ...(more ? { stillTrying: more } : {}) } });
    view.trace.finish();
    view.missing = view.requested && view.called && outcome !== 'error' && outcome !== 'cancelled' && !view.notes.some(({ text }) => text);
    if (saved) {
      view.savedRecords = view.trace.events;
      view.savedNote = { notes: view.notes, missing: view.missing };
      view.savedResult = { record: view.record, cards: view.cards, times: view.times };
    }
    showNote(view);
    if (late && view.shown) {
      view.checking.hidden = true;
      showBasis(view);
    } else settleView(view, outcome === 'error' || outcome === 'cancelled');
    if (more) {
      view.checking.textContent = stillText(more);
      view.checking.hidden = false;
    }
    view.play.hidden = !(view.savedRecords ?? view.trace.events).length;
    view.debugReplay.hidden = !view.trace.events.length;
    view.final = { kind: outcome, text: message };
    view.retry = ticket ? { ticket, since: performance.now(), searches: view.sent } : undefined;
    const focusing = field && selected === view.kind && !debugView.open;
    showFinal(view, { focus: focusing });
    if (focusing) field.focus();
    if (outcome !== 'detail' && !late && selected === view.kind) (debugView.open ? view.debugStatus : view.status).scrollIntoView({ block: 'nearest' });
  }
  // The cards are there, and what failed for a moment is still being tried. The same connection brings what comes of it, and nothing blocks the
  // reader or another run in the meantime. Without a result, the cards stay as they are, and a step that failed can be repeated.
  function goOn(view, connection, { message, stopped = message }, ticket) {
    const late = view.late = { since: performance.now(), drop() {
      if (view.late !== late) return false;
      view.late = undefined;
      connection.disconnect();
      return true;
    }, stop() {
      if (late.drop()) finishLate(view, late, stopped, ticket ? 'notice' : view.final.kind, ticket);
    } };
    connection.onDisconnect.addListener(late.stop);
    connection.onMessage.addListener((event) => {
      if (view.late !== late) return;
      if (event.type === 'trace') {
        view.trace.add(event);
        if (event.stage === 'reasoning') {
          view.notes.push({ turn: event.data.turn, text: event.data.summary, cut: event.data.cut });
          if (replay?.view !== view) showNote(view);
        }
        if (replay?.view !== view) present(view, event, false);
      } else if (event.type === 'late') {
        const { result, ticket: next } = event;
        if (!result) late.stop();
        else if (late.drop()) finishLate(view, late, result.message, result.kind, next, result);
      }
    });
  }
  function finishLate(view, late, message, outcome, ticket, result) {
    if (replay?.view === view) stopReplay();
    // Before the first cards, nothing was in the background for the reader.
    if (view.times.ready) view.times.background = (view.times.background ?? 0) + performance.now() - late.since;
    steady(view, () => {
      const seen = ({ cards, record: found }) => JSON.stringify([cards, found?.questions]);
      if (result?.cards.length && seen(result) !== seen(view)) {
        view.fresh = true;
        showCards(view, view.kind, result);
      }
      if (result) record(view, result.record, result.cards);
      if (result?.offered && ticket) {
        arrange('running');
        wait(view, result, ticket);
      } else end(view, message + (!view.fresh && view.savedRecords ? ' The previous result is still shown below.' : ''), outcome, { saved: view.fresh, ticket, late: true });
    });
  }
  // Gemini has more searches to suggest. The connection is closed, so the wait costs nothing and can be as long as it takes.
  function wait(view, { message, kind: outcome, offered, unused, more }, ticket) {
    view.waiting = { ticket, unused, more, since: performance.now() };
    view.start.disabled = !view.editor.values.some(Boolean);
    view.preview.hidden = true;
    view.info.duration = performance.now() - view.started - view.waited;
    view.info.outcome = 'Waiting for you to approve or skip the extra searches.';
    view.trace.finish();
    if (view.fresh) {
      view.savedRecords = view.trace.events;
      view.savedNote = { notes: view.notes, missing: false };
      view.savedResult = { record: view.record, cards: view.cards, times: view.times };
    }
    view.checking.hidden = true;
    showNote(view);
    view.final = { kind: outcome, text: message };
    setStatus(view, outcome, message);
    // Nothing scrolls. If the questions are out of sight, a slim bar carries the countdown.
    glide(view, () => view.editor.ask(offered, unused));
  }
  function decline(why = 'You skipped the extra searches.', how = 'skipped') {
    const view = views.catchup;
    if (!view.waiting) return;
    chrome.runtime.sendMessage({ type: 'flipshorts:forget-waiting', ticket: view.waiting.ticket }).catch(() => { /* The next run or the closed tab clears it. */ });
    view.waited += performance.now() - view.waiting.since;
    view.waiting = undefined;
    const { text } = view.final;
    view.editor.close();
    unfinished(view, how);
    end(view, view.cards.length ? `${text} ${why}` : `${why} No later development was found.`,
      view.cards.length ? 'detail' : 'notice', { saved: view.fresh });
  }
  function resume(searches, how) {
    const view = views.catchup;
    if (!view.waiting) return;
    if (port) {
      view.editor.refuse('Another workflow is running. Wait for it to finish, then select Search now.');
      return;
    }
    stopReplay();
    say(view);
    follow(view, { kind: 'catchup', ticket: view.waiting.ticket, searches, how }, view.waiting);
  }
  // Carries one connection to its end: a whole run, or the part after an approval or a failed step.
  function follow(view, request, waiting) {
    const { kind } = view;
    let connection;
    let terminal = false;
    let accepted = !waiting;
    view.start.disabled = true;
    view.cancel.hidden = false;
    progress(view, request.again ? 'Continuing from the step that failed…' : request.how === 'skipped' ? 'Writing cards from results already found…' : waiting ? 'Running the extra searches…' : kind === 'catchup' ? 'Follow-up in progress…' : 'Starting workflow…');
    showMessage(view.debugStatus, 'progress', view.progress);
    function finish(then, keep = false) {
      if (terminal) return;
      terminal = true;
      port = undefined;
      view.cancelRun = undefined;
      view.cancel.hidden = true;
      then();
      if (!keep) connection?.disconnect();
    }
    // Not accepted means nothing was sent, so the reader can fix it and try again.
    const refused = (message, index, gone) => finish(() => {
      view.start.disabled = Boolean(view.editor) && !view.editor.values.some(Boolean);
      if (gone) view.retry = undefined;
      showFinal(view);
      if (request.again) say(view, 'error', message);
      else view.editor.refuse(message, index);
    });
    const stop = (message, outcome, options) => finish(() => {
      if ((outcome === 'error' || outcome === 'cancelled') && !options?.recorded) unfinished(view, outcome === 'error' ? 'failed' : 'canceled');
      end(view, view.fresh && outcome !== 'detail' && outcome !== 'notice' ? `${message} The cards written so far are kept.` : message, outcome, { saved: view.fresh, ...options });
    });
    const fail = (message) => accepted ? stop(message, 'error') : refused(message);
    try {
      port = connection = chrome.runtime.connect({ name: 'flipshorts:workflow' });
      view.cancelRun = (message) => {
        if (!accepted) view.waited += performance.now() - waiting.since;
        view.waiting = view.retry = undefined;
        stop(typeof message === 'string' ? message : view.fresh ? 'Workflow canceled.' : 'Workflow canceled. Select the action again to start a new run.', 'cancelled');
      };
      connection.onDisconnect.addListener(() => fail('The workflow connection closed before finishing. Try again; if it keeps happening, reopen FlipShorts.'));
      connection.onMessage.addListener((event) => {
        if (terminal) return;
        if (event.type === 'run') {
          if (!accepted) {
            accepted = true;
            view.waited += performance.now() - waiting.since;
            view.waiting = view.retry = undefined;
            if (view.editor) steady(view, () => {
              if (!request.again) {
                view.editor.search(request.searches);
                return;
              }
              arrange('running');
              view.editor.resume(view.fresh);
              view.checking.textContent = checkingText;
              view.checking.hidden = !view.fresh || (view.record?.review === 'done' && view.record.gap !== 'unchecked');
            });
          }
          view.requested = event.notes === true;
          view.info.model = event.model;
          view.info.notes = view.requested;
          if (view.editor) view.info.readsPages = event.pages === true;
          showMessage(view.debugNotes, 'info', view.requested ? '' : notesOff);
        } else if (event.type === 'trace') {
          trace(view, event);
          if (event.stage === 'gap-start') steady(view, () => view.editor.search(event.data.searches));
          if (event.stage === 'retry') setStatus(view, 'notice', retryText(event.data));
          else {
            if (!view.activity) progress(view, event.label);
            else if (event.stage === 'retry-start') progress(view, view.progress);
            showMessage(view.debugStatus, 'progress', event.label);
          }
        } else if (event.type === 'cards') {
          view.fresh = true;
          view.preview.hidden = true;
          // The cards take the place of the live activity, which stays one click away.
          view.activity.open = false;
          showCards(view, kind, event);
          record(view, event.record, event.cards);
          const unchecked = event.record.review === 'none' || event.record.gap === 'unchecked';
          steady(view, () => {
            view.checking.textContent = checkingText;
            view.checking.hidden = !unchecked || !event.cards.length;
            if (unchecked) view.editor.check();
          });
          if (event.cards.length) makeRoom(view);
          progress(view, event.record.gap === 'unchecked' ? 'New cards added. They are being checked…' : event.record.review === 'none' ? 'The first cards are ready. They are being checked…' : 'Looking for what is still missing…');
        } else if (event.type === 'complete') {
          const { result, ticket } = event;
          if (result.cards?.length) {
            view.fresh = true;
            showCards(view, kind, result);
          }
          record(view, result.record, result.cards);
          const message = result.message + (!view.fresh && view.savedRecords ? ' The previous result is still shown below.' : '');
          if (ticket && result.offered) finish(() => wait(view, result, ticket));
          else if (result.more) finish(() => {
            end(view, message, result.kind, { saved: view.fresh, more: result.more });
            goOn(view, connection, result, ticket);
          }, true);
          else stop(message, result.kind, { ticket: result.again ? ticket : undefined });
        } else if (event.type === 'error') {
          if (!accepted) {
            refused(event.message, event.index, event.gone);
            return;
          }
          const old = !view.fresh && view.results.childElementCount > 0;
          if (event.record) record(view, event.record, []);
          const field = event.field === 'search' ? view.editor?.reject(event.index, event.question) : undefined;
          stop(old ? `${event.message} The previous ${kind === 'catchup' ? 'timeline' : 'summary'} is still shown below.` : event.message,
            event.kind === 'cancelled' ? 'cancelled' : 'error', { field, ticket: event.ticket, recorded: Boolean(event.record) });
        }
      });
      connection.postMessage({ ...request, source: article().source, documentId: article().documentId });
    } catch { fail('Could not start the workflow. Reopen the reader and try again.'); }
  }
  function run(kind) {
    const view = views[kind];
    stopReplay();
    const refuse = (kind, text) => say(view, kind, text);
    if (port) { refuse('notice', 'Another workflow is running. Return to its tab to cancel it, or wait and try again.'); return; }
    if (!article()) { refuse('error', 'Could not verify the originating article. Reopen FlipShorts on a supported public page.'); return; }
    // A new run replaces one that was still waiting, or still busy in the background.
    view.late?.drop();
    view.waiting = view.retry = undefined;
    view.sent = view.editor ? view.editor.signature : '';
    view.started = performance.now();
    view.waited = 0;
    view.placed = view.scrolled = false;
    view.times = {};
    view.debugTimes.textContent = '';
    if (view.resultTimes) view.resultTimes.textContent = '';
    view.fresh = false;
    view.record = undefined;
    view.tests?.show();
    say(view);
    view.restored.hidden = true;
    view.trace.clear();
    if (kind === 'catchup') for (const event of themeEvents) view.trace.add(event);
    view.notes = [];
    view.missing = view.called = view.requested = false;
    view.info = { startedAt: new Date(), title: article().title, url: article().source };
    showNote(view);
    showMessage(view.debugNotes, 'info');
    clearActivity(view);
    if (!view.activity) view.preview.textContent = '';
    view.preview.hidden = true;
    view.play.hidden = view.debugReplay.hidden = true;
    showStart(view.debugTime, view.info.startedAt);
    if (view.editor) steady(view, () => {
      arrange('running');
      view.editor.start();
    });
    follow(view, { kind, ...(view.editor ? { searches: view.editor.values, general: view.editor.general, latest: view.editor.latest, theme: about?.theme, specifics: about?.specifics,
      questions: view.editor.questions, covered: about?.covered, coveredFrom: about?.from } : {}) });
  }
  select('shorts');
  function exportRun(view, kind) {
    if (!view.info) return null;
    const { on, asked: opened, read } = view.record?.pages ?? { on: view.info.readsPages };
    let usage = {}, cost = 0, automatic = 0, asked = 0, later = 0, last = 0;
    for (const { event: { data, stage } } of view.trace.steps) {
      if (stage === 'retry-start') automatic++;
      if (stage === 'resume') asked++;
      if (stage === 'later-request') later++;
      if (stage === 'laststep-done') last++;
      if (!data?.usage) continue;
      usage = addUsage(usage, data.usage);
      cost += data.estimatedUsd === null ? NaN : data.estimatedUsd * 1e9;
    }
    return runText({ tab: tabNames[kind], ...view.info, started: view.info.startedAt, times: view.times, busy: Boolean(view.late), usage, cost: Object.keys(usage).length ? cost : NaN,
      steps: view.trace.export(), dropped: view.trace.dropped, retries: [automatic && `${automatic} automatic`, later && `${later} of pages and searches in the background`, last && `${last} of a Gemini step in the background`, asked && `${asked} with Try again`].filter(Boolean).join(', ') || 'None',
      pages: on === undefined ? '' : !on ? 'Off' : opened ? `On, ${read} of ${opened} read` : 'On, none opened', tests: view.record ? [testsText(testResults(view.record, view.cards)), ...(view.record.questions.length ? ['', historyText(searchHistory(view.record, view.cards))] : [])].join('\n') : '' });
  }
  return { get selected() { return selected; }, leaving, returned, debugRun() {
    const kind = selected;
    const view = views[kind];
    return view && { setAll: view.trace.setAll, text: () => exportRun(view, kind) };
  }, stopReplay, shortsEnded() {
    suggest();
  }, settingsSaved() {
    if (known?.skip === 'key') suggest(true);
  }, suspend() {
    stopReplay();
    asking?.cancel();
    for (const view of Object.values(views)) {
      view.late?.stop();
      if (view.cancelRun) view.cancelRun('Workflow canceled when the reader closed.');
      else if (view.waiting) decline('Closing the reader canceled the extra searches.', 'canceled');
      else if (view.final) showFinal(view);
    }
  }, restore() {
    for (const view of Object.values(views)) {
      view.restored.hidden = !view.savedRecords;
      if (view.activity && view.savedRecords) {
        view.activity.open = view.more.open = false;
        // After an error the block stays open, next to Try again.
        if (!view.retry) view.editor.fold();
      }
    }
    suggest();
  }, updateArticle() {
    const snapshot = article();
    dateNote.textContent = snapshot?.date ? `Original publication date: ${snapshot.date}`
      : snapshot?.dateIssue === 'conflicting dates' ? 'Original publication date: conflicting dates on this page.'
        : 'Original publication date: not found.';
    suggest();
  } };
}


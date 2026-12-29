import { createApproval } from './approval.js';
import { testResults, testsText } from './checks.js';
import { add, seconds, showMessage, showStart } from './messages.js';
import { createNote } from './notes.js';
import { createSearchEditor } from './search-editor.js';
import { addUsage, createSteps, legend, notesOff, runText } from './steps.js';
import { createTests } from './tests-view.js';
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
    const copy = add(item, 'p', card.copy);
    copy.dir = 'auto';
    if (card.problem) {
      showMessage(add(item, 'p'), 'notice', { claims: 'Gemini could not match every claim here to the source. Check the source first.',
        story: 'The source does not say how this connects to the article.', quote: 'Gemini could not back this card with a real quote from the source. Check the source first.',
        cut: 'This card relies on a sentence that the search result cuts off. Check the source first.' }[card.problem]);
    }
    if (timeline) {
      const source = publicSource(card.url);
      if (source) {
        const link = add(item, 'a', 'Read source ↗', 'source-link');
        link.href = source.href;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
      }
      add(item, 'span', ` · Source published: ${dateLabel(card.sourceDate)}${card.added ? card.added === 'search' ? ' · Found by an extra search' : ' · Added after the review' : ''}`, 'hint');
      const answers = (result.record?.questions ?? []).filter(({ answeredBy }) => answeredBy === card.id);
      if (answers.length) add(item, 'p', `Answers: ${answers.map(({ question }) => question).join(' ')}`, 'card-answers').dir = 'auto';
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
    });
  }
}

const descriptions = {
  catchup: {
    title: 'What happened next?',
    help: 'Gemini reads this article and writes the questions a reader would ask next. When you select Search, TinyFish searches the web for the first ones. Gemini writes a timeline from the dated results, and a separate review checks it and says which questions are answered.',
    action: 'Search with TinyFish',
    disclosure: 'Opening this tab sends the article text to Google Gemini, unless Shorts please! already did. Comments are not sent. TinyFish gets only searches and dates, when you select Search. If questions are still open, up to 3 more searches follow. They go to TinyFish after 7 seconds unless you pause or skip, or at once if you turned that on in Settings. Each service uses its own key and may charge separately.'
  },
  comments: {
    title: 'What are readers saying?',
    help: 'See distinct views from this discussion. When you summarize, FlipShorts tries supported same-page buttons and the article’s own comments page to find more.',
    action: 'Summarize comments',
    disclosure: 'Only use public discussions. Readable comment text goes to Gemini; cross-origin embeds and hidden comments are not included. This is not a poll.'
  }
};

const didNotFinish = ({ failedSearches }) => failedSearches ? ` ${failedSearches.length} ${failedSearches.length === 1 ? 'search' : 'searches'} did not finish: ${failedSearches.join('; ')}.` : '';
const activityOrder = ['date', 'search', 'evidence', 'write', 'review', 'gap', 'read', 'more', 'recheck'];
const answeredText = (questions) => questions.length ? ` ${questions.filter(({ answeredBy }) => answeredBy !== 'unanswered').length} of ${questions.length} ${questions.length === 1 ? 'question' : 'questions'} answered.` : '';
const cardsText = (count) => `${count} ${count === 1 ? 'card' : 'cards'}`;

function activityText({ stage, data }) {
  switch (stage) {
    case 'date-start': return 'FlipShorts · Checking the original publication date…';
    case 'date-done': return `FlipShorts · Looking for updates from ${data.output.earliestInclusive} through ${data.output.latestInclusive}.`;
    case 'search-start': return 'TinyFish · Searching the web for dated sources…';
    case 'search-done': return `TinyFish · Web search finished: ${data.output.count} usable dated ${data.output.count === 1 ? 'source' : 'sources'} from ${data.output.searches} ${data.output.searches === 1 ? 'search' : 'searches'}.${didNotFinish(data.output)}`;
    case 'search-error': return 'TinyFish · Web search did not finish.';
    case 'evidence-start': return 'FlipShorts · Checking source dates and references…';
    case 'evidence-done': return `FlipShorts · Checked ${data.output.selected.length} selected ${data.output.selected.length === 1 ? 'source' : 'sources'}.`;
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
    case 'recheck-start': return 'Reviewer · Checking the new cards…';
    case 'recheck-done': return `Reviewer · Checked ${cardsText(data.checked.length)}. ${data.stillUnanswered.length} ${data.stillUnanswered.length === 1 ? 'question' : 'questions'} still open.`;
    case 'recheck-error': return `Reviewer · Did not finish checking the new cards. ${data.message}`;
    default: return '';
  }
}

const retryText = ({ reason, retryInSeconds, attempt, of }) => `${reason === 'network_or_interruption' ? 'The connection to Gemini was lost.' : 'Gemini is busy.'} Trying again in ${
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
    const same = !view.editor || sentSearches(view) === view.retry.searches;
    if (view.offered === same) return;
    view.offered = same;
    view.status.querySelector('.try-again')?.remove();
    const box = add(view.status, 'span', '', 'try-again');
    const again = view.start.textContent;
    if (same) button(box, 'Try again', (event) => { if (event.isTrusted) tryAgain(view); });
    add(box, 'span', same ? `Try again continues from the step that failed and keeps ${view.editor ? 'what was already found' : 'the comments already read'}. ${again} starts over.`
      : `You changed a search, so only a new run is possible. ${again} starts over.`);
  }
  const sentSearches = (view) => view.editor.values.filter(Boolean).join('\n');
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
        const pending = view.steps.querySelector('[data-pending]');
        if (pending) {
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
    add(head, 'p', labels.help, 'hint');
    let editor;
    if (kind === 'catchup') {
      dateNote = add(head, 'p', 'Finding the original publication date…', 'hint');
      dateNote.id = 'catchup-original-date';
      editor = createSearchEditor(panel, { describedBy: `${dateNote.id} ${kind}-status`, retry: () => suggest(true), jump: (id) => {
        const card = views.catchup.results.querySelector(`[data-card="${CSS.escape(id)}"]`);
        card?.querySelector('h2').focus({ preventScroll: true });
        card?.scrollIntoView({ block: 'nearest' });
      } });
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
    const cancel = button(controls, 'Cancel', () => views[kind].cancelRun?.());
    cancel.hidden = true;
    const settings = button(controls, 'Settings', openSettings);
    settings.setAttribute('aria-haspopup', 'dialog');
    settings.setAttribute('aria-controls', 'inline-settings');
    const playButton = button(controls, 'Replay recorded workflow', () => play(views[kind]));
    playButton.hidden = true;
    showMessage(add(panel, 'p'), 'info', labels.disclosure);
    const status = add(panel, 'p', '', 'workflow-status');
    status.id = `${kind}-status`;
    status.setAttribute('role', 'status');
    const brief = add(panel, 'p', '', 'workflow-brief');
    brief.id = `${kind}-brief`;
    brief.setAttribute('role', 'status');
    brief.hidden = true;
    const approval = kind === 'catchup' ? createApproval(panel, { approve: resume, skip: () => views.catchup.waiting?.unused ? resume([], 'skipped') : decline(),
      watching: () => selected === 'catchup' && !debugView.open && document.visibilityState === 'visible' && get('inline-settings').hidden }) : undefined;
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
    const results = add(panel, 'div', '', 'workflow-results');
    const note = createNote(panel);
    const debugGroup = document.createElement('section');
    const tests = kind === 'catchup' ? createTests(debugGroup) : undefined;
    const about = (text) => showMessage(add(debugGroup, 'p'), 'info', text);
    about('Action trace for the latest run in this tab. Gemini’s full thinking and opaque provider metadata are not displayed. USD estimates are Standard text list prices, not actual charges.');
    if (kind === 'catchup') about('TinyFish handles web search. Gemini coordinates the tools and writes the timeline. This trace shows the theme call, each search, retained TinyFish results, and Gemini model output. It omits API keys and TinyFish’s raw error body. Replay makes no requests.');
    const debugStatus = add(debugGroup, 'p');
    showMessage(debugStatus, 'info', 'No workflow run yet.');
    const debugTime = add(debugGroup, 'p');
    const debugNotes = add(debugGroup, 'p');
    const debugReplay = button(debugGroup, 'Replay recorded workflow', () => play(views[kind], true));
    debugReplay.hidden = true;
    legend(debugGroup);
    const trace = createSteps(debugGroup);
    views[kind] = { ...reading, kind, start, cancel, saved, restored, editor, play: playButton, status, brief, preview, results, debug: debugGroup,
      debugStatus, debugTime, debugNotes, debugReplay, trace, note, tests, approval, notes: [], sentSearches: [] };
    if (editor) start.disabled = true;
  }
  // Gemini reads the article once per page, when this tab first opens. Shorts already read it if it finished here.
  let known;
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
    if (untouched() && views.catchup.info) {
      Object.assign(views.catchup.info, { duration: themeEvents.at(-1)?.ms ?? 0, outcome: 'No search has run yet. These are the steps that suggested the searches.' });
    }
  }
  function suggest(again = false) {
    const view = views.catchup;
    if (!view || selected !== 'catchup' || asking || !article()) return;
    if (!again && (known?.from === 'gemini' || known?.from === 'shorts' || known?.skip === 'private' || known?.skip === 'date')) return;
    const found = shorts.followUp();
    if (found?.theme && found.searches.length) {
      begin({ notes: true });
      plugin('Theme reused from Shorts', { theme: found.theme, specifics: found.specifics, questions: found.questions,
        alreadyInArticle: found.covered, ...(found.coveredRejected.length ? { pointsRejected: found.coveredRejected } : {}), geminiCalled: false });
      settle(found, 'shorts');
      return;
    }
    if (known?.from === 'guess' && !again) return;
    if (shorts.running()) {
      view.editor.wait('Shorts please! is reading this article. Its searches will appear here when it finishes…');
      return;
    }
    const { source, documentId } = article();
    if (found) plugin('Shorts searches not usable', { rejected: found.rejected, theme: found.theme || null });
    const reading = 'Gemini is reading the article to work out what to look for…';
    view.editor.wait(reading);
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
      connection.onDisconnect.addListener(() => end(() => settle({ theme: '', specifics: [], searches: [], problem: 'The connection closed early.' }, 'guess')));
      connection.onMessage.addListener((event) => {
        if (asking !== mine) return;
        if (event.type === 'run') {
          begin({ model: event.model, notes: event.notes });
        } else if (event.type === 'trace') {
          early(event);
          if (event.stage === 'retry') view.editor.busy(retryText(event.data));
          else if (event.stage === 'retry-start') view.editor.wait(reading);
        }
        else if (event.type === 'error') end(() => settle({ theme: '', specifics: [], searches: [], problem: event.message }, 'guess'));
        else if (event.type === 'complete') end(() => {
          if (untouched()) view.trace.finish();
          const { result } = event;
          if (result.skip) {
            known = result;
            if (untouched()) view.info = undefined;
            view.editor.skip(result.message);
          } else {
            settle(result, result.guess ? 'guess' : 'gemini');
          }
        });
      });
      connection.postMessage({ source, documentId });
    } catch { end(() => settle({ theme: '', specifics: [], searches: [], problem: 'Reopen the reader and try again.' }, 'guess')); }
  }
  // Redraws the cards in place, so a reader who is already reading keeps their spot.
  function showCards(view, kind, result) {
    const cards = () => [...view.results.querySelectorAll('[data-card]')];
    const at = cards().find((card) => card.getBoundingClientRect().bottom > 0);
    const from = at?.getBoundingClientRect().top;
    const focused = document.activeElement?.closest('[data-card]')?.dataset.card;
    renderWorkflow(view.results, kind, result, (ids, linked) =>
      highlight('comments', ids, article(), (outcome, message) => say(view, outcome, linked
        ? `${message} ${linked} more ${linked === 1 ? 'cite is' : 'cites are'} on the comments page. Use the ${linked === 1 ? 'link' : 'links'} on the card.`
        : message)));
    const now = at && cards().find((card) => card.dataset.card === at.dataset.card);
    if (now && from < 0 && !debugView.open && selected === kind) debugView.readerScroll += now.getBoundingClientRect().top - from;
    if (focused) cards().find((card) => card.dataset.card === focused)?.querySelector('h2').focus({ preventScroll: true });
    view.saved.hidden = false;
    view.start.textContent = 'Run again';
  }
  function record(view, value, cards) {
    if (!view.tests || !value) return;
    view.record = value;
    view.cards = cards ?? [];
    view.tests.show(testResults(view.record, view.cards));
    view.editor.mark(value.review === 'done' ? value.questions : [], view.cards);
  }
  // The run stopped before Gemini or the extra searches were done, so their tests must not look finished.
  function unfinished(view, how) {
    if (!view.record) return;
    if (view.record.review === 'none') view.record.review = how;
    else if (view.record.review === 'done') view.record.gap = how;
    record(view, view.record, view.cards);
  }
  function end(view, message, outcome, { saved = false, field, ticket } = {}) {
    view.start.disabled = Boolean(view.editor) && !view.editor.values.some(Boolean);
    view.preview.hidden = true;
    view.info.duration = performance.now() - view.started - view.waited;
    view.info.waited = view.waited;
    view.info.outcome = message;
    trace(view, { stage: 'outcome', kind: outcome === 'error' ? 'error' : 'plugin', actor: 'FlipShorts', title: ticket ? 'Run stopped' : 'Run ended', group: 'Result',
      label: `FlipShorts · Run ${ticket ? 'stopped' : 'ended'}`, ms: performance.now() - view.started, data: { message } });
    view.trace.finish();
    view.missing = view.requested && view.called && outcome !== 'error' && outcome !== 'cancelled' && !view.notes.some(({ text }) => text);
    if (saved) {
      view.savedRecords = view.trace.events;
      view.savedNote = { notes: view.notes, missing: view.missing };
    }
    showNote(view);
    view.play.hidden = !(view.savedRecords ?? view.trace.events).length;
    view.debugReplay.hidden = !view.trace.events.length;
    view.final = { kind: outcome, text: message };
    view.retry = ticket ? { ticket, since: performance.now(), searches: view.sent } : undefined;
    const focusing = field && selected === view.kind && !debugView.open;
    showFinal(view, { focus: focusing });
    if (focusing) field.focus();
    if (outcome !== 'detail' && selected === view.kind) (debugView.open ? view.debugStatus : view.status).scrollIntoView({ block: 'nearest' });
  }
  // Gemini has more searches to suggest. The connection is closed, so the wait costs nothing and can be as long as it takes.
  function wait(view, { message, kind: outcome, offered, unused }, ticket) {
    view.waiting = { ticket, unused, since: performance.now() };
    view.start.disabled = !view.editor.values.some(Boolean);
    view.preview.hidden = true;
    view.info.duration = performance.now() - view.started - view.waited;
    view.info.outcome = 'Waiting for you to approve or skip the extra searches.';
    view.trace.finish();
    if (view.fresh) {
      view.savedRecords = view.trace.events;
      view.savedNote = { notes: view.notes, missing: false };
    }
    showNote(view);
    view.final = { kind: outcome, text: message };
    setStatus(view, outcome, message);
    view.approval.open(offered, unused);
  }
  function decline(why = 'You skipped the extra searches.', how = 'skipped') {
    const view = views.catchup;
    if (!view.waiting) return;
    chrome.runtime.sendMessage({ type: 'flipshorts:forget-waiting', ticket: view.waiting.ticket }).catch(() => { /* The next run or the closed tab clears it. */ });
    view.waited += performance.now() - view.waiting.since;
    view.waiting = undefined;
    view.approval.close();
    unfinished(view, how);
    end(view, view.cards.length ? `${why} ${view.cards.length === 1 ? 'The first card is' : `The first ${view.cards.length} cards are`} kept.` : `${why} No later development was found.`,
      view.cards.length ? 'detail' : 'notice', { saved: view.fresh });
  }
  function resume(searches, how) {
    const view = views.catchup;
    if (!view.waiting) return;
    if (port) {
      view.approval.reject('Another workflow is running. Wait for it to finish, then select Search now.');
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
    function finish(then) {
      if (terminal) return;
      terminal = true;
      port = undefined;
      view.cancelRun = undefined;
      view.cancel.hidden = true;
      then();
      connection?.disconnect();
    }
    // Not accepted means nothing was sent, so the reader can fix it and try again.
    const refused = (message, index, gone) => finish(() => {
      view.start.disabled = Boolean(view.editor) && !view.editor.values.some(Boolean);
      if (gone) view.retry = undefined;
      showFinal(view);
      if (request.again) say(view, 'error', message);
      else view.approval.reject(message, index);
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
          }
          view.requested = event.notes === true;
          view.info.model = event.model;
          view.info.notes = view.requested;
          showMessage(view.debugNotes, 'info', view.requested ? '' : notesOff);
        } else if (event.type === 'trace') {
          trace(view, event);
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
          progress(view, event.cards.some(({ added }) => added) ? 'New cards added. They are being checked…' : event.record.review === 'none' ? 'The first cards are ready. They are being checked for mistakes and open questions…' : 'Looking for what is still missing…');
        } else if (event.type === 'complete') {
          const { result, ticket } = event;
          if (result.cards?.length) {
            view.fresh = true;
            showCards(view, kind, result);
          }
          record(view, result.record, result.cards);
          if (ticket && result.offered) finish(() => wait(view, result, ticket));
          else stop(result.message + (!view.fresh && view.savedRecords ? ' The previous result is still shown below.' : ''), result.kind, { ticket: result.again ? ticket : undefined });
        } else if (event.type === 'error') {
          if (!accepted) {
            refused(event.message, event.index, event.gone);
            return;
          }
          const old = !view.fresh && view.results.childElementCount > 0;
          if (event.record) record(view, event.record, []);
          const field = event.field === 'search' ? view.editor?.reject(event.index) : undefined;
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
    // A new run replaces one that was still waiting.
    view.waiting = view.retry = undefined;
    view.approval?.close();
    view.sent = view.editor ? sentSearches(view) : '';
    view.started = performance.now();
    view.waited = 0;
    view.fresh = false;
    view.record = undefined;
    view.tests?.show();
    view.editor?.mark();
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
    follow(view, { kind, ...(view.editor ? { searches: view.editor.values, theme: known?.theme, specifics: known?.specifics,
      questions: view.editor.questions, covered: known?.covered, coveredFrom: known?.from } : {}) });
  }
  select('shorts');
  function exportRun(view, kind) {
    if (!view.info) return null;
    let usage = {}, cost = 0, automatic = 0, asked = 0;
    for (const { event: { data, stage } } of view.trace.steps) {
      if (stage === 'retry-start') automatic++;
      if (stage === 'resume') asked++;
      if (!data?.usage) continue;
      usage = addUsage(usage, data.usage);
      cost += data.estimatedUsd === null ? NaN : data.estimatedUsd * 1e9;
    }
    return runText({ tab: tabNames[kind], ...view.info, started: view.info.startedAt, usage, cost: Object.keys(usage).length ? cost : NaN,
      steps: view.trace.export(), dropped: view.trace.dropped, retries: [automatic && `${automatic} automatic`, asked && `${asked} with Try again`].filter(Boolean).join(', ') || 'None', tests: view.record ? testsText(testResults(view.record, view.cards)) : '' });
  }
  return { get selected() { return selected; }, debugRun() {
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
      if (view.cancelRun) view.cancelRun('Workflow canceled when the reader closed.');
      else if (view.waiting) decline('Closing the reader canceled the extra searches.', 'canceled');
      else if (view.final) showFinal(view);
    }
  }, restore() {
    for (const view of Object.values(views)) {
      view.restored.hidden = !view.savedRecords;
      if (view.activity && view.savedRecords) view.activity.open = false;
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


import { overlap } from './compare.js';
import { shorten } from './evidence.js';
import { add, showMessage } from './messages.js';
import { maxFirst } from './searches.js';
import { showTopic } from './topic.js';

const waitSeconds = 7;
// How much of an answer is shown under its question, in characters, and when a card says it already.
const longestAnswer = 180, onTheCard = .6;
// Where the suggestions come from. The first is next to the questions, and the second is with the theme, in About this timeline.
const origins = { gemini: 'Suggested by Gemini', shorts: 'Suggested by Gemini', guess: 'FlipShorts’ own guess from the article text, not from Gemini. Check it before you search.' };
export const topicOrigins = {
  gemini: 'Worked out by Gemini from the article text.',
  shorts: 'The theme comes from Shorts please!, so the article was not sent again. The questions took one small Gemini request.',
  guess: origins.guess
};
const wholeStory = 'Anything new about this story';
const latestNews = (names) => `Latest news about ${names.join(' and ')}`;
const countOf = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

// The questions of Catch me up since..., from the first suggestion to the last answer. What was searched for each is in Debug. It is one block that changes state: open and
// editable before a run, showing the state of every question during it, and one line when it is done. Searches for questions that
// are still open are approved here too. They run when the countdown ends, unless the reader steps in. The countdown moves only
// while `watching()` says that it can be seen, in the block or in the slim bar that stands in for it.
export function createQuestions(parent, { describedBy, retry, jump, watching, approve, skip, hold: onHold = () => {}, shift = (change) => change() }) {
  const box = add(parent, 'section', '', 'questions');
  box.id = 'catchup-questions';
  const bar = add(box, 'div', '', 'questions-bar');
  const heading = add(bar, 'h2');
  heading.id = 'questions-title';
  heading.tabIndex = -1;
  box.setAttribute('aria-labelledby', heading.id);
  const body = add(box, 'div', '', 'questions-body');
  body.id = 'questions-body';
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'questions-toggle';
  toggle.setAttribute('aria-controls', body.id);
  toggle.addEventListener('click', () => {
    hand = body.hidden ? 'opened' : 'closed';
    shift(() => expand(body.hidden));
  });

  const status = add(body, 'p');
  status.id = 'catchup-search-status';
  status.setAttribute('role', 'status');
  // Between the title and the questions, so that it is there with the box open or closed.
  const approval = document.createElement('div');
  approval.className = 'approval';
  approval.hidden = true;
  bar.after(approval);
  const notice = add(approval, 'p');
  notice.id = 'approval-status';
  notice.setAttribute('role', 'status');
  // The closed box has room only for what is searched next. The line above is still read out, and with the box open the searches are next to their
  // questions.
  const nextTitle = add(approval, 'p', '', 'approval-next');
  const nextList = add(approval, 'ul', '', 'approval-list');
  // What is known about the article, in grey and only while Gemini writes the questions. The status line above says what happens, so this is not
  // read out by itself.
  const topic = add(body, 'div', '', 'topic topic-passing');
  topic.id = 'catchup-topic';
  topic.hidden = true;
  const origin = add(body, 'p');
  origin.id = 'catchup-search-origin';
  origin.setAttribute('role', 'status');
  const firstTitle = add(body, 'p', 'Searched first', 'question-group');
  const first = add(body, 'ol', '', 'search-list');
  const laterTitle = add(body, 'p', 'Searched after the first cards', 'question-group');
  const later = add(body, 'ol', '', 'search-list later-list');
  firstTitle.id = 'questions-first';
  laterTitle.id = 'questions-later';
  first.setAttribute('aria-labelledby', firstTitle.id);
  later.setAttribute('aria-labelledby', laterTitle.id);
  const placeholder = add(body, 'div', '', 'search-loading');
  placeholder.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 3; i++) add(placeholder, 'span');
  placeholder.hidden = true;
  const actions = add(body, 'div', '', 'search-actions');
  const button = (target, text, action, className) => {
    const control = add(target, 'button', text, className);
    control.type = 'button';
    control.addEventListener('click', action);
    return control;
  };
  const addSearch = button(actions, 'Add a search', () => addRow(first, {}).focus());
  const restore = button(actions, 'Restore suggestions', () => {
    fill();
    first.querySelector('textarea')?.focus();
  });
  const again = button(actions, 'Ask Gemini again', (event) => { if (event.isTrusted) retry(); });
  again.hidden = true;

  const steps = add(approval, 'div', '', 'approval-actions');
  const trusted = (action) => (event) => { if (event.isTrusted) action(); };
  const now = button(steps, 'Search now', trusted(() => go('button')), 'primary');
  const hold = button(steps, 'Pause', trusted(() => pause()));
  button(steps, 'Skip', trusted(() => { close(); skip(); }));
  // Stands in for the countdown while the reader is further down, among the cards.
  const slim = add(parent, 'div', '', 'approval-slim');
  slim.setAttribute('role', 'group');
  slim.setAttribute('aria-label', 'Extra searches');
  slim.hidden = true;
  const slimText = add(slim, 'span', '', 'approval-slim-text');
  const slimHold = button(slim, 'Pause', trusted(() => pause()));
  button(slim, 'Skip', trusted(() => { close(); skip(); }));
  button(slim, 'Questions', () => {
    hand = 'opened';
    expand(true);
    box.scrollIntoView({ block: 'start' });
    heading.focus({ preventScroll: true });
  }).setAttribute('aria-label', 'Back to the questions');
  const clocks = [steps, slim].map((target) => {
    const clock = target === slim ? document.createElement('span') : add(target, 'span');
    if (target === slim) slimText.after(clock);
    clock.className = 'approval-clock';
    clock.setAttribute('aria-hidden', 'true');
    return { clock, number: add(clock, 'span') };
  });

  // before: nothing has run for these questions. running, waiting and done follow a run.
  let phase = 'before';
  let suggested = [], known = [], edited = false;
  let marks = [], reviewed = false, pending = new Map(), checking = false;
  let offered = [], timer, left = 0, last = 0, seen = false;
  // What the reader did with the box in this run: opened or closed. From then on it is theirs.
  let hand = '';

  const rows = () => [...first.children, ...later.children];
  const fieldOf = (row) => row.querySelector('.question-edit textarea');
  const nextOf = (row) => row.querySelector('.question-next textarea');
  const values = () => [...first.children].map((row) => fieldOf(row).value.trim());

  function textField(target, value, { id, label, onInput }) {
    // A text area wraps, so the whole search stays visible. It still holds a single line.
    const input = add(target, 'textarea');
    input.rows = 1;
    input.maxLength = 100;
    input.autocomplete = 'off';
    input.dir = 'auto';
    input.value = value;
    if (id) input.id = id;
    if (label) input.setAttribute('aria-labelledby', label);
    input.addEventListener('keydown', (event) => { if (event.key === 'Enter') event.preventDefault(); });
    input.addEventListener('input', () => {
      if (/[\r\n]/.test(input.value)) input.value = input.value.replace(/\s*[\r\n]+\s*/g, ' ');
      input.removeAttribute('aria-invalid');
      onInput();
    });
    return input;
  }
  function addRow(list, { id = '', question = '', search = '', general = false, latest }) {
    const row = add(list, 'li');
    row.dataset.question = id;
    if (general) row.dataset.general = 'true';
    if (latest) row.dataset.latest = latestNews(latest);
    add(row, 'label', question).dir = 'auto';
    const edit = add(row, 'div', '', 'question-edit');
    const input = textField(edit, search, { onInput() {
      edited = true;
      update();
    } });
    input.placeholder = 'e.g. Reading room opening delay';
    input.setAttribute('aria-describedby', `${describedBy} ${status.id}`);
    const remove = button(edit, '×', () => {
      edited = true;
      const next = row.nextElementSibling ?? row.previousElementSibling;
      row.remove();
      update();
      ((next && fieldOf(next)) ?? addSearch).focus();
    }, 'search-remove');
    remove.title = question ? 'Remove this question' : 'Remove this search';
    update();
    return input;
  }
  function update() {
    for (const [i, row] of rows().entries()) {
      const input = fieldOf(row), label = row.querySelector('label');
      if (!input) continue;
      input.id = `catchup-search-${i + 1}`;
      label.htmlFor = input.id;
      const { question: id, general, latest } = row.dataset;
      if (!id) label.textContent = general ? wholeStory : latest ?? `Search ${i + 1}`;
      row.querySelector('.search-remove').setAttribute('aria-label', id ? `Remove question ${i + 1}` : general ? 'Remove the search for the whole story' : latest ? 'Remove the search for the latest news' : `Remove search ${i + 1}`);
    }
    addSearch.disabled = first.childElementCount >= maxFirst;
    restore.hidden = !suggested.length || !edited || rows().filter(fieldOf).map((row) => fieldOf(row).value.trim()).join('\n') === [...suggested, ...others()].map(({ search }) => search).join('\n');
    draw();
    box.dispatchEvent(new Event('change'));
  }
  const others = () => known.filter((item) => !suggested.includes(item));
  function fill() {
    edited = false;
    first.replaceChildren();
    later.replaceChildren();
    for (const item of suggested) addRow(first, item);
    for (const item of others()) addRow(later, item);
    update();
  }

  function draw() {
    for (const row of rows()) if (row.dataset.added) row.remove();
    for (const { id, question } of marks.filter(({ added }) => added)) {
      const row = add(later, 'li');
      row.dataset.question = id;
      row.dataset.added = 'true';
      add(row, 'p', question, 'question-text').dir = 'auto';
    }
    const total = rows().filter((row) => row.dataset.question).length;
    laterTitle.hidden = !later.childElementCount;
    firstTitle.hidden = !first.childElementCount || !later.childElementCount;
    for (const row of rows()) {
      row.querySelector('.question-mark')?.remove();
      row.querySelector('.question-answer')?.remove();
      const { question: id } = row.dataset;
      const mark = marks.find((item) => item.id === id);
      const asked = phase === 'waiting' && offered.some((item) => item.id === id);
      const state = phase === 'before' ? '' : asked ? 'asked' : mark?.card ? 'answered' : pending.has(id) || (phase === 'running' && !reviewed && row.parentElement === first) ? 'searching'
        : phase === 'running' && !reviewed ? 'later' : !id ? '' : !reviewed ? 'unchecked' : mark?.unclear ? 'unclear' : 'open';
      if (state) row.dataset.state = state;
      else delete row.dataset.state;
      if (!state) continue;
      const line = document.createElement('p');
      line.className = 'question-mark';
      row.querySelector('label, .question-text').after(line);
      if (state === 'answered') {
        button(line, `See card ${mark.card}`, () => jump(mark.answeredBy));
        if (mark.quote) {
          const quote = document.createElement('blockquote');
          quote.className = 'question-answer';
          line.after(quote);
          add(quote, 'p', `“${mark.quote}”`).dir = 'auto';
          add(quote, 'p', `From the source of card ${mark.card}`, 'question-from');
        }
      } else {
        line.textContent = { asked: `${mark?.card ? `See card ${mark.card}` : 'Nothing found yet'}. Searched next:`, searching: checking ? 'Checking the results…' : 'Searching…', later: 'Searched after the first cards',
          open: 'Nothing found yet', unclear: 'Not clear if a card is about this', unchecked: 'Not checked' }[state];
      }
      if (mark?.added) line.append(' · Added by the review');
    }
    const summary = phase === 'before' ? '' : phase === 'running' && !reviewed ? checking ? 'Checking…' : 'Searching…'
      : !reviewed ? 'Not checked' : !total ? 'None written' : '';
    const text = `Questions${summary ? ` · ${summary}` : ''}`;
    box.dataset.phase = phase;
    toggle.textContent = text;
    // Before a run there is nothing to fold away, so the title is only a title.
    if (phase === 'before') heading.textContent = text;
    else if (!heading.contains(toggle)) heading.replaceChildren(toggle);
    toggle.setAttribute('aria-expanded', String(!body.hidden));
  }
  function listNext() {
    nextList.replaceChildren();
    for (const { field } of filled()) add(nextList, 'li', field.value.trim()).dir = 'auto';
  }
  function expand(open) {
    if (!open) listNext();
    body.hidden = !open;
    box.dataset.open = String(open);
    toggle.setAttribute('aria-expanded', String(open));
    showSlim();
  }

  const inView = () => {
    const { top, bottom, height } = approval.getBoundingClientRect();
    return height > 0 && top >= 0 && bottom <= innerHeight;
  };
  const follows = () => rows().flatMap((row) => nextOf(row) ? [{ id: row.dataset.question, field: nextOf(row) }] : []);
  const filled = () => follows().filter(({ field }) => field.value.trim());
  function showSlim() {
    slim.hidden = phase !== 'waiting' || seen;
  }
  const observer = new IntersectionObserver((entries) => {
    seen = entries.at(-1).isIntersecting;
    showSlim();
  }, { threshold: .6 });
  function stop() {
    clearInterval(timer);
    timer = undefined;
    for (const { clock } of clocks) clock.hidden = true;
  }
  function pause(message = 'Paused. Nothing is sent until you select Search now.', kind = 'info') {
    stop();
    onHold();
    // The buttons stay in place, so keyboard focus is not lost.
    for (const control of [hold, slimHold]) {
      control.setAttribute('aria-disabled', 'true');
      control.textContent = 'Paused';
    }
    slimText.textContent = 'Paused. Nothing is sent.';
    nextTitle.textContent = 'Paused. Not sent yet:';
    showMessage(notice, kind, message);
  }
  function close() {
    stop();
    approval.hidden = true;
    offered = [];
    for (const row of rows()) row.querySelector('.question-next')?.remove();
    phase = 'done';
    draw();
    showSlim();
  }
  function go(how) {
    const searches = filled().map(({ id, field }) => ({ id, search: field.value.trim() }));
    if (!searches.length) return;
    // The fields stay until the searches were accepted, because one may need fixing.
    stop();
    now.disabled = true;
    approve(searches, how);
  }
  function tick() {
    const time = performance.now();
    // A sleeping computer or a frozen tab does not use up the reader's seconds.
    if (watching()) left -= Math.min(time - last, 300);
    last = time;
    for (const { number } of clocks) number.textContent = Math.max(1, Math.ceil(left / 1000));
    if (left <= 0) go('countdown');
  }
  // Seven seconds are too short to edit, or to reach a button with the keyboard.
  box.addEventListener('focusin', ({ target }) => { if (timer && (approval.contains(target) || target.closest('.question-next'))) pause(); });
  slim.addEventListener('focusin', ({ target }) => { if (timer && target.matches(':focus-visible')) pause(); });
  const typing = () => document.activeElement?.tagName === 'TEXTAREA' && box.contains(document.activeElement);

  update();
  return {
    box, bar, body,
    get values() { return values(); },
    // The search for the story as a whole, if the reader kept it.
    get general() { return fieldOf(first.querySelector('[data-general]') ?? document.createElement('li'))?.value.trim() ?? ''; },
    // The search for the latest news, if the reader kept it, also with other words.
    get latest() { return fieldOf(first.querySelector('[data-latest]') ?? document.createElement('li'))?.value.trim() ?? ''; },
    // Everything that would make another run different.
    get signature() { return rows().filter(fieldOf).map((row) => `${row.dataset.question}=${fieldOf(row).value.trim()}`).join('\n'); },
    get open() { return !body.hidden; },
    // The questions of the next run: all but those the reader removed. A removed one is not asked again behind their back.
    get questions() {
      return rows().flatMap((row) => {
        const item = known.find(({ id }) => id === row.dataset.question);
        const search = item && fieldOf(row)?.value.trim();
        return search === undefined ? [] : [{ id: item.id, question: item.question, search, ...(search === item.search ? {} : { typed: true }) }];
      });
    },
    wait(message, about) {
      showTopic(topic, about);
      placeholder.hidden = Boolean(first.childElementCount);
      again.hidden = true;
      showMessage(origin, 'info');
      showMessage(status, 'progress', message);
    },
    // Gemini is busy, and the same request follows shortly.
    busy(message) { showMessage(status, 'notice', message); },
    // `from` is gemini, shorts or guess. Searches the reader already typed are kept.
    show({ questions = [], search: general = '', latest, searches, from, problem }) {
      placeholder.hidden = topic.hidden = true;
      known = questions;
      suggested = searches.map((search) => questions.find((item) => item.search === search) ?? { id: '', search, general: search === general, latest: search === latest?.search ? latest.names : undefined });
      if (!edited) fill();
      // What the reader typed stays first, and Gemini's questions follow it.
      else for (const item of known) if (!rows().some((row) => row.dataset.question === item.id)) addRow(later, item);
      showMessage(origin, from === 'guess' ? 'notice' : 'info', searches.length ? `${origins[from]}${latest ? `${from === 'guess' ? '' : '.'} FlipShorts adds the search for the latest news.` : ''}` : '');
      showMessage(status, searches.length ? 'notice' : 'error', problem ? `Gemini could not ${general ? 'write the questions' : 'suggest searches'}. ${problem}${searches.length ? '' : ' Add your own search, or ask again.'}` : '');
      again.hidden = !problem;
      update();
    },
    skip(message) {
      placeholder.hidden = topic.hidden = again.hidden = true;
      showMessage(origin, 'info');
      showMessage(status, 'notice', message);
      update();
    },
    idle() {
      placeholder.hidden = topic.hidden = true;
      showMessage(status, 'info');
    },
    // A run starts with the first questions. Everything the last run said about them is cleared.
    start() {
      hand = '';
      if (phase === 'waiting') close();
      phase = 'running';
      marks = [];
      reviewed = checking = false;
      pending = new Map();
      draw();
      expand(true);
    },
    // The cards are there, and the review decides what they answer.
    check() {
      checking = true;
      draw();
    },
    // The first cards are there, so the box makes room for them, unless the reader opened it or is busy in it. Returns whether it did.
    tuck() {
      if (body.hidden || hand || body.contains(document.activeElement)) return false;
      expand(false);
      return true;
    },
    // A stopped run goes on. What is known about each question stays.
    resume(cards) {
      phase = 'running';
      checking = cards;
      draw();
    },
    // The extra searches are on their way.
    search(list) {
      if (phase === 'waiting') close();
      phase = 'running';
      checking = false;
      pending = new Map(list.map(({ id, search }) => [id, search]));
      draw();
    },
    // `cards` are in the order shown, so that a mark can name the number on the card.
    mark(record, cards = []) {
      reviewed = record?.review === 'done';
      if (reviewed && record.gap !== 'unchecked') pending = new Map();
      marks = (record?.questions ?? []).map((item) => {
        const index = reviewed ? cards.findIndex(({ id }) => id === item.answeredBy) : -1, answer = item.answerFrom ?? '';
        // The sentence of the source that answers it, unless the card says the same.
        const repeats = index >= 0 && overlap(answer, `${cards[index].heading} ${cards[index].copy}`) >= onTheCard;
        return { ...item, card: index + 1, quote: index >= 0 && answer && !repeats ? shorten(answer, longestAnswer) : '' };
      });
      draw();
    },
    // Asks before the extra searches. Each gets a field next to its question, and nothing on the page moves the reader.
    ask(list, unused = 0) {
      stop();
      offered = list;
      phase = 'waiting';
      pending = new Map();
      draw();
      for (const { id, search } of list) {
        const row = rows().find((item) => item.dataset.question === id);
        if (!row) continue;
        const next = add(row, 'div', '', 'question-next');
        const input = textField(next, search, { id: `approval-${id}`, onInput() { now.disabled = !filled().length; } });
        row.querySelector('.question-mark').id = `asked-${id}`;
        const label = row.querySelector('label, .question-text');
        label.id = `question-${id}`;
        input.setAttribute('aria-labelledby', `${label.id} asked-${id}`);
        input.setAttribute('aria-describedby', notice.id);
      }
      now.disabled = false;
      for (const control of [hold, slimHold]) {
        control.removeAttribute('aria-disabled');
        control.textContent = 'Pause';
      }
      listNext();
      nextTitle.textContent = 'TinyFish searches next:';
      approval.hidden = false;
      for (const { clock, number } of clocks) {
        clock.hidden = false;
        number.textContent = waitSeconds;
      }
      slimText.textContent = `${countOf(list.length, 'more search', 'more searches')} in`;
      showMessage(notice, 'info', `FlipShorts sends ${list.length === 1 ? 'this search' : `these ${list.length} searches`} to TinyFish in ${waitSeconds} seconds. Pause, edit or skip to stop that.${unused ? ` ${countOf(unused, 'result')} already found will get a card either way.` : ''}`);
      left = waitSeconds * 1000;
      last = performance.now();
      timer = setInterval(tick, 100);
      seen = inView();
      showSlim();
      // Observed anew, so that it reports even if the reader scrolled away before it first looked.
      observer.unobserve(approval);
      observer.observe(approval);
    },
    close,
    // The searches were not accepted. They come back paused, with the field to fix.
    refuse(message, index) {
      pause(message, 'error');
      now.disabled = false;
      expand(true);
      const field = filled()[index]?.field;
      if (field) {
        field.setAttribute('aria-invalid', 'true');
        field.focus();
      }
      approval.scrollIntoView({ block: 'nearest' });
    },
    // With a timeline to read, the block closes to one line, unless the reader is typing in it.
    finish(result, { fold = result } = {}) {
      if (phase === 'waiting') close();
      phase = result ? 'done' : marks.length && reviewed ? 'done' : 'before';
      pending = new Map();
      checking = false;
      draw();
      // A box that the reader opened or closed in this run stays that way.
      expand(hand ? hand === 'opened' : !fold || typing());
    },
    // Closes a finished block again, for a result that is shown once more.
    fold() {
      if (phase === 'done') expand(false);
    },
    // Marks the search that cannot be sent and returns its field.
    reject(index, question) {
      const row = question ? rows().find((item) => item.dataset.question === question) : first.children[index] ?? first.children[0];
      const field = (row && fieldOf(row)) ?? addRow(first, {});
      expand(true);
      field.setAttribute('aria-invalid', 'true');
      return field;
    }
  };
}

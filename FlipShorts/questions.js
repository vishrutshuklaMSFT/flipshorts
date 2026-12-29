import { add, showMessage } from './messages.js';
import { maxSearches } from './searches.js';

const waitSeconds = 7;
const origins = {
  gemini: 'Suggested by Gemini',
  shorts: 'The theme comes from Shorts please!, so the article was not sent again. The questions took one small Gemini request.',
  guess: 'FlipShorts’ own guess from the article text, not from Gemini. Check it before you search.'
};
const countOf = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

// The questions of Catch me up since..., from the first suggestion to the last answer. It is one block that changes state: open and
// editable before a run, showing the state of every question during it, and one line when it is done. Searches for questions that
// are still open are approved here too. They run when the countdown ends, unless the reader steps in. The countdown moves only
// while `watching()` says that it can be seen, in the block or in the slim bar that stands in for it.
export function createQuestions(parent, { describedBy, retry, jump, watching, approve, skip }) {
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
  toggle.addEventListener('click', () => { expand(body.hidden); });

  const status = add(body, 'p');
  status.id = 'catchup-search-status';
  status.setAttribute('role', 'status');
  const approval = add(body, 'div', '', 'approval');
  approval.hidden = true;
  const notice = add(approval, 'p');
  notice.id = 'approval-status';
  notice.setAttribute('role', 'status');
  const theme = add(body, 'p', '', 'search-theme');
  theme.id = 'catchup-theme';
  theme.dir = 'auto';
  theme.hidden = true;
  const origin = add(body, 'p');
  origin.id = 'catchup-search-origin';
  origin.setAttribute('role', 'status');
  const firstTitle = add(body, 'p', 'Searched first', 'question-group');
  const first = add(body, 'ol', '', 'search-list');
  const laterTitle = add(body, 'p', 'Searched only if still open', 'question-group');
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
  function addRow(list, { id = '', question = '', search = '' }) {
    const row = add(list, 'li');
    row.dataset.question = id;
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
      if (!row.dataset.question) label.textContent = `Search ${i + 1}`;
      row.querySelector('.search-remove').setAttribute('aria-label', row.dataset.question ? `Remove question ${i + 1}` : `Remove search ${i + 1}`);
    }
    addSearch.disabled = first.childElementCount >= maxSearches;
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

  // What each question's searches led to, in both rounds.
  function showTried(line, row, mark) {
    const { tried = [], card, fromReview } = mark ?? {};
    const next = pending.get(row.dataset.question);
    const all = next && !tried.some(({ search }) => search === next) ? [...tried, { search: next, running: true }] : tried;
    const found = card && fromReview;
    if ((!all.length && !found) || (!reviewed && all.length < 2)) return;
    // The search for the next run stays below it. It is never moved, because the reader may be typing in it.
    const list = document.createElement('ul');
    list.className = 'question-tried';
    line.after(list);
    for (const [i, { search, failed, running }] of all.entries()) {
      const result = running ? 'searching' : failed ? 'did not finish' : card && !found && i === tried.length - 1 ? 'answered' : 'no answer';
      const item = add(list, 'li', all.length > 1 ? i ? 'Then: ' : 'First: ' : 'Searched: ');
      add(item, 'q', search).dir = 'auto';
      item.append(` · ${result}`);
    }
    if (found) add(list, 'li', 'Answered by a result that was already found');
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
      row.querySelector('.question-tried')?.remove();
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
        const link = button(line, `Answered by card ${mark.card}`, () => jump(mark.answeredBy));
        link.setAttribute('aria-label', `Answered by card ${mark.card}. Go to the card.`);
      } else {
        line.textContent = { asked: 'Still open. Searched next:', searching: checking ? 'Checking the results…' : 'Searching…', later: 'Searched only if still open',
          open: 'Still open', unclear: 'Not clear if a card answers this', unchecked: 'Not checked' }[state];
      }
      if (mark?.added) line.append(' · Added by the review');
      if (id) showTried(line, row, mark);
    }
    const answered = marks.filter(({ card }) => card).length, unclear = marks.filter((mark) => !mark.card && mark.unclear).length;
    const summary = phase === 'before' ? '' : phase === 'running' && !reviewed ? checking ? 'Checking…' : 'Searching…'
      : reviewed && total ? `${answered} of ${total} answered${unclear ? `, ${unclear} unclear` : ''}${phase === 'done' ? '' : ' so far'}` : 'Not checked';
    const text = `Questions${summary ? ` · ${summary}` : ''}`;
    box.dataset.phase = phase;
    toggle.textContent = text;
    // Before a run there is nothing to fold away, so the title is only a title.
    if (phase === 'before') heading.textContent = text;
    else if (!heading.contains(toggle)) heading.replaceChildren(toggle);
    toggle.setAttribute('aria-expanded', String(!body.hidden));
  }
  function expand(open) {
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
    slim.hidden = phase !== 'waiting' || (seen && !body.hidden);
  }
  new IntersectionObserver((entries) => {
    seen = entries.at(-1).isIntersecting;
    showSlim();
  }, { threshold: .6 }).observe(approval);
  function stop() {
    clearInterval(timer);
    timer = undefined;
    for (const { clock } of clocks) clock.hidden = true;
  }
  function pause(message = 'Paused. Nothing is sent until you select Search now.', kind = 'info') {
    stop();
    // The buttons stay in place, so keyboard focus is not lost.
    for (const control of [hold, slimHold]) {
      control.setAttribute('aria-disabled', 'true');
      control.textContent = 'Paused';
    }
    slimText.textContent = 'Paused. Nothing is sent.';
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
    box, bar, body, theme, origin,
    get values() { return values(); },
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
    wait(message) {
      placeholder.hidden = Boolean(first.childElementCount);
      again.hidden = true;
      showMessage(origin, 'info');
      showMessage(status, 'progress', message);
    },
    // Gemini is busy, and the same request follows shortly.
    busy(message) { showMessage(status, 'notice', message); },
    showTheme(sentence = '') {
      theme.hidden = !sentence;
      theme.replaceChildren();
      if (!sentence) return;
      add(theme, 'span', 'Theme', 'search-theme-label');
      theme.append(sentence);
    },
    // `from` is gemini, shorts or guess. Searches the reader already typed are kept.
    show({ theme: sentence, questions = [], searches, from, problem }) {
      placeholder.hidden = true;
      known = questions;
      suggested = searches.map((search) => questions.find((item) => item.search === search) ?? { id: '', search });
      if (!edited) fill();
      // What the reader typed stays first, and Gemini's questions follow it.
      else for (const item of known) if (!rows().some((row) => row.dataset.question === item.id)) addRow(later, item);
      this.showTheme(sentence);
      showMessage(origin, from === 'guess' ? 'notice' : 'info', searches.length ? origins[from] : '');
      showMessage(status, searches.length ? 'notice' : 'error', problem ? `Gemini could not suggest searches. ${problem}${searches.length ? '' : ' Add your own search, or ask again.'}` : '');
      again.hidden = !problem;
      update();
    },
    skip(message) {
      placeholder.hidden = true;
      theme.hidden = again.hidden = true;
      showMessage(origin, 'info');
      showMessage(status, 'notice', message);
      update();
    },
    idle() {
      placeholder.hidden = true;
      showMessage(status, 'info');
    },
    // A run starts with the first questions. Everything the last run said about them is cleared.
    start() {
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
        const index = reviewed ? cards.findIndex(({ id }) => id === item.answeredBy) : -1;
        return { ...item, card: index + 1, fromReview: cards[index]?.added === 'review' };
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
      expand(!fold || typing());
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

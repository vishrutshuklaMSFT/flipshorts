import { add, showMessage } from './messages.js';
import { maxSearches } from './searches.js';

const origins = {
  gemini: 'Suggested by Gemini',
  shorts: 'Reused from Shorts please! No extra Gemini request.',
  guess: 'FlipShorts’ own guess from the article text, not from Gemini. Check it before you search.'
};

// The theme line and the questions of Catch me up since..., the first three with an editable search. Edits stay until the page is refreshed.
export function createSearchEditor(parent, { describedBy, retry, jump }) {
  const box = add(parent, 'section', '', 'search-editor');
  box.setAttribute('aria-label', 'What to look for');
  const status = add(box, 'p');
  status.id = 'catchup-search-status';
  status.setAttribute('role', 'status');
  const theme = add(box, 'p', '', 'search-theme');
  theme.id = 'catchup-theme';
  theme.dir = 'auto';
  theme.hidden = true;
  const origin = add(box, 'p');
  origin.id = 'catchup-search-origin';
  origin.setAttribute('role', 'status');
  const list = add(box, 'ol', '', 'search-list');
  const later = add(box, 'section', '', 'later-questions');
  later.hidden = true;
  const laterTitle = add(later, 'p', '', 'later-title');
  const laterList = add(later, 'ol');
  const placeholder = add(box, 'div', '', 'search-loading');
  placeholder.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 3; i++) add(placeholder, 'span');
  placeholder.hidden = true;
  const actions = add(box, 'div', '', 'search-actions');
  const button = (text, action) => {
    const control = add(actions, 'button', text);
    control.type = 'button';
    control.addEventListener('click', action);
    return control;
  };
  const addSearch = button('Add a search', () => addField('').focus());
  const restore = button('Restore suggestions', () => {
    fill();
    list.querySelector('textarea')?.focus();
  });
  const again = button('Ask Gemini again', (event) => { if (event.isTrusted) retry(); });
  let suggested = [];
  let known = [];
  let marks = [];
  let edited = false;

  const inputs = () => [...list.querySelectorAll('textarea')];
  const values = () => inputs().map(({ value }) => value.trim());
  function update() {
    for (const [i, row] of [...list.children].entries()) {
      const input = row.querySelector('textarea');
      input.id = `catchup-search-${i + 1}`;
      row.querySelector('label').htmlFor = input.id;
      const question = known.find(({ id }) => id === row.dataset.question);
      row.querySelector('label').textContent = question?.question ?? `Search ${i + 1}`;
      row.querySelector('.search-remove').setAttribute('aria-label', question ? `Remove question ${i + 1}` : `Remove search ${i + 1}`);
    }
    showMarks();
    addSearch.disabled = list.childElementCount >= maxSearches;
    restore.hidden = !suggested.length || values().filter(Boolean).join('\n') === suggested.map(({ search }) => search).join('\n');
    box.dispatchEvent(new Event('change'));
  }
  // After a run, every question says which card answers it, or that it is still open. The review may have added some.
  function showMarks() {
    const rows = [...list.children];
    laterList.replaceChildren();
    for (const { id, question, search } of [...known.filter((item) => !suggested.includes(item)), ...marks.filter(({ added }) => added)]) {
      const row = add(laterList, 'li');
      row.dataset.question = id;
      add(row, 'span', question).dir = 'auto';
      if (search) add(row, 'span', `Search: ${search}`, 'hint');
      rows.push(row);
    }
    later.hidden = !laterList.childElementCount;
    laterTitle.textContent = marks.length ? 'More questions' : 'Searched next if they are still open';
    for (const row of rows) {
      row.querySelector('.question-mark')?.remove();
      const mark = marks.find(({ id }) => id === row.dataset.question);
      if (!mark) continue;
      const line = add(row, 'p', '', 'question-mark');
      line.dataset.state = mark.card ? mark.doubt ? 'doubt' : 'answered' : 'open';
      if (!mark.card) line.textContent = 'Still open';
      else {
        const link = add(line, 'button', `Answered by card ${mark.card}${mark.doubt ? ', which is in doubt' : ''}`);
        link.type = 'button';
        link.addEventListener('click', () => jump(mark.answeredBy));
      }
      if (mark.added) line.append(' · Added by the review');
    }
  }
  function addField(value, question = '') {
    const row = add(list, 'li');
    row.dataset.question = question;
    add(row, 'label').dir = 'auto';
    // A text area wraps, so the whole search stays visible. It still holds a single line.
    const input = add(row, 'textarea');
    input.rows = 1;
    input.maxLength = 100;
    input.autocomplete = 'off';
    input.dir = 'auto';
    input.placeholder = 'e.g. Reading room opening delay';
    input.value = value;
    input.setAttribute('aria-describedby', `${describedBy} ${status.id}`);
    input.addEventListener('keydown', (event) => { if (event.key === 'Enter') event.preventDefault(); });
    input.addEventListener('input', () => {
      if (/[\r\n]/.test(input.value)) input.value = input.value.replace(/\s*[\r\n]+\s*/g, ' ');
      edited = true;
      input.removeAttribute('aria-invalid');
      update();
    });
    const remove = add(row, 'button', '×', 'search-remove');
    remove.type = 'button';
    remove.title = 'Remove this search';
    remove.addEventListener('click', () => {
      edited = true;
      const next = row.nextElementSibling ?? row.previousElementSibling;
      row.remove();
      update();
      (next?.querySelector('textarea') ?? addSearch).focus();
    });
    update();
    return input;
  }
  function fill() {
    edited = false;
    list.replaceChildren();
    for (const { search, id } of suggested) addField(search, id);
    update();
  }
  again.hidden = true;
  update();
  return {
    box,
    get values() { return values(); },
    get edited() { return edited; },
    // The questions of the next run: all but those the reader removed. A removed one is not asked again behind their back.
    get questions() {
      const kept = new Set([...list.children].map((row) => row.dataset.question));
      return known.filter((item) => !suggested.includes(item) || kept.has(item.id)).map(({ id, question, search }) => ({ id, question, search }));
    },
    // `cards` are in the order shown, so that a mark can name the number on the card.
    mark(questions = [], cards = []) {
      marks = questions.map((item) => {
        const index = cards.findIndex(({ id }) => id === item.answeredBy);
        return { ...item, card: index + 1, doubt: Boolean(cards[index]?.problem) };
      });
      showMarks();
    },
    wait(message) {
      placeholder.hidden = Boolean(list.childElementCount);
      theme.hidden = again.hidden = true;
      showMessage(origin, 'info');
      showMessage(status, 'progress', message);
    },
    // Gemini is busy, and the same request follows shortly.
    busy(message) { showMessage(status, 'notice', message); },
    // `from` is gemini, shorts or guess. Searches the reader already typed are kept.
    show({ theme: sentence, questions = [], searches, from, problem }) {
      placeholder.hidden = true;
      known = questions;
      suggested = searches.map((search) => questions.find((item) => item.search === search) ?? { id: '', search });
      if (!edited) fill();
      theme.hidden = !sentence;
      theme.replaceChildren();
      if (sentence) {
        add(theme, 'span', 'Theme', 'search-theme-label');
        theme.append(sentence);
      }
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
    // Marks the search that cannot be sent and returns its field.
    reject(index) {
      const field = inputs()[index] ?? inputs()[0] ?? addField('');
      field.setAttribute('aria-invalid', 'true');
      return field;
    }
  };
}

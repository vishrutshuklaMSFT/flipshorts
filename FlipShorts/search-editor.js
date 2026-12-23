import { add, showMessage } from './messages.js';
import { maxSearches } from './searches.js';

const origins = {
  gemini: 'Suggested by Gemini',
  shorts: 'Reused from Shorts please! No extra Gemini request.',
  guess: 'FlipShorts’ own guess from the article text, not from Gemini. Check it before you search.'
};

// The theme line and the editable searches of Catch me up since.... Edits stay until the page is refreshed.
export function createSearchEditor(parent, { describedBy, retry }) {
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
    fill(suggested);
    list.querySelector('textarea')?.focus();
  });
  const again = button('Ask Gemini again', (event) => { if (event.isTrusted) retry(); });
  let suggested = [];
  let edited = false;

  const inputs = () => [...list.querySelectorAll('textarea')];
  const values = () => inputs().map(({ value }) => value.trim());
  function update() {
    for (const [i, row] of [...list.children].entries()) {
      const input = row.querySelector('textarea');
      input.id = `catchup-search-${i + 1}`;
      row.querySelector('label').htmlFor = input.id;
      row.querySelector('label').textContent = `Search ${i + 1}`;
      row.querySelector('button').setAttribute('aria-label', `Remove search ${i + 1}`);
    }
    addSearch.disabled = list.childElementCount >= maxSearches;
    restore.hidden = !suggested.length || values().filter(Boolean).join('\n') === suggested.join('\n');
    box.dispatchEvent(new Event('change'));
  }
  function addField(value) {
    const row = add(list, 'li');
    add(row, 'label');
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
  function fill(searches) {
    edited = false;
    list.replaceChildren();
    for (const search of searches) addField(search);
    update();
  }
  again.hidden = true;
  update();
  return {
    box,
    get values() { return values(); },
    get edited() { return edited; },
    wait(message) {
      placeholder.hidden = Boolean(list.childElementCount);
      theme.hidden = again.hidden = true;
      showMessage(origin, 'info');
      showMessage(status, 'progress', message);
    },
    // `from` is gemini, shorts or guess. Searches the reader already typed are kept.
    show({ theme: sentence, searches, from, problem }) {
      placeholder.hidden = true;
      suggested = searches;
      if (!edited) fill(searches);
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

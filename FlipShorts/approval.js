import { add, showMessage } from './messages.js';

const waitSeconds = 7;

// The extra searches Gemini suggests after its review. They run when the countdown ends, unless the reader steps in.
// The countdown moves only while `watching()` says the box can be seen, so nothing is sent behind the reader's back.
export function createApproval(parent, { watching, approve, skip }) {
  const box = add(parent, 'section', '', 'approval');
  box.hidden = true;
  const title = add(box, 'h2', 'Still unanswered');
  title.id = 'approval-title';
  box.setAttribute('aria-labelledby', title.id);
  const status = add(box, 'p');
  status.id = 'approval-status';
  status.setAttribute('role', 'status');
  const list = add(box, 'ol', '', 'search-list');
  const actions = add(box, 'div', '', 'approval-actions');
  const button = (text, action, className) => {
    const control = add(actions, 'button', text, className);
    control.type = 'button';
    control.addEventListener('click', (event) => { if (event.isTrusted) action(); });
    return control;
  };
  const now = button('Search now', () => go('button'), 'primary');
  button('Skip', () => { close(); skip(); });
  const hold = button('Pause', () => pause());
  const clock = add(actions, 'span', '', 'approval-clock');
  clock.setAttribute('aria-hidden', 'true');
  const number = add(clock, 'span');
  let timer, left = 0, last = 0;

  const rows = () => [...list.children].map((row) => ({ id: row.dataset.question, field: row.querySelector('textarea') }));
  const filled = () => rows().filter(({ field }) => field.value.trim());
  function stop() {
    clearInterval(timer);
    timer = undefined;
    clock.hidden = true;
  }
  function pause(message = 'Paused. Nothing is sent until you select Search now.', kind = 'info') {
    stop();
    // The button stays in place, so keyboard focus is not lost.
    hold.setAttribute('aria-disabled', 'true');
    hold.textContent = 'Paused';
    showMessage(status, kind, message);
  }
  function close() {
    stop();
    box.hidden = true;
  }
  function go(how) {
    const searches = filled().map(({ id, field }) => ({ id, search: field.value.trim() }));
    if (!searches.length) return;
    close();
    approve(searches, how);
  }
  function tick() {
    const time = performance.now();
    // A sleeping computer or a frozen tab does not use up the reader's seconds.
    if (watching()) left -= Math.min(time - last, 300);
    last = time;
    number.textContent = Math.max(1, Math.ceil(left / 1000));
    if (left <= 0) go('countdown');
  }
  box.addEventListener('focusin', () => { if (timer) pause(); });

  return {
    open(offered, unused = 0) {
      stop();
      list.replaceChildren();
      for (const { id, question, search } of offered) {
        const row = add(list, 'li');
        row.dataset.question = id;
        const label = add(row, 'label', question);
        label.dir = 'auto';
        const field = add(row, 'textarea');
        field.id = `approval-${id}`;
        label.htmlFor = field.id;
        field.rows = 1;
        field.maxLength = 100;
        field.autocomplete = 'off';
        field.dir = 'auto';
        field.value = search;
        field.setAttribute('aria-describedby', status.id);
        field.addEventListener('keydown', (event) => { if (event.key === 'Enter') event.preventDefault(); });
        field.addEventListener('input', () => {
          if (/[\r\n]/.test(field.value)) field.value = field.value.replace(/\s*[\r\n]+\s*/g, ' ');
          field.removeAttribute('aria-invalid');
          now.disabled = !filled().length;
        });
      }
      now.disabled = false;
      hold.removeAttribute('aria-disabled');
      hold.textContent = 'Pause';
      box.hidden = clock.hidden = false;
      number.textContent = waitSeconds;
      showMessage(status, 'info', `FlipShorts sends ${offered.length === 1 ? 'this search' : `these ${offered.length} searches`} to TinyFish in ${waitSeconds} seconds. Pause, edit or skip to stop that.${unused ? ` ${unused} ${unused === 1 ? 'result' : 'results'} already found will get a card either way.` : ''}`);
      left = waitSeconds * 1000;
      last = performance.now();
      timer = setInterval(tick, 100);
      box.scrollIntoView({ block: 'nearest' });
    },
    close,
    // The searches were not accepted. The box comes back paused, with the field to fix.
    reject(message, index) {
      box.hidden = false;
      pause(message, 'error');
      const field = filled()[index]?.field;
      if (field) {
        field.setAttribute('aria-invalid', 'true');
        field.focus();
      }
      box.scrollIntoView({ block: 'nearest' });
    }
  };
}

const sentences = new Intl.Segmenter('en', { granularity: 'sentence' });
const headlined = new Set(['error', 'notice', 'cancelled']);

export function add(parent, tag, text = '', className = '') {
  const element = document.createElement(tag);
  element.textContent = text;
  if (className) element.className = className;
  parent.append(element);
  return element;
}

export const seconds = (ms) => `${(ms / 1000).toFixed(1)} s`;

// The caller says what kind of message this is: error, notice, detail, info, cancelled or progress. The wording only
// decides the layout, where the first sentence of a problem is its headline. Icons are drawn by CSS and never read out.
export function showMessage(element, kind, text = '', { icon, focus = false } = {}) {
  element.replaceChildren();
  element.classList.toggle('message', Boolean(text));
  delete element.dataset.icon;
  if (!text) {
    delete element.dataset.kind;
    return;
  }
  element.dataset.kind = kind;
  if (icon) element.dataset.icon = icon;
  // Moving focus reads the message out, so its live region stays quiet to avoid saying it twice.
  if (focus) element.setAttribute('aria-live', 'off');
  else element.removeAttribute('aria-live');
  const [first] = headlined.has(kind) ? sentences.segment(text) : [];
  if (!first) {
    element.textContent = text;
    return;
  }
  add(element, 'strong', first.segment);
  if (first.segment.length < text.length) add(element, 'span', text.slice(first.segment.length));
}

export function showStart(element, date) {
  showMessage(element, 'detail', 'Started ', { icon: 'time' });
  const time = add(element, 'time', new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'medium' }).format(date));
  time.dateTime = time.title = date.toISOString();
  add(element, 'span', ' · step times count from here');
}

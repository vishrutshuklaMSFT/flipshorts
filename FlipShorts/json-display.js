import { copyText } from './clipboard.js';
import { add } from './messages.js';

export function formatJsonSource(text) {
  try { JSON.parse(text); }
  catch (error) {
    if (error instanceof SyntaxError) return undefined;
    throw error;
  }
  // Change only whitespace between tokens: keep escapes, duplicate keys and exact number literals.
  const tokens = text.match(/"(?:[^"\\]|\\[\s\S])*"|[{}\[\],:]|[^\s{}\[\],:"]+/g);
  let depth = 0;
  const indent = () => '\n' + '  '.repeat(Math.min(depth, 20));
  return tokens.map((token, index) => {
    const previous = tokens[index - 1];
    if (token === '}' || token === ']') {
      depth--;
      return previous === '{' || previous === '[' ? token : indent() + token;
    }
    const prefix = previous === '{' || previous === '[' || previous === ',' ? indent() : previous === ':' ? ' ' : '';
    if (token === '{' || token === '[') depth++;
    return prefix + token;
  }).join('');
}

export const formattedJsonNote = 'Formatted for readability. Only whitespace outside strings is changed.';
export const rawJsonNote = 'Exact captured text, including its original whitespace and escapes.';

const tokens = /"(?:[^"\\]|\\[\s\S])*"|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|\b(?:true|false|null)\b|[{}\[\],:]/g;
const colorLimit = 400000;

// Payloads hold untrusted web text, so every token goes in as text and only its class is chosen here.
export function colorJson(element, text) {
  if (text.length > colorLimit) {
    element.textContent = text;
    return;
  }
  const colored = document.createDocumentFragment();
  let end = 0;
  let count = 0;
  for (const match of text.matchAll(tokens)) {
    if (++count > 30000) break;
    const [token] = match;
    if (match.index > end) colored.append(text.slice(end, match.index));
    end = match.index + token.length;
    const span = document.createElement('span');
    span.className = token[0] === '"' ? /^\s*:/.test(text.slice(end, end + 40)) ? 'json-key' : 'json-string'
      : /^[-\d]/.test(token) ? 'json-number' : /^[a-z]/.test(token) ? 'json-literal' : 'json-mark';
    span.textContent = token;
    colored.append(span);
  }
  if (end < text.length) colored.append(text.slice(end));
  element.replaceChildren(colored);
}

const copyIcon = 'M9 9h10v11H9zM5 15V4h10';
const doneIcon = 'm5 12.5 4.5 4.5L19 7.5';
function drawIcon(control, path) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const line = document.createElementNS(svg.namespaceURI, 'path');
  line.setAttribute('d', path);
  svg.append(line);
  control.replaceChildren(svg);
}

// A code block with a Copy button that stays in its corner while the text scrolls.
export function codeBlock(parent, name, className = '') {
  const box = add(parent, 'div', '', 'json-block');
  const pre = add(box, 'pre', '', `debug-raw ${className}`.trim());
  pre.tabIndex = 0;
  const copy = add(box, 'button', '', 'json-copy');
  copy.type = 'button';
  copy.title = 'Copy';
  drawIcon(copy, copyIcon);
  const note = add(box, 'span', '', 'json-copy-note');
  note.setAttribute('role', 'status');
  let text = '';
  let timer;
  copy.addEventListener('click', async () => {
    const copied = await copyText(text);
    if (copied) {
      drawIcon(copy, doneIcon);
      note.textContent = 'Copied';
    } else {
      getSelection().selectAllChildren(pre);
      note.textContent = 'Chrome blocked copying here. The text is selected: press Ctrl+C.';
    }
    clearTimeout(timer);
    timer = setTimeout(() => {
      note.textContent = '';
      drawIcon(copy, copyIcon);
    }, copied ? 1600 : 6000);
  });
  const block = {
    box, pre, copy,
    get text() { return text; },
    rename(value) { copy.setAttribute('aria-label', `Copy ${value}`); },
    show(value, colored = true) {
      const selection = getSelection();
      const selected = !selection.isCollapsed && pre.contains(selection.anchorNode);
      const same = value === text;
      text = value;
      copy.hidden = !value;
      if (colored) colorJson(pre, value);
      else pre.textContent = value;
      // Coloring replaces the text nodes, which would drop a selection offered for manual copying.
      if (selected && same) selection.selectAllChildren(pre);
    }
  };
  block.rename(name);
  block.show('');
  return block;
}

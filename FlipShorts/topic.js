import { add } from './messages.js';

// What Gemini worked out about the article: its theme, the names it is about, and the facts it already reports. A part without content is left
// out. Returns whether there is anything to show.
export function showTopic(target, { theme = '', specifics = [], covered = [] } = {}) {
  target.replaceChildren();
  if (theme) {
    add(target, 'h3', 'Theme');
    add(target, 'p', theme, 'topic-theme').dir = 'auto';
  }
  for (const [title, items, className] of [['Topics and names', specifics, 'topic-names'], ['What the article already says', covered, 'topic-facts']]) {
    if (!items.length) continue;
    add(target, 'h3', title);
    const list = add(target, 'ul', '', className);
    for (const item of items) add(list, 'li', item).dir = 'auto';
  }
  target.hidden = !target.childElementCount;
  return !target.hidden;
}

import { cardList, checkedBy, searchHistory, testResults } from './checks.js';
import { add } from './messages.js';

const icons = { Passed: '✓', Fixed: '✎', Warning: '!', Failed: '×', 'Not run': '–' };

// The tests of the latest run, at the top of Debug.
export function createTests(parent) {
  const box = add(parent, 'section', '', 'tests');
  const title = add(box, 'h2', 'Tests');
  title.id = 'tests-title';
  box.setAttribute('aria-labelledby', title.id);
  const total = add(box, 'p', '', 'hint');
  const list = add(box, 'ul');
  const history = add(parent, 'details', '', 'options search-history');
  add(history, 'summary', 'Questions and searches');
  const asked = add(history, 'ol');
  function show(record, cards) {
    const results = record && testResults(record, cards);
    list.replaceChildren();
    asked.replaceChildren();
    history.hidden = !record?.questions.length;
    for (const { question, result, searches } of record ? searchHistory(record, cards) : []) {
      const row = add(asked, 'li');
      add(row, 'strong', question).dir = 'auto';
      add(row, 'p', result);
      for (const line of searches.length ? searches : ['Not searched']) add(row, 'p', line, 'hint').dir = 'auto';
    }
    total.textContent = results ? Object.keys(icons).flatMap((result) => {
      const count = results.filter((item) => item.result === result).length;
      return count ? [`${count} ${result.toLowerCase()}`] : [];
    }).join(' · ') : 'Twelve checks run on the cards of each timeline. No run yet.';
    for (const item of results ?? []) {
      const { id, name, checks, by, result, action } = item;
      const row = add(list, 'li');
      row.dataset.test = id;
      const head = add(row, 'p', '', 'test-head');
      const badge = add(head, 'span', '', 'test-badge');
      badge.dataset.result = result;
      add(badge, 'span', icons[result]).setAttribute('aria-hidden', 'true');
      badge.append(` ${result}`);
      add(head, 'strong', name);
      add(row, 'p', `${checks} ${checkedBy[by]}.`, 'hint');
      const what = add(row, 'p', '', 'test-action');
      if (cardList(item)) add(what, 'strong', cardList(item));
      what.append(action);
    }
  }
  show();
  return { show };
}

import { add, showMessage } from './messages.js';

// Gemini's own short summary of its thinking. Every tab shows it the same way, directly below the cards.
export function createNote(parent) {
  const box = add(parent, 'section', '', 'gemini-note');
  box.hidden = true;
  const details = add(box, 'details', '', 'options');
  details.open = true;
  add(details, 'summary', 'Gemini’s notes');
  add(details, 'p', 'A short note from Gemini on how it made your cards.', 'hint');
  const body = add(details, 'div', '', 'gemini-note-text');
  body.dir = 'auto';
  const none = add(box, 'p');
  showMessage(none, 'info', 'Gemini didn’t send a note for this run.');
  return {
    // Notes: what Gemini sent so far. Missing: the run asked for notes, finished, and got none.
    show(notes = [], missing = false) {
      const sent = notes.filter(({ text }) => text?.trim());
      box.hidden = !sent.length && !missing;
      details.hidden = !sent.length;
      none.hidden = Boolean(sent.length) || !missing;
      body.replaceChildren();
      for (const { turn, text, cut } of sent) {
        const note = add(body, 'p');
        if (turn && sent.length > 1) add(note, 'strong', `${typeof turn === 'number' ? `Turn ${turn}` : turn} `);
        note.append(text);
        if (cut) add(body, 'p', 'This note was longer. FlipShorts shows its first 20,000 characters.', 'hint');
      }
    }
  };
}

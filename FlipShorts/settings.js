import { geminiModels } from './contract.js';
import { showMessage } from './messages.js';

const loadStatus = document.querySelector('#settings-status');
const inline = window.parent !== window && location.search === '?inline';
const ready = 'A session-only key is saved. Leave blank to keep it.';
const empty = 'The key is saved only for this Chrome session.';
const keyLimit = 2048;

function notifyReader(type) {
  // Settings can be opened on its own with no reader to notify.
  chrome.runtime.sendMessage({ type }, () => { void chrome.runtime.lastError; });
}

try {
  const config = await chrome.runtime.sendMessage({ type: 'flipshorts:settings-status' });
  if (!config || config.error || !Object.hasOwn(geminiModels, config.model)) {
    throw new Error(config?.error ?? 'Could not load FlipShorts settings.');
  }
  await chrome.storage.session.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' });
  const template = document.querySelector('#settings-fields');
  const form = template.content.querySelector('form');
  template.replaceWith(form);
  const tinyTemplate = document.querySelector('#tinyfish-fields');
  const tinyForm = tinyTemplate.content.querySelector('form');
  tinyTemplate.replaceWith(tinyForm);
  const tinyKey = tinyForm.querySelector('#tinyfish-key');
  const tinyState = tinyForm.querySelector('#tinyfish-key-state');
  const tinyClear = tinyForm.querySelector('#clear-tinyfish-key');
  const tinySave = tinyForm.querySelector('[type=submit]');
  const tinyStatus = tinyForm.querySelector('#tinyfish-status');
  const key = form.querySelector('#key');
  const model = form.querySelector('#model');
  const state = form.querySelector('#key-state');
  const clear = form.querySelector('#clear-key');
  const save = form.querySelector('[type=submit]');
  const geminiStatus = form.querySelector('#gemini-status');
  const notes = form.querySelector('#gemini-notes');
  const notesStatus = form.querySelector('#notes-status');
  const autoSearch = tinyForm.querySelector('#auto-search');
  const autoSearchStatus = tinyForm.querySelector('#auto-search-status');
  const sourcePages = tinyForm.querySelector('#source-pages');
  const sourcePagesStatus = tinyForm.querySelector('#source-pages-status');
  let hasKey = config.hasKey;
  let hasTinyKey = config.hasTinyFishKey;
  let busy = false;
  let blockedPaste = false;
  let blockedTinyPaste = false;
  const updateKeyState = () => {
    state.textContent = hasKey ? ready : empty;
    clear.disabled = busy || !hasKey;
    tinyState.textContent = hasTinyKey ? ready : `${empty} Used only by Catch me up.`;
    tinyClear.disabled = busy || !hasTinyKey;
  };
  const setBusy = (value) => {
    busy = value;
    for (const control of [save, key, model, tinySave, tinyKey]) control.disabled = busy;
    updateKeyState();
  };
  const feedbackFor = (control) => control === tinyKey ? tinyStatus : geminiStatus;
  function errorAt(control, message) {
    const status = feedbackFor(control);
    control.setAttribute('aria-invalid', 'true');
    control.setAttribute('aria-errormessage', status.id);
    showMessage(status, 'error', message);
    control.focus();
    status.scrollIntoView({ block: 'nearest' });
  }
  for (const control of [key, model, tinyKey]) {
    control.addEventListener('input', () => {
      if (control === key) blockedPaste = false;
      if (control === tinyKey) blockedTinyPaste = false;
      if (control.getAttribute('aria-invalid') === 'true') showMessage(feedbackFor(control), 'info');
      control.removeAttribute('aria-invalid');
      control.removeAttribute('aria-errormessage');
    });
  }
  // Native password inputs can remove line breaks before the submit handler sees them.
  key.addEventListener('paste', (event) => {
    if (!event.isTrusted || !event.clipboardData) return;
    const text = event.clipboardData.getData('text/plain');
    if (/[\r\n]/.test(text.trim())) {
      event.preventDefault();
      blockedPaste = true;
      errorAt(key, 'Paste only the API key string from Google AI Studio, on a single line.');
    }
  });
  tinyKey.addEventListener('paste', (event) => {
    if (!event.isTrusted || !event.clipboardData) return;
    if (/[\r\n]/.test(event.clipboardData.getData('text/plain').trim())) {
      event.preventDefault();
      blockedTinyPaste = true;
      errorAt(tinyKey, 'Paste only the TinyFish key, on a single line.');
    }
  });
  for (const [value, label] of Object.entries(geminiModels)) model.add(new Option(label, value));
  model.value = config.model;
  notes.checked = config.notes === true;
  autoSearch.checked = config.autoSearch === true;
  sourcePages.checked = config.sourcePages !== false;
  // Like any switch these take effect at once, and they do not need a key.
  for (const [control, name, status] of [[notes, 'geminiNotes', notesStatus], [autoSearch, 'autoSearch', autoSearchStatus], [sourcePages, 'sourcePages', sourcePagesStatus]]) {
    control.addEventListener('change', async () => {
      const on = control.checked;
      try {
        await chrome.storage.local.set({ [name]: on });
        showMessage(status, 'detail', on ? 'On for your next run.' : 'Off for your next run.');
      } catch {
        control.checked = !on;
        showMessage(status, 'error', 'Could not save this setting. Reopen Settings and try again.');
      }
    });
  }
  updateKeyState();
  showMessage(loadStatus, 'info');
  if (inline) key.focus();
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!event.isTrusted || busy) return;
    const supplied = key.value;
    const nextKey = supplied.replace(/^[ \t\r\n]+|[ \t\r\n]+$/g, '');
    const nextModel = model.value;
    if (!Object.hasOwn(geminiModels, nextModel)) {
      errorAt(model, 'Choose a Gemini model from the dropdown before saving.');
      return;
    }
    if (blockedPaste) {
      errorAt(key, 'Paste only the API key string from Google AI Studio, on a single line.');
      return;
    }
    if (!nextKey && !hasKey) {
      errorAt(key, 'Paste your API key string from Google AI Studio before saving.');
      return;
    }
    if (nextKey.length > keyLimit) {
      errorAt(key, 'The pasted value is too long. Copy only the API key string from Google AI Studio.');
      return;
    }
    if (/[^\x21-\x7e]/.test(nextKey)) {
      errorAt(key, 'Paste only the API key string from Google AI Studio, without spaces, line breaks or hidden characters.');
      return;
    }
    if (/^(?:(?:GEMINI_API_KEY|GOOGLE_API_KEY|x-goog-api-key)[=:]|https?:\/\/|["'`{\[])/i.test(nextKey)) {
      errorAt(key, 'Paste the key itself, not a URL, quoted value, configuration file or variable assignment.');
      return;
    }
    setBusy(true);
    try {
      if (nextModel !== config.model) {
        await chrome.storage.local.set({ model: nextModel });
        config.model = nextModel;
      }
      if (nextKey) await chrome.storage.session.set({ geminiKey: nextKey });
      key.value = '';
      hasKey = true;
      updateKeyState();
      showMessage(geminiStatus, 'detail', nextKey ? 'Gemini key saved for this Chrome session. Gemini has not checked it yet.' : 'Gemini settings saved. Existing session key kept.');
      notifyReader('flipshorts:settings-saved');
    } catch {
      showMessage(geminiStatus, 'error', 'Could not save all Gemini settings. Reopen Settings and try again.');
    } finally {
      setBusy(false);
      save.focus({ preventScroll: true });
    }
  });
  clear.addEventListener('click', async (event) => {
    if (!event.isTrusted || busy) return;
    setBusy(true);
    try {
      await chrome.storage.session.remove('geminiKey');
      key.value = '';
      blockedPaste = false;
      key.removeAttribute('aria-invalid');
      key.removeAttribute('aria-errormessage');
      hasKey = false;
      updateKeyState();
      showMessage(geminiStatus, 'detail', 'Gemini session key cleared.');
      notifyReader('flipshorts:key-cleared');
    } catch {
      showMessage(geminiStatus, 'error', 'Could not clear the Gemini key. Restart Chrome to clear the session.');
    } finally {
      setBusy(false);
      key.focus();
    }
  });
  tinyForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!event.isTrusted || busy) return;
    const nextKey = tinyKey.value.trim();
    if (blockedTinyPaste || !nextKey || nextKey.length > keyLimit || /[^\x21-\x7e]/.test(nextKey) ||
        /^(?:TINYFISH_API_KEY\s*[=:]|X-API-Key\s*[=:]|https?:\/\/|["'`{\[])/i.test(nextKey)) {
      errorAt(tinyKey, 'Paste only the TinyFish Search API key, without spaces, line breaks or a variable name.');
      return;
    }
    setBusy(true);
    try {
      await chrome.storage.session.set({ tinyFishKey: nextKey });
      tinyKey.value = '';
      hasTinyKey = true;
      showMessage(tinyStatus, 'detail', 'TinyFish key saved for this Chrome session. TinyFish has not checked it yet.');
    } catch {
      showMessage(tinyStatus, 'error', 'Could not save the TinyFish key. Reopen Settings and try again.');
    } finally {
      setBusy(false);
      tinyKey.focus();
    }
  });
  tinyClear.addEventListener('click', async (event) => {
    if (!event.isTrusted || busy) return;
    setBusy(true);
    try {
      await chrome.storage.session.remove('tinyFishKey');
      tinyKey.value = '';
      blockedTinyPaste = false;
      tinyKey.removeAttribute('aria-invalid');
      tinyKey.removeAttribute('aria-errormessage');
      hasTinyKey = false;
      showMessage(tinyStatus, 'detail', 'TinyFish session key cleared.');
    } catch {
      showMessage(tinyStatus, 'error', 'Could not clear the TinyFish key. Restart Chrome to clear the session.');
    } finally {
      setBusy(false);
      tinyKey.focus();
    }
  });
  if (inline) document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && event.isTrusted) notifyReader('flipshorts:settings-closed');
  });
} catch (error) {
  showMessage(loadStatus, 'error', error.message || 'Could not open trusted extension settings.');
}

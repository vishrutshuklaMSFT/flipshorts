import { geminiModels } from './contract.js';

const status = document.querySelector('#settings-status');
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
  const key = form.querySelector('#key');
  const model = form.querySelector('#model');
  const state = form.querySelector('#key-state');
  const clear = form.querySelector('#clear-key');
  const save = form.querySelector('[type=submit]');
  let hasKey = config.hasKey;
  let busy = false;
  let blockedPaste = false;
  const updateKeyState = () => {
    state.textContent = hasKey ? ready : empty;
    clear.disabled = busy || !hasKey;
  };
  const setBusy = (value) => {
    busy = value;
    for (const control of [save, key, model]) control.disabled = busy;
    updateKeyState();
  };
  function errorAt(control, message) {
    control.setAttribute('aria-invalid', 'true');
    control.setAttribute('aria-errormessage', status.id);
    status.textContent = message;
    control.focus();
  }
  for (const control of [key, model]) {
    control.addEventListener('input', () => {
      if (control === key) blockedPaste = false;
      if (control.getAttribute('aria-invalid') === 'true') status.textContent = '';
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
  for (const [value, label] of Object.entries(geminiModels)) model.add(new Option(label, value));
  model.value = config.model;
  updateKeyState();
  status.textContent = '';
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
      status.textContent = nextKey ? 'Session key saved. Gemini has not checked it yet.' : 'Settings saved. Existing session key kept.';
      notifyReader('flipshorts:settings-saved');
    } catch {
      status.textContent = 'Could not save all settings. Reopen settings and try again.';
    } finally {
      setBusy(false);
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
      status.textContent = 'Session key cleared.';
      notifyReader('flipshorts:key-cleared');
    } catch {
      status.textContent = 'Could not clear the key. Restart Chrome to clear the session.';
    } finally {
      setBusy(false);
      key.focus();
    }
  });
  if (inline) document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && event.isTrusted) notifyReader('flipshorts:settings-closed');
  });
} catch (error) {
  status.textContent = error.message || 'Could not open trusted extension settings.';
}

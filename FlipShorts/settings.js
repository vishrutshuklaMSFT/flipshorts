import { geminiModels } from './contract.js';

const status = document.querySelector('#settings-status');
const inline = window.parent !== window && location.search === '?inline';
const ready = 'A session-only key is saved. Leave blank to keep it.';
const empty = 'The key is saved only for this Chrome session.';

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
  let hasKey = config.hasKey;
  const updateKeyState = () => {
    state.textContent = hasKey ? ready : empty;
    clear.disabled = !hasKey;
  };
  for (const [value, label] of Object.entries(geminiModels)) model.add(new Option(label, value));
  model.value = config.model;
  updateKeyState();
  status.textContent = '';
  if (inline) key.focus();
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!event.isTrusted) return;
    const nextKey = key.value.trim();
    const nextModel = model.value.trim();
    if (!nextKey && !hasKey) {
      status.textContent = 'Enter a Google AI Studio API key before saving.';
      key.focus();
      return;
    }
    if (!Object.hasOwn(geminiModels, nextModel) || (nextKey && !/^[A-Za-z0-9_-]{8,256}$/u.test(nextKey))) {
      status.textContent = 'Check the selected model and API key format.';
      return;
    }
    try {
      await chrome.storage.local.set({ model: nextModel });
      if (nextKey) await chrome.storage.session.set({ geminiKey: nextKey });
      key.value = '';
      hasKey = true;
      updateKeyState();
      status.textContent = 'Settings saved. No request was sent to Google.';
      notifyReader('flipshorts:settings-saved');
    } catch {
      status.textContent = 'Could not save settings. Reopen this page and try again.';
    }
  });
  clear.addEventListener('click', async (event) => {
    if (!event.isTrusted) return;
    try {
      await chrome.storage.session.remove('geminiKey');
      key.value = '';
      hasKey = false;
      updateKeyState();
      key.focus();
      status.textContent = 'Session key cleared.';
      notifyReader('flipshorts:key-cleared');
    } catch {
      status.textContent = 'Could not clear the key. Restart Chrome to clear the session.';
    }
  });
  if (inline) document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && event.isTrusted) notifyReader('flipshorts:settings-closed');
  });
} catch (error) {
  status.textContent = error.message || 'Could not open trusted extension settings.';
}

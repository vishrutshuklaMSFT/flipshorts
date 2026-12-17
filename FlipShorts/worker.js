import { readArticle } from './extract.js';
import { defaultModel, geminiModels } from './contract.js';
import { summarize, SummaryError } from './gemini.js';

function sourcePage(raw) {
  try {
    const url = new URL(raw);
    const host = url.hostname.toLowerCase().replace(/\.$/, '');
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password ||
        !host.includes('.') || /^\d+(\.\d+){3}$/.test(host) || host.endsWith('.localhost') ||
        /\.(local|lan|internal|home\.arpa)$/.test(host) || host === 'chromewebstore.google.com' ||
        (host === 'chrome.google.com' && url.pathname.startsWith('/webstore'))) return null;
    return url.origin + url.pathname;
  } catch {
    return null;
  }
}

function mountReader(url) {
  const marker = Symbol.for('flipshorts.reader');
  if (globalThis[marker]?.host.isConnected) {
    globalThis[marker].dismiss();
    return 'closed';
  }
  const host = document.createElement('div');
  host.style.cssText = 'all:initial!important;position:fixed!important;display:block!important;z-index:2147483647!important;color-scheme:normal!important;';
  const shell = host.attachShadow({ mode: 'closed' });
  const frame = document.createElement('iframe');
  frame.src = url;
  frame.title = 'FlipShorts reader';
  frame.referrerPolicy = 'no-referrer';
  frame.style.cssText = 'display:block;width:100%;height:100%;border:0;border-radius:16px;box-shadow:0 9px 32px color-mix(in srgb, black 27%, transparent);background:transparent;';
  const dragShield = document.createElement('div');
  dragShield.setAttribute('aria-hidden', 'true');
  dragShield.style.cssText = 'display:none;position:fixed;inset:0;cursor:grabbing;touch-action:none;';
  shell.append(frame, dragShield);
  const previous = document.activeElement;
  const extensionOrigin = url.split('/').slice(0, 3).join('/');
  const viewport = window.visualViewport;
  const appearance = window.matchMedia('(prefers-color-scheme: dark)');
  // Chromium fills an iframe's backing surface when its color scheme differs from its embedding element.
  const syncScheme = () => { frame.style.colorScheme = appearance.matches ? 'dark' : 'light'; };
  let position;
  let drag;
  const endDrag = () => {
    drag = undefined;
    dragShield.style.display = 'none';
  };
  const moveDrag = (x, y) => {
    if (!drag) return;
    position = { x: drag.from.x + x - drag.x, y: drag.from.y + y - drag.y };
    fit();
  };
  // Continue tracking a mouse drag when Chromium retargets it out of the iframe.
  dragShield.addEventListener('pointermove', (event) => {
    if (!event.isTrusted || event.pointerType !== 'mouse') return;
    if (event.buttons & 1) moveDrag(event.screenX, event.screenY);
    else finishMouseDrag(event);
  });
  function finishMouseDrag(event) {
    if (!event.isTrusted || event.pointerType !== 'mouse') return;
    endDrag();
    frame.contentWindow.postMessage('flipshorts:drag-ended', extensionOrigin);
  }
  dragShield.addEventListener('pointerup', finishMouseDrag);
  dragShield.addEventListener('pointercancel', finishMouseDrag);
  function fit() {
    const vw = viewport?.width ?? window.innerWidth;
    const vh = viewport?.height ?? window.innerHeight;
    const compact = vw < 620 || vh < 600;
    const gutter = Math.min(compact ? 14 : 22, Math.floor(Math.min(vw, vh) / 4));
    const dragInset = Math.min(compact ? 6 : 8, gutter);
    const originX = viewport?.offsetLeft ?? 0;
    const originY = viewport?.offsetTop ?? 0;
    const width = Math.max(1, Math.min(456, vw - gutter * 2));
    const height = Math.max(1, vh - gutter * 2);
    const minX = originX + dragInset;
    const minY = originY + dragInset;
    const maxX = Math.max(minX, originX + vw - width - dragInset);
    const maxY = Math.max(minY, originY + vh - height - dragInset);
    const x = Math.min(maxX, Math.max(minX, position?.x ?? originX + vw - width - gutter));
    const y = Math.min(maxY, Math.max(minY, position?.y ?? originY + gutter));
    if (position) position = { x, y };
    for (const [name, value] of Object.entries({ left: x, top: y, width, height })) {
      host.style.setProperty(name, `${value}px`, 'important');
    }
    return { x, y };
  }
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      dismiss(host.isConnected ? 'unavailable' : 'closed');
    }, 2500);
    function dismiss(result = 'closed') {
      clearTimeout(timer);
      window.removeEventListener('message', receive);
      window.removeEventListener('resize', fit);
      viewport?.removeEventListener('resize', fit);
      viewport?.removeEventListener('scroll', fit);
      appearance.removeEventListener('change', syncScheme);
      host.remove();
      if (globalThis[marker]?.host === host) delete globalThis[marker];
      if (previous instanceof HTMLElement && previous !== document.body) previous.focus({ preventScroll: true });
      resolve(result);
    }
    function receive(event) {
      if (event.origin !== extensionOrigin || event.source !== frame.contentWindow) return;
      if (event.data === 'flipshorts:ready') {
        clearTimeout(timer);
        resolve('open');
      } else if (event.data === 'flipshorts:close') {
        dismiss();
      } else {
        const { type, x, y, key, pointerType } = event.data ?? {};
        if (type === 'flipshorts:drag-end') {
          endDrag();
        } else if (type === 'flipshorts:move-key') {
          const deltas = { ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -24], ArrowDown: [0, 24] };
          if (key === 'Home') {
            position = undefined;
          } else if (Object.hasOwn(deltas, key)) {
            const current = fit();
            position = { x: current.x + deltas[key][0], y: current.y + deltas[key][1] };
          }
          fit();
        } else if (Number.isFinite(x) && Number.isFinite(y)) {
          if (type === 'flipshorts:drag-start') {
            drag = { from: fit(), x, y };
            if (pointerType === 'mouse') dragShield.style.display = 'block';
          } else if (type === 'flipshorts:drag-move' && drag) {
            moveDrag(x, y);
          }
        }
      }
    }
    globalThis[marker] = { host, dismiss };
    window.addEventListener('message', receive);
    window.addEventListener('resize', fit);
    viewport?.addEventListener('resize', fit);
    viewport?.addEventListener('scroll', fit);
    appearance.addEventListener('change', syncScheme);
    syncScheme();
    fit();
    document.documentElement.append(host);
    frame.focus();
  });
}

const readerUrl = chrome.runtime.getURL('reader.html');
const settingsUrl = chrome.runtime.getURL('settings.html');
const extensionOrigin = `chrome-extension://${chrome.runtime.id}`;
const launchKey = (tabId) => `reader:${tabId}`;

chrome.action.onClicked.addListener(async (tab) => {
  if (tab.id === undefined || !sourcePage(tab.url)) {
    await chrome.tabs.create({ url: `${readerUrl}?notice=unsupported` });
    return;
  }
  const token = crypto.randomUUID();
  const key = launchKey(tab.id);
  try {
    await chrome.storage.session.set({ [key]: token });
    const [mounted] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: mountReader,
      args: [`${readerUrl}#${tab.id}:${token}`]
    });
    if (mounted?.result !== 'open' && (await chrome.storage.session.get(key))[key] === token) {
      await chrome.storage.session.remove(key);
      if (mounted?.result !== 'closed') await chrome.tabs.create({ url: `${readerUrl}?notice=unsupported` });
    }
  } catch {
    if ((await chrome.storage.session.get(key))[key] === token) {
      await chrome.storage.session.remove(key);
      await chrome.tabs.create({ url: `${readerUrl}?notice=unsupported` });
    }
  }
});

chrome.tabs.onRemoved.addListener((tabId) => {
  chrome.storage.session.remove(launchKey(tabId)).catch(() => console.warn('FlipShorts could not clear an overlay session.'));
});

async function launchedTab(url, sender) {
  const match = url.hash.match(/^#(\d+):([a-f0-9-]{36})$/);
  const [tabId, token] = [Number(match?.[1]), match?.[2]];
  if (!token || sender.tab?.id !== tabId || !(sender.frameId > 0)) return null;
  const key = launchKey(tabId);
  return (await chrome.storage.session.get(key))[key] === token ? tabId : null;
}

async function configuredModel() {
  const { model } = await chrome.storage.local.get('model');
  return Object.hasOwn(geminiModels, model) ? model : defaultModel;
}

async function handle(message, sender) {
  const url = sender.url ? new URL(sender.url) : null;
  if (sender.id !== chrome.runtime.id || !url || sender.origin !== extensionOrigin) {
    return { error: 'This request is not from FlipShorts.' };
  }
  const path = `${extensionOrigin}${url.pathname}`;
  if (message.type === 'flipshorts:settings-status') {
    const inline = url.search === '?inline' && await launchedTab(url, sender) !== null;
    if (path !== settingsUrl || (!inline && !(sender.frameId === 0 && !url.search && !url.hash))) {
      return { error: 'Open settings from the FlipShorts reader or Chrome extension options.' };
    }
    const { geminiKey } = await chrome.storage.session.get('geminiKey');
    return { hasKey: Boolean(geminiKey), model: await configuredModel() };
  }
  const tabId = path === readerUrl && !url.search ? await launchedTab(url, sender) : null;
  if (tabId === null) {
    return { error: 'Open FlipShorts from the Chrome toolbar on the article tab.' };
  }
  const tab = await chrome.tabs.get(tabId);
  const source = sourcePage(tab.url);
  if (!source) return { error: 'This is not a supported public article page.' };
  if (message.type === 'flipshorts:article') {
    const [result] = await chrome.scripting.executeScript({ target: { tabId }, func: readArticle });
    if (!result?.result) return { error: 'FlipShorts could not read the article page.' };
    if (result.result.error) return result.result;
    return { article: { ...result.result, source } };
  }
  if (message.type === 'flipshorts:key-status') {
    const { geminiKey } = await chrome.storage.session.get('geminiKey');
    return { hasKey: Boolean(geminiKey) };
  }
  if (message.type === 'flipshorts:summarize') {
    if (message.article?.source !== source) return { error: 'The source page changed. Reopen FlipShorts before summarizing.' };
    const { geminiKey } = await chrome.storage.session.get('geminiKey');
    const model = await configuredModel();
    return { deck: await summarize({ article: message.article, language: message.language, tone: message.tone, key: geminiKey, model }) };
  }
  return { error: 'Unknown FlipShorts request.' };
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (!['flipshorts:article', 'flipshorts:summarize', 'flipshorts:settings-status', 'flipshorts:key-status'].includes(message?.type)) return;
  handle(message, sender).then(reply, (error) => reply({
    error: error instanceof SummaryError ? error.message : 'FlipShorts could not access this page or complete the request. Reopen the reader and try again.'
  }));
  return true;
});

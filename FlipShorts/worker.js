import { fetchCommentsPage, readArticle } from './extract.js';
import { defaultModel, geminiModels } from './contract.js';
import { streamSummary, CanceledError, SummaryError, UnavailableError } from './gemini.js';
import { detectArticleLanguage } from './article-language.js';
import { approvedSearches, continueFollowUp, finishFollowUp, resumeFollowUp } from './followup.js';
import { continueComments, followUpBlocked, runWorkflow, suggestSearches } from './workflow.js';
import { createRetries } from './retries.js';
import { checkTheme } from './searches.js';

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

function mountReader(url, href) {
  const marker = Symbol.for('flipshorts.reader');
  if (location.href !== href) return 'changed';
  const existing = globalThis[marker];
  if (existing) {
    if (existing.isCurrent()) return existing.toggle();
    existing.dismiss('changed');
  }
  if (!url) return 'new';
  const entryKey = window.navigation?.currentEntry?.key;
  const identity = () => (document.querySelector('article h1, main h1') ?? document.querySelector('h1'))?.textContent?.trim() ||
    document.title.trim();
  const title = identity();
  const isCurrent = () => host.isConnected && location.href === href &&
    window.navigation?.currentEntry?.key === entryKey && title === identity();
  const host = document.createElement('div');
  host.style.cssText = 'all:initial!important;position:fixed!important;display:block!important;z-index:2147483647!important;color-scheme:normal!important;';
  const shell = host.attachShadow({ mode: 'closed' });
  const frame = document.createElement('iframe');
  frame.src = url;
  frame.title = 'FlipShorts reader';
  frame.referrerPolicy = 'no-referrer';
  // The Copy buttons need this inside a web page. Pages that refuse it fall back to a plain selection copy.
  frame.allow = 'clipboard-write';
  frame.style.cssText = 'display:block;width:100%;height:100%;border:0;border-radius:16px;box-shadow:0 9px 32px color-mix(in srgb, black 27%, transparent);background:transparent;';
  const dragShield = document.createElement('div');
  dragShield.setAttribute('aria-hidden', 'true');
  dragShield.style.cssText = 'display:none;position:fixed;inset:0;cursor:grabbing;touch-action:none;';
  shell.append(frame, dragShield);
  let previous = document.activeElement;
  const extensionOrigin = url.split('/').slice(0, 3).join('/');
  const launch = new URL(url).hash;
  const viewport = window.visualViewport;
  const appearance = window.matchMedia('(prefers-color-scheme: dark)');
  // Chromium fills an iframe's backing surface when its color scheme differs from its embedding element.
  const syncScheme = () => { frame.style.colorScheme = appearance.matches ? 'dark' : 'light'; };
  let position;
  let drag;
  let open = true;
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
    function restoreFocus() {
      if (previous instanceof HTMLElement && previous !== document.body) previous.focus({ preventScroll: true });
    }
    function conceal() {
      if (!open) return 'closed';
      open = false;
      endDrag();
      frame.contentWindow.postMessage({ type: 'flipshorts:conceal', launch }, extensionOrigin);
      // Keep validated UI in the extension frame, not in page DOM or browser storage.
      host.inert = true;
      host.style.setProperty('display', 'none', 'important');
      CSS.highlights.delete('flipshorts-citations');
      restoreFocus();
      return 'closed';
    }
    function toggle() {
      if (open) return conceal();
      previous = document.activeElement;
      open = true;
      host.inert = false;
      host.style.setProperty('display', 'block', 'important');
      fit();
      frame.focus();
      frame.contentWindow.postMessage({ type: 'flipshorts:restore', launch }, extensionOrigin);
      return 'restored';
    }
    function changed() {
      if (!isCurrent()) dismiss('changed');
    }
    function leave() { dismiss('changed'); }
    function dismiss(result = 'closed') {
      clearTimeout(timer);
      window.removeEventListener('message', receive);
      window.removeEventListener('resize', fit);
      window.removeEventListener('pagehide', leave);
      window.navigation?.removeEventListener('currententrychange', changed);
      viewport?.removeEventListener('resize', fit);
      viewport?.removeEventListener('scroll', fit);
      appearance.removeEventListener('change', syncScheme);
      host.remove();
      CSS.highlights.delete('flipshorts-citations');
      if (globalThis[marker]?.host === host) delete globalThis[marker];
      if (open && result !== 'changed') restoreFocus();
      resolve(result);
    }
    function receive(event) {
      if (event.origin !== extensionOrigin || event.source !== frame.contentWindow) return;
      if (event.data === 'flipshorts:ready') {
        clearTimeout(timer);
        resolve('open');
      } else if (event.data === 'flipshorts:close') {
        conceal();
      } else if (open) {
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
    globalThis[marker] = { host, dismiss, isCurrent, toggle };
    window.addEventListener('message', receive);
    window.addEventListener('resize', fit);
    window.addEventListener('pagehide', leave);
    window.navigation?.addEventListener('currententrychange', changed);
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
// A run that waits for approval, or for Try again, is kept here, so the wait can outlast this worker. Only the extension can read it.
const waitingKey = (tabId, kind = 'catchup') => `waiting:${tabId}:${kind}`;
const waitingKeys = (tabId) => ['catchup', 'comments'].map((kind) => waitingKey(tabId, kind));
const forget = (tabId, kind) => chrome.storage.session.remove(kind ? waitingKey(tabId, kind) : waitingKeys(tabId)).catch(() => console.warn('FlipShorts could not clear a waiting run.'));
const snapshots = new Map();
const activeWorkflows = new Map();
const launching = new Set();
// What a Catch me up run still does in the background: pages and searches that are tried again, also while the reader decides about more
// searches, and the work after its cards are on screen. It ends with the run, the page or the keys it belongs to.
const laterTries = new Map();
const lateRuns = new Map();
let awake;
function stopLater(tabId) {
  lateRuns.get(tabId)?.abort();
  lateRuns.delete(tabId);
  laterTries.get(tabId)?.stop();
  laterTries.delete(tabId);
}
// Chrome ends a worker that seems idle, also in the middle of a try or while a failed step waits for its last one.
function stayAwake() {
  awake ??= setInterval(() => {
    if (lateRuns.size || [...laterTries.values()].some((tries) => tries.open())) chrome.runtime.getPlatformInfo(() => {});
    else {
      clearInterval(awake);
      awake = undefined;
    }
  }, 20000);
}
// A key that was removed or replaced is not used any longer.
chrome.storage.session.onChanged.addListener((changes) => {
  if ('geminiKey' in changes || 'tinyFishKey' in changes) for (const tabId of new Set([...laterTries.keys(), ...lateRuns.keys()])) stopLater(tabId);
});

chrome.action.onClicked.addListener(async (tab) => {
  if (tab.id === undefined || !sourcePage(tab.url)) {
    await chrome.tabs.create({ url: `${readerUrl}?notice=unsupported` });
    return;
  }
  if (launching.has(tab.id)) return;
  launching.add(tab.id);
  const token = crypto.randomUUID();
  const key = launchKey(tab.id);
  try {
    const target = { tabId: tab.id };
    const [existing] = await chrome.scripting.executeScript({ target, func: mountReader, args: [null, tab.url] });
    if (existing?.result !== 'new') return;
    snapshots.delete(tab.id);
    activeWorkflows.get(tab.id)?.abort();
    stopLater(tab.id);
    activeSuggestions.get(tab.id)?.abort();
    activeStreams.get(tab.id)?.abort(changedPage);
    await forget(tab.id);
    await chrome.storage.session.set({ [key]: { token, href: tab.url } });
    const [mounted] = await chrome.scripting.executeScript({
      target: { ...target, documentIds: [existing.documentId] },
      func: mountReader,
      args: [`${readerUrl}#${tab.id}:${token}`, tab.url]
    });
    if (mounted?.result !== 'open' && (await chrome.storage.session.get(key))[key]?.token === token) {
      await chrome.storage.session.remove(key);
      if (mounted?.result === 'unavailable') await chrome.tabs.create({ url: `${readerUrl}?notice=unsupported` });
    }
  } catch {
    if ((await chrome.storage.session.get(key))[key]?.token === token) await chrome.storage.session.remove(key);
    if ((await chrome.tabs.get(tab.id).catch(() => null))?.url === tab.url) {
      await chrome.tabs.create({ url: `${readerUrl}?notice=unsupported` });
    }
  } finally {
    launching.delete(tab.id);
  }
});

chrome.tabs.onRemoved.addListener((tabId) => {
  snapshots.delete(tabId);
  activeWorkflows.get(tabId)?.abort();
  stopLater(tabId);
  activeSuggestions.get(tabId)?.abort();
  forget(tabId);
  chrome.storage.session.remove(launchKey(tabId)).catch(() => console.warn('FlipShorts could not clear an overlay session.'));
});

async function launchedTab(url, sender) {
  const match = url.hash.match(/^#(\d+):([a-f0-9-]{36})$/);
  const [tabId, token] = [Number(match?.[1]), match?.[2]];
  if (!token || sender.tab?.id !== tabId || !(sender.frameId > 0)) return null;
  const key = launchKey(tabId);
  return (await chrome.storage.session.get(key))[key]?.token === token ? tabId : null;
}

async function configuredModel() {
  const { model } = await chrome.storage.local.get('model');
  return Object.hasOwn(geminiModels, model) ? model : defaultModel;
}

async function notesRequested() {
  return (await chrome.storage.local.get('geminiNotes')).geminiNotes === true;
}

// Off by default: the extra searches of Catch me up since... wait for the reader unless this is on.
async function searchesAutomatic() {
  return (await chrome.storage.local.get('autoSearch')).autoSearch === true;
}

// On by default: Catch me up since... reads the source pages through TinyFish unless the reader turned that off.
async function pagesRequested() {
  return (await chrome.storage.local.get('sourcePages')).sourcePages !== false;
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
    const { geminiKey, tinyFishKey } = await chrome.storage.session.get(['geminiKey', 'tinyFishKey']);
    return { hasKey: Boolean(geminiKey), hasTinyFishKey: Boolean(tinyFishKey), model: await configuredModel(), notes: await notesRequested(), autoSearch: await searchesAutomatic(), sourcePages: await pagesRequested() };
  }
  const tabId = path === readerUrl && !url.search ? await launchedTab(url, sender) : null;
  if (tabId === null) {
    return { error: 'Open FlipShorts from the Chrome toolbar on the article tab.' };
  }
  if (message.type === 'flipshorts:forget-waiting') {
    const key = waitingKey(tabId);
    if ((await chrome.storage.session.get(key))[key]?.ticket === message.ticket) {
      stopLater(tabId);
      await forget(tabId, 'catchup');
    }
    return {};
  }
  // Paused means that nothing is sent, so no further try starts either.
  if (message.type === 'flipshorts:hold-tries') {
    laterTries.get(tabId)?.hold();
    return {};
  }
  const tab = await chrome.tabs.get(tabId);
  const source = sourcePage(tab.url);
  if (!source) return { error: 'This is not a supported public article page.' };
  if (message.type === 'flipshorts:article') {
    const [result] = await chrome.scripting.executeScript({ target: { tabId }, func: readArticle });
    if (!result?.result) return { error: 'FlipShorts could not read the article page.' };
    if (result.result.error) return { ...result.result, kind: 'notice' };
    const { title, subtitle, text, date, dateSource, dateIssue, links, href } = result.result;
    const snapshot = { documentId: result.documentId, href, source, title, subtitle, text, date, dateSource, dateIssue, links };
    snapshots.set(tabId, snapshot);
    const language = await detectArticleLanguage(result.result, (sample) => chrome.i18n.detectLanguage(sample));
    return { article: { title, text, date, dateIssue, source, documentId: result.documentId }, language };
  }
  if (message.type === 'flipshorts:key-status') {
    const { geminiKey } = await chrome.storage.session.get('geminiKey');
    return { hasKey: Boolean(geminiKey) };
  }
  if (message.type === 'flipshorts:highlight') {
    const snapshot = await pageSnapshot(tabId, message, source, tab.url);
    if (!snapshot?.documentId || source !== snapshot.source || message.source !== source || tab.url !== snapshot.href ||
        !Array.isArray(message.ids) || !message.ids.length || message.ids.length > 10) {
      return { kind: 'error', message: 'These cites are no longer tied to the current page. Reopen FlipShorts.' };
    }
    let matches;
    if (message.kind === 'article') {
      const quotes = message.ids.filter((quote) => typeof quote === 'string' && quote.length >= 24 && quote.length <= 180 &&
        snapshot.text.split('\n\n').some((paragraph) => paragraph.includes(quote)));
      matches = [...new Set(quotes)];
    } else if (message.kind === 'comments') {
      matches = message.ids.filter((entry) => /^C[1-9]\d?$/.test(entry?.id) &&
        typeof entry.text === 'string' && entry.text.length > 0 && entry.text.length <= 1500);
    }
    if (!matches?.length) return { kind: 'notice', message: 'No matching source text was verified for this card.' };
    const target = { tabId, documentIds: [snapshot.documentId] };
    await chrome.scripting.insertCSS({ target, css: '::highlight(flipshorts-citations){background-color:#ffeb3b;color:#171717}' });
    const [result] = await chrome.scripting.executeScript({ target, func: readArticle,
      args: [{ href: snapshot.href, mode: `highlight-${message.kind}`, matches }] });
    const n = result?.result?.highlighted;
    return { kind: n ? 'detail' : 'notice', message: n ? `Highlighted ${n} ${n === 1 ? 'passage' : 'passages'} on the source page.`
      : 'The cited text is not currently visible or the page has changed.' };
  }
  return { error: 'Unknown FlipShorts request.' };
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (!['flipshorts:article', 'flipshorts:settings-status', 'flipshorts:key-status', 'flipshorts:highlight', 'flipshorts:forget-waiting', 'flipshorts:hold-tries'].includes(message?.type)) return;
  handle(message, sender).then(reply, (error) => reply({
    error: error instanceof SummaryError ? error.message : 'FlipShorts could not access this page or complete the request. Reopen the reader and try again.'
  }));
  return true;
});

const activeStreams = new Map();
const activeSuggestions = new Map();
const changedPage = 'The source page changed. Reopen FlipShorts before summarizing.';
async function pageSnapshot(tabId, message, source, href) {
  const cached = snapshots.get(tabId);
  if (cached && cached.documentId === message.documentId && cached.href === href && message.source === source) return cached;
  if (typeof message.documentId !== 'string' || message.documentId.length > 64 || message.source !== source) return null;
  const key = launchKey(tabId);
  if ((await chrome.storage.session.get(key))[key]?.href !== href) return null;
  const [current] = await chrome.scripting.executeScript({ target: { tabId, documentIds: [message.documentId] }, func: readArticle });
  if (!current?.result || current.result.error || current.result.href !== href) return null;
  const data = current.result;
  const { title, subtitle, text, date, dateSource, dateIssue, links } = data;
  const restored = { documentId: current.documentId, href, source, title, subtitle, text, date, dateSource, dateIssue, links };
  snapshots.set(tabId, restored);
  return restored;
}

async function readDiscussion(tabId, snapshot, signal) {
  const deadline = Date.now() + 8000;
  const target = { tabId, documentIds: [snapshot.documentId] };
  async function run(func, args) {
    signal.throwIfAborted();
    const tab = await chrome.tabs.get(tabId);
    if (snapshots.get(tabId) !== snapshot || tab.url !== snapshot.href || (tab.pendingUrl && tab.pendingUrl !== snapshot.href)) {
      throw new SummaryError(changedPage);
    }
    signal.throwIfAborted();
    const [current] = await chrome.scripting.executeScript({ target, func, args: [{ ...args, href: snapshot.href }] });
    signal.throwIfAborted();
    if (!current?.result || current.documentId !== snapshot.documentId || current.result.error) throw new SummaryError(changedPage);
    return current.result;
  }
  const inspect = (commentAction) => run(readArticle, {
    mode: commentAction ? 'expand-comments' : 'comments', commentAction, expires: deadline
  });
  const loaded = await loadDiscussion(inspect, deadline);
  const { linkedDiscussion: link, comments } = loaded;
  const result = (found, linked) => ({ ...loaded, comments: found.map(({ id, text, url, cut }) => ({ id, text, url, cut })), found: loaded.foundOnPage, linked });
  if (!link || loaded.discussionControls.signIn) return result(comments);
  if (comments.length >= 30) return result(comments, { ...link, status: 'not-needed' });
  const cancel = () => chrome.scripting.executeScript({ target, func: fetchCommentsPage, args: [{ cancel: true }] })
    .catch(() => { /* The page may already be gone. */ });
  signal.addEventListener('abort', cancel, { once: true });
  try {
    const report = { ...link, ...await run(fetchCommentsPage, { url: link.url }) };
    if (report.status !== 'read') return result(comments, report);
    const { comments: merged, added, alreadyOnPage, listed = link.listed } = await run(readArticle, { mode: 'linked-comments', known: comments });
    return result(merged, { ...report, status: added || alreadyOnPage ? 'read' : 'empty', added, alreadyOnPage, listed });
  } catch (error) {
    if (signal.aborted || error instanceof SummaryError) throw error;
    return result(comments, { ...link, status: 'unavailable' });
  } finally { signal.removeEventListener('abort', cancel); }
}

async function loadDiscussion(inspect, deadline) {
  let current = await inspect();
  if (!Array.isArray(current.comments)) throw new SummaryError(changedPage);
  const loading = { openAttempts: 0, loadAttempts: 0, batchesWithNewComments: 0, stop: 'no-action' };
  const result = (stop) => ({ ...current, loading: { ...loading, stop } });
  const visibleKeys = () => current.comments.map(({ text }) => text.replace(/\s+/g, '').toLowerCase());
  const seen = new Set(visibleKeys());
  while (Date.now() < deadline) {
    if (current.discussionControls.signIn) return result('sign-in');
    if (current.comments.length >= 30) return result('row-limit');
    const mode = !loading.openAttempts && !loading.loadAttempts && current.discussionControls.open ? 'open' : 'load';
    const candidates = current.discussionControls[mode];
    if (candidates > 1) return result('ambiguous');
    if (!candidates) return result(loading.openAttempts || loading.loadAttempts ? 'no-more-controls' : 'no-action');
    if (mode === 'load' && loading.loadAttempts >= 5) return result('step-limit');
    const { action } = await inspect(mode);
    if (action !== 'clicked') return result(action ?? 'unavailable');
    if (mode === 'open') loading.openAttempts++;
    else loading.loadAttempts++;
    const initialPanels = current.structure.visibleResponsePanels;
    const settleBy = Math.min(deadline, Date.now() + 1250);
    let progressed = false;
    do {
      await new Promise((resolve) => setTimeout(resolve, 200));
      current = await inspect();
      if (current.discussionControls.signIn) return result('sign-in');
      const keys = visibleKeys();
      const added = keys.some((key) => !seen.has(key));
      if (added) {
        loading.batchesWithNewComments++;
        keys.forEach((key) => seen.add(key));
      }
      progressed = added || (mode === 'open' && current.structure.visibleResponsePanels > initialPanels);
    } while (!progressed && Date.now() < settleBy);
    if (!progressed) return result(Date.now() >= deadline ? 'time-limit' : 'no-progress');
  }
  return result('time-limit');
}

chrome.tabs.onUpdated.addListener((tabId, change) => {
  const active = activeStreams.get(tabId);
  if (active && change.url && change.url !== active.href) active.abort(changedPage);
  if (change.url || change.status === 'loading') chrome.storage.session.get(waitingKeys(tabId)).then(async (stored) => {
    const [waiting] = Object.values(stored);
    if (!waiting) return;
    // A refresh keeps the address but replaces the document.
    const gone = change.url ? waiting.href !== change.url
      : await chrome.scripting.executeScript({ target: { tabId, documentIds: [waiting.documentId] }, func: () => true }).then(() => false, () => true);
    if (gone) {
      stopLater(tabId);
      forget(tabId);
    }
  }).catch(() => { /* A waiting run is also checked against the page before it continues. */ });
  const snapshot = snapshots.get(tabId);
  if (snapshot && change.url && change.url !== snapshot.href) {
    snapshots.delete(tabId);
    activeWorkflows.get(tabId)?.abort();
    stopLater(tabId);
    activeSuggestions.get(tabId)?.abort();
    chrome.scripting.executeScript({ target: { tabId, documentIds: [snapshot.documentId] },
      func: readArticle, args: [{ mode: 'clear' }] }).catch(() => { /* The old document may already be gone. */ });
  }
});

chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== 'flipshorts:workflow') return;
  const sender = port.sender;
  const url = sender?.url ? new URL(sender.url) : null;
  if (!url || sender.id !== chrome.runtime.id || sender.origin !== extensionOrigin ||
      `${extensionOrigin}${url.pathname}` !== readerUrl || url.search || !(sender.frameId > 0)) {
    port.disconnect();
    return;
  }
  const controller = new AbortController();
  let started = false;
  let disconnected = false;
  // The later tries of this run, until it is over or waits for the reader's decision.
  let tries;
  port.onDisconnect.addListener(() => {
    disconnected = true;
    controller.abort();
    tries?.stop();
  });
  const post = (event) => { if (!disconnected) port.postMessage(event); };
  // Saves a run that can go on and returns the ticket for it.
  async function keep(tabId, kind, snapshot, state) {
    if (!snapshot) return undefined;
    const ticket = crypto.randomUUID();
    await chrome.storage.session.set({ [waitingKey(tabId, kind)]: { ticket, href: snapshot.href, documentId: snapshot.documentId, since: Date.now(), state } });
    if (controller.signal.aborted) await forget(tabId, kind);
    return ticket;
  }
  port.onMessage.addListener(async (message) => {
    if (started) return;
    started = true;
    let tabId;
    try {
      tabId = await launchedTab(url, sender);
      if (tabId === null || !['catchup', 'comments'].includes(message?.kind) || controller.signal.aborted) {
        throw new SummaryError('Open FlipShorts from the Chrome toolbar on the article tab.');
      }
      const { url: href } = await chrome.tabs.get(tabId);
      const snapshot = await pageSnapshot(tabId, message, sourcePage(href), href);
      if (!snapshot?.documentId) throw new SummaryError(changedPage);
      if (activeWorkflows.has(tabId) || activeStreams.has(tabId)) throw new SummaryError('A FlipShorts run is already active on this tab.');
      controller.signal.throwIfAborted();
      activeWorkflows.set(tabId, controller);
      const { geminiKey, tinyFishKey } = await chrome.storage.session.get(['geminiKey', 'tinyFishKey']);
      const { kind } = message, shared = { article: snapshot, key: geminiKey, tinyFishKey, signal: controller.signal, emit: post };
      let result, state;
      const slot = waitingKey(tabId, kind);
      const waiting = (await chrome.storage.session.get(slot))[slot];
      const current = waiting?.ticket === message.ticket && waiting?.href === href && waiting?.documentId === snapshot.documentId;
      if (message.again === true) {
        if (!current) throw Object.assign(new SummaryError('This run can no longer be continued. Start it again.'), { gone: true });
        if (!geminiKey || (kind === 'catchup' && !tinyFishKey)) throw new SummaryError('A key is missing. Add it in Settings, then select Try again.');
        await forget(tabId, kind);
        post({ type: 'run', model: waiting.state.model, notes: waiting.state.notes, pages: waiting.state.pages });
        if (kind === 'catchup') useTries(tabId, waiting.state.startedAt);
        ({ state, ...result } = await (kind === 'catchup' ? continueFollowUp : continueComments)(waiting.state, { ...shared, retries: tries, automatic: await searchesAutomatic() }));
      } else if (kind === 'catchup') {
        if (message.ticket !== undefined) {
          if (!current) {
            throw new SummaryError('These searches are no longer available. Select Run again.');
          }
          if (!geminiKey || !tinyFishKey) throw new SummaryError('A key is missing. Add it in Settings, then select Search now.');
          const searches = approvedSearches(waiting.state, message.searches, [geminiKey, tinyFishKey], message.how);
          await forget(tabId, kind);
          post({ type: 'run', model: waiting.state.model, notes: waiting.state.notes, pages: waiting.state.pages });
          useTries(tabId, waiting.state.startedAt);
          ({ state, ...result } = await resumeFollowUp(waiting.state, { ...shared, retries: tries, searches, how: ['countdown', 'skipped'].includes(message.how) ? message.how : 'button',
            waitedMs: Math.max(0, Date.now() - waiting.since) }));
        }
      }
      if (!result) {
        if (waiting) await forget(tabId, kind);
        const model = await configuredModel();
        const notes = await notesRequested();
        const pages = kind === 'catchup' ? await pagesRequested() : undefined;
        post({ type: 'run', model, notes, pages });
        if (kind === 'catchup') {
          stopLater(tabId);
          useTries(tabId);
        }
        ({ state, ...result } = await runWorkflow({ ...shared, retries: tries, kind: message.kind, searches: message.searches, general: message.general, latest: message.latest, theme: message.theme, specifics: message.specifics,
          questions: message.questions, covered: message.covered, coveredFrom: message.coveredFrom, model, includeReasoning: notes, pages, automatic: await searchesAutomatic(), readComments: () => readDiscussion(tabId, snapshot, controller.signal) }));
      }
      const samePage = async () => !controller.signal.aborted && await launchedTab(url, sender) === tabId &&
        snapshots.get(tabId) === snapshot && (await chrome.tabs.get(tabId)).url === snapshot.href;
      if (!await samePage()) throw new SummaryError(changedPage);
      // Try again has to work as well if the reader closes the panel while the failed step waits for its last try.
      const canGoOn = ({ offered, again, more }) => offered || again || more?.step;
      const ticket = state && canGoOn(result) ? await keep(tabId, kind, snapshot, state) : undefined;
      if (result.offered) {
        // The later tries go on while the reader decides.
        tries = undefined;
        stayAwake();
      }
      post({ type: 'complete', result, ticket });
      if (!result.more || result.offered) return;
      // The cards are there, and other runs can start on this page. What is left goes on without blocking them.
      if (activeWorkflows.get(tabId) === controller) activeWorkflows.delete(tabId);
      lateRuns.set(tabId, controller);
      stayAwake();
      try {
        const { state: after, ...late } = await finishFollowUp(state, { ...shared, retries: tries, automatic: await searchesAutomatic() });
        if (!await samePage()) throw new SummaryError(changedPage);
        if (result.more.step) await forget(tabId, kind);
        const next = after && canGoOn(late) ? await keep(tabId, kind, snapshot, after) : undefined;
        if (late.offered) {
          tries = undefined;
          stayAwake();
        }
        post({ type: 'late', result: late, ticket: next });
      } catch {
        // Stopped, or the page changed. The cards stay as they are.
        post({ type: 'late' });
      }
    } catch (error) {
      const ticket = error.state && !disconnected ? await keep(tabId, message.kind, snapshots.get(tabId), error.state).catch(() => undefined) : undefined;
      post({ type: 'error', kind: error instanceof CanceledError ? 'cancelled' : 'error', ticket, record: error.record, gone: error.gone,
        message: error instanceof SummaryError ? error.message : 'FlipShorts could not finish this workflow. Reopen it on the article and try again.',
        ...(error instanceof SummaryError && error.field === 'search' ? { field: 'search', index: error.index, question: error.question } : {}) });
    } finally {
      if (activeWorkflows.get(tabId) === controller) activeWorkflows.delete(tabId);
      if (lateRuns.get(tabId) === controller) lateRuns.delete(tabId);
      tries?.stop();
      if (laterTries.get(tabId)?.stopped) laterTries.delete(tabId);
    }
  });
  function useTries(tabId, startedAt) {
    tries = laterTries.get(tabId);
    if (!tries || tries.stopped) tries = createRetries({ startedAt });
    laterTries.set(tabId, tries);
  }
});

// The theme and searches for Catch me up since.... The reader asks once per page and keeps the answer.
chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== 'flipshorts:searches') return;
  const sender = port.sender;
  const url = sender?.url ? new URL(sender.url) : null;
  if (!url || sender.id !== chrome.runtime.id || sender.origin !== extensionOrigin ||
      `${extensionOrigin}${url.pathname}` !== readerUrl || url.search || !(sender.frameId > 0)) {
    port.disconnect();
    return;
  }
  const controller = new AbortController();
  let started = false;
  let disconnected = false;
  port.onDisconnect.addListener(() => {
    disconnected = true;
    controller.abort();
  });
  const post = (event) => { if (!disconnected) port.postMessage(event); };
  port.onMessage.addListener(async (message) => {
    if (started) return;
    started = true;
    let tabId;
    try {
      tabId = await launchedTab(url, sender);
      if (tabId === null || controller.signal.aborted) throw new SummaryError('Open FlipShorts from the Chrome toolbar on the article tab.');
      const { url: href } = await chrome.tabs.get(tabId);
      const snapshot = await pageSnapshot(tabId, message, sourcePage(href), href);
      if (!snapshot?.documentId) throw new SummaryError(changedPage);
      // The reader never asks twice at once, so an older request can only be one it just canceled.
      activeSuggestions.get(tabId)?.abort();
      controller.signal.throwIfAborted();
      activeSuggestions.set(tabId, controller);
      const { geminiKey, tinyFishKey } = await chrome.storage.session.get(['geminiKey', 'tinyFishKey']);
      const model = await configuredModel();
      const notes = await notesRequested();
      post({ type: 'run', model, notes });
      const result = await suggestSearches({ article: snapshot, key: geminiKey, tinyFishKey, model, includeReasoning: notes, known: message.theme, signal: controller.signal, emit: post });
      if (controller.signal.aborted || snapshots.get(tabId) !== snapshot || (await chrome.tabs.get(tabId)).url !== snapshot.href) throw new SummaryError(changedPage);
      post({ type: 'complete', result });
    } catch (error) {
      post({ type: 'error', message: error instanceof SummaryError ? error.message : 'FlipShorts could not read this article. Reopen it and try again.' });
    } finally {
      if (activeSuggestions.get(tabId) === controller) activeSuggestions.delete(tabId);
    }
  });
});

chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== 'flipshorts:stream') return;
  const sender = port.sender;
  const url = sender?.url ? new URL(sender.url) : null;
  if (!url || sender.id !== chrome.runtime.id || sender.origin !== extensionOrigin ||
      `${extensionOrigin}${url.pathname}` !== readerUrl || url.search || !(sender.frameId > 0)) {
    port.disconnect();
    return;
  }
  const controller = new AbortController();
  let disconnected = false;
  let id;
  let attempt = 0;
  let scheduled;
  let cancellation;
  let stopped = false;
  const pending = new Map();
  function post(event) {
    if (!disconnected) port.postMessage({ ...event, id });
  }
  function flush() {
    clearTimeout(scheduled);
    scheduled = undefined;
    for (const event of pending.values()) post(event);
    pending.clear();
  }
  function cancel(reason) {
    cancellation = reason;
    controller.abort();
  }
  const handleStream = async (message) => {
    const tabId = await launchedTab(url, sender);
    if (tabId === null) throw new SummaryError('Open FlipShorts from the Chrome toolbar on the article tab.');
    const { url: href } = await chrome.tabs.get(tabId);
    const source = sourcePage(href);
    const simulate = message.simulate === true;
    const snapshot = !simulate && await pageSnapshot(tabId, message.article ?? {}, source, href);
    if (!source || (!simulate && !snapshot)) throw new SummaryError(changedPage);
    if (controller.signal.aborted) throw new CanceledError('Summary canceled.');
    if (activeStreams.has(tabId) || activeWorkflows.has(tabId)) throw new SummaryError('A FlipShorts run is already active on this tab.');
    const active = { href, abort: cancel };
    activeStreams.set(tabId, active);
    try {
      const { geminiKey } = simulate ? {} : await chrome.storage.session.get('geminiKey');
      const model = simulate ? undefined : await configuredModel();
      const notes = !simulate && await notesRequested();
      post({ type: 'run', model, notes });
      const result = await streamSummary({
        article: snapshot || undefined, language: message.language, tone: message.tone,
        key: geminiKey, model, includeReasoning: notes, simulate
      }, {
        signal: controller.signal,
        emit(event) {
          if (disconnected || (controller.signal.aborted && event.type !== 'diagnostic')) return;
          attempt = event.attempt;
          if (event.type === 'diagnostic') {
            if (event.report.elapsedMs !== undefined) {
              pending.delete('diagnostic');
              post(event);
            } else {
              pending.set('diagnostic', event);
              scheduled ??= setTimeout(flush, 40);
            }
          } else if (event.type === 'draft' || event.type === 'reasoning') {
            pending.set(event.type === 'reasoning' ? 'reasoning' : event.field, event);
            scheduled ??= setTimeout(flush, 40);
          } else {
            if (event.type === 'attempt') pending.clear();
            flush();
            post(event);
          }
        }
      });

      if (controller.signal.aborted) throw new CanceledError('Summary canceled.');
      if (await launchedTab(url, sender) !== tabId || (await chrome.tabs.get(tabId)).url !== href) {
        throw new SummaryError(changedPage);
      }
      if (controller.signal.aborted) throw new CanceledError('Summary canceled.');
      flush();
      const secrets = Object.values(await chrome.storage.session.get(['geminiKey', 'tinyFishKey']));
      post({ type: 'final', attempt, deck: result.deck,
        ...(snapshot && !followUpBlocked(snapshot, secrets) ? { followUp: checkTheme(result.followUp, snapshot) } : {}) });
    } catch (error) {
      if (error instanceof UnavailableError && error.previewAttempt && !controller.signal.aborted &&
          (await launchedTab(url, sender) !== tabId || (await chrome.tabs.get(tabId)).url !== href)) {
        throw new SummaryError(changedPage);
      }
      throw error;
    } finally {
      if (activeStreams.get(tabId) === active) activeStreams.delete(tabId);
    }
  };
  port.onMessage.addListener((message) => {
    if (message?.type === 'cancel' && id && message.id === id) {
      stopped = true;
      cancel('Summary canceled. No preview was kept.');
    } else if (message?.type === 'start' && !id && typeof message.id === 'string' && /^[a-f0-9-]{36}$/.test(message.id)) {
      id = message.id;
      handleStream(message).catch((error) => {
        pending.clear();
        flush();
        post({ type: 'error', kind: stopped || (!cancellation && error instanceof CanceledError) ? 'cancelled' : 'error', attempt, previewAttempt: !controller.signal.aborted && error instanceof UnavailableError ? error.previewAttempt : undefined,
          message: cancellation ?? (error instanceof SummaryError
          ? error.message : 'FlipShorts could not finish this summary. Reopen the reader and try again.') });
      });
    }
  });
  port.onDisconnect.addListener(() => {
    disconnected = true;
    pending.clear();
    flush();
    controller.abort();
  });
});

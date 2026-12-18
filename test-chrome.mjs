import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { inflateSync } from 'node:zlib';
import { defaultModel } from './FlipShorts/contract.js';
import { formatJsonSource } from './FlipShorts/json-display.js';

const prose = [
  'The council approved a plan to convert an old depot into a public reading room. The decision followed months of consultation, and the city said the opening date would depend on a separate inspection.',
  'A local group welcomed the decision but warned that the renovation budget could rise. The council agreed to publish an updated cost estimate once contractors finish examining the building.',
  'The next public meeting is expected in September. Residents can submit comments before then, but the city has not yet committed to a construction timetable.'
];
const secondProse = [
  'Astronomers operating a desert telescope discovered a faint variable star during a routine survey of the northern sky. The signal reappeared over several nights of observations.',
  'The observatory asked an independent team to repeat the measurements. Clouds interrupted one scheduled check, so the authors emphasized that the exact period remains uncertain.',
  'The team plans to share the cleaned observation logs next month, along with notes that explain how they separated the signal from nearby lights in long exposures.'
];
const frenchProse = [
  'La municipalité a annoncé la réouverture de la bibliothèque après deux ans de travaux. Les habitants pourront emprunter des livres et participer aux ateliers organisés dans les nouvelles salles.',
  'Le chantier a notamment permis de rénover la toiture et de créer un espace de lecture pour les enfants. La directrice souhaite accueillir davantage de classes et proposer des rencontres avec des écrivains.',
  "Une cérémonie est prévue samedi prochain dans le jardin, si les conditions météorologiques le permettent. L'entrée sera libre et les bibliothécaires présenteront les nouveaux services aux visiteurs."
];
const deck = {
  title: 'قرار تحويل المستودع', languageTag: 'ar-EG', theme: 'blueprint',
  cards: [
    { heading: 'المجلس يوافق على الخطة', copy: 'وافق المجلس على الخطة وموعد الافتتاح مرهون بالفحص. <img src=x onerror=alert(9)>', scene: 'pipeline', labels: ['الخطة', 'الفحص'] },
    { heading: 'قد ترتفع التكاليف', copy: 'تقدير التكلفة قيد الإعداد ولا يوجد موعد للبناء.', scene: 'balance', labels: ['الفائدة', 'عدم اليقين'] },
    { heading: 'اجتماع عام في سبتمبر', copy: 'من المتوقع أن يعقد الاجتماع في سبتمبر.', scene: 'network', labels: ['المجلس', 'السكان'] },
    { heading: 'فرصة لتقديم التعليقات', copy: 'يمكن للسكان تقديم تعليقاتهم قبل الاجتماع.', scene: 'transcript', labels: ['فرصة', 'تعليقات'] },
    { heading: 'لا موعد للبناء بعد', copy: 'لم تلتزم المدينة بجدول زمني للبناء.', scene: 'stack', labels: ['المدينة', 'البناء'] }
  ]
};
const firstRaw = `{\n "scene" : "pipeline",\n "heading" : ${JSON.stringify(deck.cards[0].heading)},\n "copy" : ${JSON.stringify(deck.cards[0].copy).replace('<', '\\u003c')},\n "labels" : ${JSON.stringify(deck.cards[0].labels)}${'\n'.repeat(90)}}`;
const firstAnswer = JSON.stringify(deck).replace(JSON.stringify(deck.cards[0]), () => firstRaw);
const firstFormatted = firstRaw.replace(/\n+\}/, '\n}').replaceAll(' : ', ': ').replaceAll('\n ', '\n  ')
  .replace(`: ${JSON.stringify(deck.cards[0].labels)}`, `: [\n    "الخطة",\n    "الفحص"\n  ]`);
const secondDeck = {
  title: '砂漠の望遠鏡が見つけた変光星', languageTag: 'ja', theme: 'field',
  cards: [{ heading: '観測結果はまだ検証中', copy: '天文学者が暗い変光星を見つけた。雲で再観測が中断し、周期はまだ確定していない。', scene: 'inference', labels: ['観測結果', '未確定の周期'] }]
};
const frenchDeck = {
  title: 'La bibliothèque rouvre', languageTag: 'fr', theme: 'field',
  cards: [{ heading: 'Deux ans de travaux', copy: 'La bibliothèque rouvre après deux ans de travaux.', scene: 'stack', labels: ['Travaux', 'Bibliothèque'] }]
};
const invalidFirst = JSON.stringify({ ...secondDeck.cards[0], heading: 'DISCARDED_DRAFT' });
const invalidRaw = ' \n' + JSON.stringify({ ...secondDeck, cards: [
  JSON.parse(invalidFirst), { ...secondDeck.cards[0], scene: 'unknown scene' }
] }) + '\t';
const dummy = 'fixture-only-key';
const replacementKey = 'fixture.authorization+replacement/only=';

const server = createServer((req, res) => {
  res.setHeader('Content-Type', 'text/html;charset=utf-8');
  if (req.url.startsWith('/empty')) return res.end('<main><p>Not enough to read.</p></main>');
  if (req.url.startsWith('/language-')) {
    const suffix = req.url.slice('/language-'.length);
    const french = suffix === 'french' || suffix === 'manual';
    const title = french ? 'La bibliothèque rouvre' : `Language fixture ${suffix}`;
    const language = suffix === 'french' || suffix === 'manual' ? ' lang="en"' : suffix === 'outside' ? ' lang="la"' : ' lang="und"';
    return res.end(`<html${language}><title>${title}</title><article><h1>${title}</h1>${(french ? frenchProse : prose).map((p) => `<p>${p}</p>`).join('')}</article></html>`);
  }
  if (req.url.startsWith('/observatory')) return res.end(`<title>Desert observatory</title><article><h1>Desert observatory</h1>${secondProse.map((p) => `<p>${p}</p>`).join('')}</article>`);
  res.end(`<title>Public planning story</title><nav><p>Menu clutter</p></nav><main><article>
    <h1>Local decision</h1><div itemprop="articleBody"><p>${prose[0]}</p>
    <p hidden>HIDDEN_MARKER ${prose[0]}</p><div class="cookie-banner"><p>COOKIE_MARKER ${prose[0]}</p></div>
    <p>${prose[1]} Visit https://example.test/about?sensitive=abc for more.</p><aside><p>ASIDE_MARKER ${prose[0]}</p></aside>
    <h2>Next steps</h2><p>${prose[2]}</p></div></article></main><footer><p>Footer clutter</p></footer>`);
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const base = `http://article.example.test:${server.address().port}`;
const profile = await mkdtemp(join(tmpdir(), 'flipshorts-chrome-test-'));
const chrome = spawn(process.env.FLIPSHORTS_CHROME ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
  '--headless=new', '--window-size=1200,1000', '--no-first-run', '--no-default-browser-check', '--remote-debugging-pipe',
  '--enable-unsafe-extension-debugging', '--disable-background-networking', '--no-proxy-server',
  '--host-resolver-rules=MAP article.example.test 127.0.0.1, MAP * ~NOTFOUND',
  `--user-data-dir=${profile}`, 'about:blank'
], { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] });
const ended = new Promise((done) => chrome.once('exit', done));
let errors = '';
chrome.stderr.on('data', (buffer) => { errors = (errors + buffer).slice(-4000); });
chrome.stdio[3].on('error', () => {});
const pending = new Map();
let increment = 0, wire = '';
chrome.stdio[4].setEncoding('utf8');
chrome.stdio[4].on('data', (data) => {
  wire += data;
  let zero;
  while ((zero = wire.indexOf('\0')) >= 0) {
    const message = JSON.parse(wire.slice(0, zero));
    wire = wire.slice(zero + 1);
    const waiter = pending.get(message.id);
    if (!waiter) continue;
    pending.delete(message.id);
    clearTimeout(waiter.timer);
    if (message.error) waiter.reject(new Error(`${waiter.method}: ${message.error.message}`));
    else waiter.ok(message.result);
  }
});
function cdp(method, params = {}, sessionId) {
  return new Promise((ok, reject) => {
    const id = ++increment;
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`Timed out: ${method}\n${errors}`)); }, 8000);
    pending.set(id, { ok, reject, timer, method });
    chrome.stdio[3].write(`${JSON.stringify({ id, method, params, sessionId })}\0`);
  });
}
const attach = async (targetId) => (await cdp('Target.attachToTarget', { targetId, flatten: true })).sessionId;
const targets = async () => (await cdp('Target.getTargets')).targetInfos;
async function openTab(url) {
  const { targetId } = await cdp('Target.createTarget', { url, forTab: true });
  const page = await until(async () => (await targets()).find((entry) => entry.type === 'page' && entry.url === url), 'article page target');
  return { targetId, page: await attach(page.targetId) };
}
async function until(read, label, attempts = 60) {
  for (let loop = 0; loop < attempts; loop++) {
    const value = await read();
    if (value) return value;
    await sleep(100);
  }
  throw new Error('Browser check timed out: ' + label);
}
async function evaluate(session, expr) {
  const data = await cdp('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, session);
  if (data.exceptionDetails) throw new Error(data.exceptionDetails.exception?.description ?? data.exceptionDetails.text);
  return data.result.value;
}
async function trustedClick(session, selector, root = session, [left, top] = [0, 0]) {
  await evaluate(session, `document.querySelector(${JSON.stringify(selector)}).scrollIntoView({block:'center'})`);
  await frameTick(session);
  const [dx, dy] = await center(session, selector);
  const x = left + dx, y = top + dy;
  await cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }, root);
  await cdp('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 }, root);
  await cdp('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 }, root);
}
async function debugAction(reader, page, offset, action = '#debug-switch') {
  await trustedClick(reader, '#debug-toggle', page, offset);
  await until(() => evaluate(reader, `!document.querySelector('#debug-menu').hidden`), 'debug menu opens');
  await trustedClick(reader, action, page, offset);
  await until(() => evaluate(reader, `document.querySelector('#debug-menu').hidden`), 'debug menu closes on selection');
}
const flipIdle = (reader) => until(() => evaluate(reader, `!document.querySelector('#card-turn').getAnimations().some(a=>a.id==='card-flip')`), 'card flip settles');
const cardLayout = (reader) => evaluate(reader, `({
  boxes:['#card','#cue','.pager'].map(s=>{const {left,top,width,height}=document.querySelector(s).getBoundingClientRect();return [left,top,width,height]}),
  scroll:document.querySelector('#reader-body').scrollTop
})`);
const setLanguage = (session, language) => evaluate(session, `(() => {
  const preset=document.querySelector('#language-preset'), input=document.querySelector('#language');
  preset.value='custom';preset.dispatchEvent(new Event('change'));
  input.value=${JSON.stringify(language)};input.dispatchEvent(new Event('input'));
})()`);
const overlayOffset = (page) => evaluate(page, `[...document.documentElement.children].filter(n=>n.style.zIndex==='2147483647').map(n=>[n.getBoundingClientRect().left,n.getBoundingClientRect().top])[0]`);
const overlayBox = (page) => evaluate(page, `[...document.documentElement.children].find(n=>n.style.zIndex==='2147483647').getBoundingClientRect().toJSON()`);
const center = (session, selector) => evaluate(session, `((b)=>[b.left+b.width/2,b.top+b.height/2])(document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect())`);
const frameTick = (session) => evaluate(session, 'new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))');
const settings = (reader, expression) => evaluate(reader, `((doc)=>${expression})(document.querySelector('.inline-settings-frame')?.contentDocument)`);
async function submitSettings(reader, selector) {
  await settings(reader, `doc.querySelector(${JSON.stringify(selector)}).focus()`);
  await press(reader, 'Enter', 13);
}
const press = async (session, key, windowsVirtualKeyCode, code = key) => {
  const text = key === 'Enter' ? '\r' : key.length === 1 ? key : '';
  await cdp('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', key, code, windowsVirtualKeyCode, text }, session);
  await cdp('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode }, session);
};
const scheme = (session, value, transparency = 'no-preference') => cdp('Emulation.setEmulatedMedia', {
  features: [{ name: 'prefers-color-scheme', value }, { name: 'prefers-reduced-transparency', value: transparency }]
}, session);
const compareColor = (a, b) => a.some((channel, i) => channel !== b[i]);
const contrast = (a, b) => {
  const luminance = (color) => color.slice(0, 3).map((value) => {
    const channel = value / 255;
    return channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4;
  }).reduce((sum, channel, i) => sum + channel * [.2126, .7152, .0722][i], 0);
  const values = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (values[0] + .05) / (values[1] + .05);
};
async function pixel(session, x, y) {
  const { data } = await cdp('Page.captureScreenshot', { format: 'png', clip: { x, y, width: 1, height: 1, scale: 1 } }, session);
  const png = Buffer.from(data, 'base64');
  const chunks = [];
  assert.equal(png.readUInt32BE(16), 1);
  assert.equal(png.readUInt32BE(20), 1);
  for (let i = 8; i < png.length;) {
    const length = png.readUInt32BE(i);
    if (png.toString('ascii', i + 4, i + 8) === 'IDAT') chunks.push(png.subarray(i + 8, i + 8 + length));
    i += 12 + length;
  }
  return [...inflateSync(Buffer.concat(chunks)).subarray(1, 4)];
}
async function assertDocked(page, gutter) {
  const box = await overlayBox(page);
  const { width, height } = await evaluate(page, '({width:visualViewport.width,height:visualViewport.height})');
  for (const gap of [box.top, width - box.right, height - box.bottom]) assert(Math.abs(gap - gutter) <= 1, `docking gutter ${gap}, expected ${gutter}`);
  return box;
}
async function checkScroll(reader, page) {
  const getState = () => evaluate(reader, `(() => {
    const body = document.querySelector('#reader-body');
    return { top: body.scrollTop, total: body.scrollHeight, height: body.clientHeight, page: document.scrollingElement.scrollTop,
      gearTop: document.querySelector('#gear').getBoundingClientRect().top };
  })()`);
  const before = await getState();
  assert(before.total > before.height, `content is scrollable: ${JSON.stringify(before)}`);
  const box = await overlayBox(page);
  await cdp('Input.dispatchMouseEvent', { type: 'mouseWheel', x: box.left + 25, y: box.top + 115, deltaX: 0, deltaY: 235 }, page);
  await until(async () => (await getState()).top > before.top, 'content scrollbar advances with wheel');
  const after = await getState();
  assert.equal(after.page, 0);
  assert.equal(after.gearTop, before.gearTop);
  assert.deepEqual(await overlayBox(page), box);
  await evaluate(reader, `document.querySelector('#reader-body').scrollTop=0`);
}

try {
  const version = await cdp('Browser.getVersion');
  const { id } = await cdp('Extensions.loadUnpacked', { path: resolve('FlipShorts') });
  const origin = `chrome-extension://${id}`;
  const service = await until(async () => (await targets()).find((entry) => entry.type === 'service_worker' && entry.url === `${origin}/worker.js`), 'extension worker');
  const worker = await attach(service.targetId);
  await until(() => evaluate(worker, 'globalThis.chrome?.action?.onClicked.hasListeners()'), 'registered toolbar listener');
  const { targetId, page } = await openTab(`${base}/article?privateQuery=NEVER_SEND`);
  await until(() => evaluate(page, `document.querySelector('article') !== null`), 'fixture article');
  await cdp('Target.activateTarget', { targetId });
  assert.equal((await cdp('Extensions.getExtensions')).extensions.find((ext) => ext.id === id).enabled, true);
  await cdp('Extensions.triggerAction', { id, targetId });
  const frame = await until(async () => (await targets()).find((entry) => entry.type === 'iframe' && entry.url.startsWith(`${origin}/reader.html`)), 'mounted extension iframe');
  const reader = await attach(frame.targetId);
  await until(() => evaluate(reader, `document.querySelector('#article-title')?.textContent === 'Local decision'`), 'automatic local extraction');
  await until(() => evaluate(reader, `!document.querySelector('#key-alert').hidden && /No Gemini key configured/.test(document.querySelector('#key-message').textContent)`), 'immediate missing-key alert');
  assert.equal(await evaluate(reader, `document.querySelector('#key-message').getAttribute('role')`), 'alert');
  assert.equal(await evaluate(reader, `document.querySelector('.head-actions #gear').getAttribute('aria-label')`), 'Gemini settings');
  const initial = await assertDocked(page, 22);
  assert.equal(await evaluate(reader, `document.querySelector('#options summary').textContent.trim()`), 'Adjust language, visual and tone');
  assert.equal(await evaluate(reader, `document.querySelector('#review summary').textContent.trim()`), 'Review extracted text');
  const disclosureState = (session = reader) => evaluate(session, `['#options','#review'].map(s=>document.querySelector(s).open)`);
  const noDemo = (session) => evaluate(session, `document.querySelector('#sample-empty').hidden &&
    ![...document.querySelectorAll('button, a')].filter(n=>n.getClientRects().length).some(n=>/offline|sample|example/i.test(n.textContent))`);
  assert.deepEqual(await disclosureState(), [false, false]);
  assert.equal(await noDemo(reader), true);
  const verifyReadingControls = (section) => evaluate(reader, `(() => {
    const options = document.querySelector('#options');
    const follows = (a,b) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    const rows = ['#options','#review'].map(s=>document.querySelector(s+' summary'));
    return options.querySelector('#language-preset').type === 'select-one' && Boolean(options.querySelector('#style')) &&
      Boolean(options.querySelector('#tone')) && follows(document.querySelector('${section}'), options) &&
      options.nextElementSibling.id === 'review' && rows.every(s=>s.getBoundingClientRect().right - s.querySelector('svg').getBoundingClientRect().right < 2);
  })()`);
  assert.equal(await verifyReadingControls('#setup'), true);
  await evaluate(reader, `document.querySelector('#options summary').focus()`);
  await press(reader, 'Enter', 13);
  await until(async () => (await disclosureState())[0], 'adjustment keyboard expands');
  assert.deepEqual(await disclosureState(), [true, false]);
  const getLanguagePicker = () => evaluate(reader, `(() => {
    const select=document.querySelector('#language-preset');
    return { value:select.value, options:[...select.options].map(option=>option.value),
      customHidden:document.querySelector('#custom-language').hidden };
  })()`);
  const { options: presets } = await getLanguagePicker();
  assert(presets.length >= 85);
  for (const tag of ['en', 'kn', 'de', 'sw', 'pa-Arab', 'hi', 'vi', 'ar', 'zh-Hans', 'zh-Hant', 'pt-BR', 'custom']) assert(presets.includes(tag), tag);
  assert.deepEqual(await getLanguagePicker(), { value: 'en', options: presets, customHidden: true });
  const languageLabels = await evaluate(reader, `[...document.querySelector('#language-preset').options].slice(0,-1)
    .map(o=>o.label.replace(' (default as detected)',''))`);
  assert.deepEqual(languageLabels, [...languageLabels].sort((a,b) => a.localeCompare(b, 'en')));
  assert.equal(await evaluate(reader, `document.querySelector('#language-preset').selectedOptions[0].label`), 'English (default as detected)');
  await evaluate(reader, `document.querySelector('#language-preset').focus()`);
  await press(reader, 'ArrowDown', 40);
  const nextPreset = presets[presets.indexOf('en') + 1];
  await until(async () => (await getLanguagePicker()).value === nextPreset, 'keyboard can select another preset without clearing English');
  assert.deepEqual(await getLanguagePicker(), { value: nextPreset, options: presets, customHidden: true });
  await press(reader, 'End', 35);
  await until(async () => !(await getLanguagePicker()).customHidden, 'keyboard can reveal custom language');
  await press(reader, 'Tab', 9);
  assert.equal(await evaluate(reader, `document.activeElement.id==='language'`), true);
  await cdp('Input.insertText', { text: 'pt-BR' }, reader);
  await press(reader, 'Tab', 9);
  assert.equal(await evaluate(reader, `document.querySelector('#language').value==='pt-BR' && document.querySelector('#language').getAttribute('aria-invalid')==='false'`), true);
  await evaluate(reader, `document.querySelector('#language-preset').focus()`);
  await press(reader, 'Home', 36);
  await until(async () => (await getLanguagePicker()).value === presets[0], 'preset picker remains usable after choosing custom');
  await press(reader, 'End', 35);
  await until(async () => !(await getLanguagePicker()).customHidden, 'reopen custom input');
  assert.equal(await evaluate(reader, `document.querySelector('#language').value==='pt-BR'`), true);
  await evaluate(reader, `(() => {
    const preset=document.querySelector('#language-preset');preset.value='en';preset.dispatchEvent(new Event('change'));
  })()`);
  await evaluate(reader, `document.querySelector('#review summary').focus()`);
  await press(reader, ' ', 32, 'Space');
  await until(async () => (await disclosureState())[1], 'source review keyboard expands');
  assert.deepEqual(await disclosureState(), [true, true]);
  await evaluate(reader, `document.querySelector('#options summary').focus()`);
  await press(reader, 'Enter', 13);
  await until(async () => !(await disclosureState())[0], 'adjustment closes independently');
  assert.deepEqual(await disclosureState(), [false, true]);
  assert.deepEqual(await overlayBox(page), initial);
  assert.equal(await evaluate(reader, `document.querySelector('#article-preview').getClientRects().length > 0`), true);
  await evaluate(reader, `document.querySelector('#options').open=true;document.querySelector('#reader-body').scrollTop=0`);
  await cdp('Emulation.setDeviceMetricsOverride', { width: 1180, height: 760, deviceScaleFactor: 1, mobile: false }, page);
  await until(async () => (await overlayBox(page)).bottom <= 760, 'desktop panel resizes');
  await assertDocked(page, 22);
  await checkScroll(reader, page);
  await cdp('Emulation.setDeviceMetricsOverride', { width: 330, height: 385, deviceScaleFactor: 1, mobile: false }, page);
  await until(async () => (await overlayBox(page)).right <= 330, 'short viewport resize');
  const compact = await assertDocked(page, 14);
  await checkScroll(reader, page);
  await evaluate(reader, `document.querySelector('#options').open=false;document.querySelector('#review').open=false`);
  assert.deepEqual(await overlayBox(page), compact);
  await cdp('Emulation.clearDeviceMetricsOverride', {}, page);
  await until(async () => (await overlayBox(page)).right >= initial.right - 1, 'returns to normal desktop width');
  await assertDocked(page, 22);
  await cdp('Emulation.setPageScaleFactor', { pageScaleFactor: 1.3 }, page);
  await until(async () => (await overlayBox(page)).right < initial.right - 20, 'panel fits the zoomed visual viewport');
  await assertDocked(page, 22);
  await cdp('Emulation.setPageScaleFactor', { pageScaleFactor: 1 }, page);
  await until(async () => (await overlayBox(page)).right >= initial.right - 1, 'restores right docking after zoom');
  assert.equal(await evaluate(reader, `document.querySelector('#summarize').textContent`), 'Summarize this article with Gemini');
  assert.equal(await evaluate(reader, `document.querySelector('#edition').hidden && document.querySelector('#sample-empty').hidden`), true);
  const extracted = await evaluate(reader, `document.querySelector('#article-preview').textContent`);
  for (const text of [...prose, 'Next steps', '[link omitted]']) assert(extracted.includes(text), text);
  for (const noise of ['HIDDEN_MARKER', 'COOKIE_MARKER', 'ASIDE_MARKER', 'sensitive=abc', 'NEVER_SEND']) assert(!extracted.includes(noise), noise);
  for (const mode of ['light', 'dark', 'light']) {
    await scheme(page, mode);
    await scheme(reader, mode);
    await until(() => evaluate(reader, `document.documentElement.dataset.theme === '${mode}'`), `live ${mode} theme`);
    await trustedClick(reader, '#transparency', page, await overlayOffset(page));
    assert.equal(await evaluate(reader, `document.querySelector('#transparency').nextElementSibling.id === 'gear' &&
      document.querySelector('#transparency').getAttribute('aria-expanded') === 'true' &&
      document.activeElement === document.querySelector('#surface-transparency')`), true);
    const appearance = () => evaluate(reader, `(() => {
      const ctx = document.createElement('canvas').getContext('2d');
      const rgba = (color) => {
        ctx.clearRect(0, 0, 1, 1);
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 1, 1);
        return Array.from(ctx.getImageData(0, 0, 1, 1).data);
      };
      const get = (selector, property) => rgba(getComputedStyle(document.querySelector(selector))[property]);
      const gradient = getComputedStyle(document.querySelector('#summarize')).backgroundImage;
      return {
        surface: get('#app','backgroundColor'), bodyText: get('#app','color'),
        alert: get('#key-alert','backgroundColor'), alertText: get('#key-message','color'),
        primaryStops: (gradient.match(/color\\([^)]+\\)/g) || []).map(rgba), primaryText: get('#summarize','color'),
        control: get('#language','backgroundColor'), controlText: get('#language','color'),
        popover: get('#transparency-panel','backgroundColor'),
        opacity: getComputedStyle(document.querySelector('#app')).opacity,
        gradient
      };
    })()`);
    await press(reader, 'Home', 36);
    await until(() => evaluate(reader, `document.querySelector('#surface-transparency').getAttribute('aria-valuetext')==='Opaque'`), 'range goes opaque');
    const opaque = await appearance();
    assert.equal(opaque.surface[3], 255);
    await press(reader, 'End', 35);
    await until(() => evaluate(reader, `document.querySelector('#surface-transparency').getAttribute('aria-valuetext')==='10% transparent'`), 'range changes transparency immediately');
    const colors = await appearance();
    assert(colors.surface[3] >= 228 && colors.surface[3] <= 231, 'surface is lightly translucent');
    assert.deepEqual({ ...opaque, surface: colors.surface }, colors, 'nothing but the surface changes');
    assert.equal(colors.popover[3], 255);
    assert.equal(colors.opacity, '1');
    assert.match(colors.gradient, /linear-gradient/);
    const [blue, green, yellow] = colors.primaryStops;
    assert(blue[2] > blue[1] && blue[1] > blue[0] && green[1] > green[0] && green[1] > green[2] && yellow[0] > yellow[2] && yellow[1] > yellow[2]);
    for (const baseColor of [0, 255]) {
      const alpha = colors.surface[3] / 255;
      const composite = colors.surface.slice(0, 3).map((channel) => channel * alpha + baseColor * (1 - alpha));
      assert(contrast(colors.bodyText, composite) >= 4.5, 'text remains readable against extreme backdrops');
    }
    for (const [surface, text] of [[colors.alert, colors.alertText], ...colors.primaryStops.map((color) => [color, colors.primaryText]), [colors.control, colors.controlText]]) {
      assert.equal(surface[3], 255);
      assert(contrast(surface, text) >= 4.5);
    }
    await press(reader, 'Escape', 27);
    assert.equal(await evaluate(reader, `document.querySelector('#transparency-panel').hidden && document.activeElement.id === 'transparency'`), true);
  }
  await scheme(reader, 'light', 'reduce');
  const fallback = () => evaluate(reader, `getComputedStyle(document.querySelector('#app')).backgroundColor === getComputedStyle(document.querySelector('.masthead')).backgroundColor`);
  await until(async () => await fallback() && await evaluate(reader, `document.querySelector('#surface-transparency').disabled`), 'opaque reduced-transparency fallback');
  await scheme(reader, 'light');

  const mover = await center(reader, '#grip');
  const at = { x: initial.left + mover[0], y: initial.top + mover[1] };
  await evaluate(page, `globalThis.dragStarted=false;addEventListener('message',e=>{if(e.data?.type==='flipshorts:drag-start')dragStarted=true},{once:false})`);
  await cdp('Target.activateTarget', { targetId });
  await cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', ...at }, page);
  await cdp('Input.dispatchMouseEvent', { type: 'mousePressed', ...at, buttons: 1, button: 'left', clickCount: 1 }, page);
  await until(() => evaluate(page, 'dragStarted'), 'start mouse drag');
  await cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x: at.x - 156, y: at.y + 71, buttons: 1 }, page);
  await frameTick(reader);
  await cdp('Input.dispatchMouseEvent', { type: 'mouseReleased', x: at.x - 156, y: at.y + 71, button: 'left' }, page);
  await until(async () => (await overlayBox(page)).left < initial.left - 140, 'mouse reposition');
  const moved = await overlayBox(page);
  const touch = { x: moved.left + mover[0], y: moved.top + mover[1], id: 1 };
  await cdp('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 }, page);
  await cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [touch] }, page);
  await cdp('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 1, y: 1, id: 1 }] }, page);
  await cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }, page);
  await until(async () => (await overlayBox(page)).left <= 13, 'touch drag clamps the overlay to the viewport');
  await cdp('Emulation.setTouchEmulationEnabled', { enabled: false }, page);
  assert((await overlayBox(page)).top <= 9);
  await cdp('Emulation.setDeviceMetricsOverride', { width: 330, height: 470, deviceScaleFactor: 1, mobile: false }, page);
  await until(async () => {
    const box = await overlayBox(page);
    return box.x >= 0 && box.y >= 0 && box.right <= 330 && box.bottom <= 470;
  }, 'dialog clamped on viewport resize');
  await cdp('Emulation.clearDeviceMetricsOverride', {}, page);
  await evaluate(reader, `document.querySelector('#grip').focus()`);
  await cdp('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Home', code: 'Home', windowsVirtualKeyCode: 36 }, reader);
  await until(async () => (await overlayBox(page)).left >= initial.left - 4, 'keyboard move control resets overlay');
  await assertDocked(page, 22);

  const offset = await overlayOffset(page);
  await trustedClick(reader, '#summarize', page, offset);
  await until(() => evaluate(reader, `/Add a Gemini API key/.test(document.querySelector('#request-status').textContent)`), 'no-key error').catch(async (error) => {
    const detail = await evaluate(reader, `({
      language:document.querySelector('#language-preset').value, status:document.querySelector('#request-status').textContent,
      active:document.activeElement?.id, busy:document.querySelector('#summarize').ariaBusy
    })`);
    throw new Error(`${error.message}: ${JSON.stringify(detail)}`);
  });
  assert.equal(await evaluate(reader, `document.querySelectorAll('.debug-prompt').length===0`), true);
  await evaluate(reader, `document.querySelector('#debug-toggle').focus()`);
  await press(reader, 'Enter', 13);
  await until(() => evaluate(reader, `document.activeElement.id==='debug-switch' &&
    document.querySelector('#debug-toggle').getAttribute('aria-expanded')==='true' &&
    document.querySelector('#debug-toggle').getAttribute('aria-haspopup')==='menu' &&
    document.querySelector('#debug-switch').textContent==='Open debug view' &&
    document.querySelector('#debug-panel').hidden`), 'named icon opens the menu and focuses its first item');
  await press(reader, 'ArrowDown', 40);
  assert.equal(await evaluate(reader, `document.activeElement.id`), 'debug-simulate');
  await press(reader, 'Escape', 27);
  assert.equal(await evaluate(reader, `document.activeElement.id==='debug-toggle' &&
    document.querySelector('#debug-toggle').getAttribute('aria-expanded')==='false'`), true);
  await press(reader, 'ArrowUp', 38);
  assert.equal(await evaluate(reader, `document.activeElement.id`), 'debug-simulate');
  await press(reader, 'Home', 36);
  await press(reader, 'Enter', 13);
  await until(() => evaluate(reader, `!document.querySelector('#debug-panel').hidden &&
    /No validation ran/.test(document.querySelector('#debug-status').textContent)`), 'keyboard opens debug and shows early failure');
  await trustedClick(reader, '#debug-toggle', page, offset);
  await until(() => evaluate(reader, `!document.querySelector('#debug-menu').hidden &&
    document.querySelector('#debug-switch').textContent==='Back to reader' &&
    [...document.querySelectorAll('button')].filter(b=>b.textContent==='Simulate validation failure').length===1`), 'debug shows only the shared menu action');
  await trustedClick(reader, '#debug-heading', page, offset);
  assert.equal(await evaluate(reader, `document.querySelector('#debug-menu').hidden`), true);
  for (const mode of ['dark', 'light']) {
    await scheme(reader, mode);
    await trustedClick(reader, '#debug-toggle', page, offset);
    await until(() => evaluate(reader, `document.documentElement.dataset.theme==='${mode}' &&
      document.querySelector('#debug-menu').getBoundingClientRect().width>0`), 'menu fits and is visible in system theme');
    assert.equal(await evaluate(reader, `(() => {
      const r=document.querySelector('#debug-menu').getBoundingClientRect();
      return r.left>=0 && r.right<=innerWidth && r.top>=0 && r.bottom<=innerHeight;
    })()`), true);
    await press(reader, 'Escape', 27);
  }
  await debugAction(reader, page, offset, '#debug-simulate');
  await until(() => evaluate(reader, `/Simulated failure.*invalid summary after retrying/.test(document.querySelector('#debug-status').textContent)`), 'debug simulation fails both attempts without a key');
  const simulationReport = await evaluate(reader, `Array.from(document.querySelectorAll('.debug-attempt'), el=>({
    raw:el.querySelector('.debug-answer').textContent, retry:el.querySelector('.debug-retry').textContent,
    checks:Array.from(el.querySelectorAll('.debug-badge'),v=>v.dataset.status),
    rules:el.querySelector('.debug-rulebook').textContent, cost:el.querySelector('.debug-cost').textContent
  }))`);
  assert.equal(simulationReport.length, 2);
  assert.equal(await evaluate(reader, `document.querySelectorAll('.debug-attempt .debug-prompt:not([open])').length`), 2);
  assert.equal(await evaluate(reader, `document.querySelector('.debug-prompt summary').textContent==='Prompt used by local simulation' &&
    /Nothing was sent to Gemini/.test(document.querySelector('.debug-prompt-status').textContent)`), true);
  await evaluate(reader, `document.querySelector('.debug-prompt').open=true`);
  await until(() => evaluate(reader, `/Local test fixture/.test(document.querySelector('.debug-prompt-title').textContent)`), 'simulation discloses only its fictional prompt');
  await evaluate(reader, `document.querySelector('.debug-prompt').open=false`);
  for (const { raw, checks, rules, cost } of simulationReport) {
    assert.deepEqual(JSON.parse(raw).cards, []);
    assert.deepEqual(checks, ['pass', 'pass', 'pass', 'pass', 'fail']);
    assert.match(rules, /BCP 47/);
    assert.match(cost, /Not applicable \(simulation\)/);
  }
  assert.match(simulationReport[1].retry, /\(cards length\)/);
  assert.equal(await evaluate(reader, `JSON.parse(document.querySelector('#debug-schema').textContent).properties.cards.maxItems`), 10);
  for (const mode of ['dark', 'light']) {
    await scheme(reader, mode);
    await until(() => evaluate(reader, `document.documentElement.dataset.theme === '${mode}'`), 'validation badge theme');
    const badges = await evaluate(reader, `[...document.querySelectorAll('.debug-badge')].map(node=>{
      const ctx=document.createElement('canvas').getContext('2d');
      const rgb=value=>{
        ctx.clearRect(0,0,1,1);ctx.fillStyle=value;ctx.fillRect(0,0,1,1);
        return [...ctx.getImageData(0,0,1,1).data].slice(0,3);
      };
      const style=getComputedStyle(node);
      return [node.dataset.status,rgb(style.color),rgb(style.backgroundColor),node.textContent];
    })`);
    for (const [, foreground, background] of badges) assert(contrast(foreground, background) >= 4.5, `${mode} badge contrast`);
    const [, pass, passBg, passLabel] = badges.find(([status]) => status === 'pass');
    const [, fail, failBg, failLabel] = badges.find(([status]) => status === 'fail');
    for (const [r, g, b] of [pass, passBg]) assert(g > r && g > b, `${mode} pass shows green`);
    for (const [r, g, b] of [fail, failBg]) assert(r > g && r > b, `${mode} fail shows red`);
    assert.equal(passLabel, '✓Pass');
    assert.equal(failLabel, '×Fail');
  }
  await debugAction(reader, page, offset);
  assert.equal(await evaluate(reader, `!document.querySelector('#reader-body').hidden && document.querySelector('#edition').hidden &&
    /Simulated failure.*invalid summary after retrying/.test(document.querySelector('#request-status').textContent)`), true);
  const topPages = async () => (await targets()).filter((entry) => entry.type === 'page').map((entry) => entry.targetId).sort();
  const originalTabs = await topPages();
  await evaluate(reader, `globalThis.settingSignals=[];
    chrome.runtime.onMessage.addListener((message)=>{if (/^flipshorts:(settings-saved|settings-closed|key-cleared)$/.test(message.type)) settingSignals.push(Object.keys(message).sort())});`);
  await trustedClick(reader, '#settings-link', page, offset);
  await until(() => settings(reader, `doc?.querySelector('#model')?.value === '${defaultModel}'`), 'missing-key alert opens inline settings').catch(async (error) => {
    const detail = await evaluate(reader, `JSON.stringify({
      expanded:document.querySelector('#gear').getAttribute('aria-expanded'), src:document.querySelector('.inline-settings-frame')?.src,
      doc:document.querySelector('.inline-settings-frame')?.contentDocument?.querySelector('#settings-status')?.textContent,
      href:document.querySelector('.inline-settings-frame')?.contentDocument?.URL
    })`);
    throw new Error(`${error.message}: ${detail}`);
  });
  assert.deepEqual(await topPages(), originalTabs);
  assert.deepEqual(await settings(reader, `Array.from(doc.querySelectorAll('input, select, textarea'), element => [element.tagName, element.type, element.labels[0].textContent])`), [
    ['INPUT', 'password', 'Google AI Studio API key'], ['SELECT', 'select-one', 'Gemini model']
  ]);
  assert.equal(await settings(reader, `doc.activeElement.id === 'key' && doc.querySelector('#clear-key').disabled`), true);
  assert.equal(await settings(reader, 'doc.location.origin'), origin);
  const articleAccess = await evaluate(page, `(() => {
    try { return window.frames[0].frames[0].document.querySelector('#key').value; }
    catch(e) { return e.name; }
  })()`);
  assert(['TypeError', 'SecurityError'].includes(articleAccess));
  const unsafeStatus = await evaluate(reader, `chrome.runtime.sendMessage({type:'flipshorts:settings-status'})`);
  assert.match(unsafeStatus.error, /Open settings from the FlipShorts reader/);
  const tabId = await evaluate(reader, 'Number(location.hash.slice(1).split(":")[0])');
  const rogueUrl = `${origin}/settings.html?inline#${tabId}:00000000-0000-0000-0000-000000000000`;
  await evaluate(page, `(() => {
    const iframe=document.createElement('iframe');iframe.id='rogue';iframe.src=${JSON.stringify(rogueUrl)};document.body.append(iframe);
  })()`);
  const rogue = await until(async () => (await targets()).find((entry) => entry.url === rogueUrl), 'unauthorized web embedding of settings');
  const rogueSession = await attach(rogue.targetId);
  await until(() => evaluate(rogueSession, `/Open settings from the FlipShorts reader/.test(document.querySelector('#settings-status')?.textContent)`), 'unauthorized frame rejected');
  assert.equal(await evaluate(rogueSession, `document.querySelector('input[type=password]') === null`), true);
  assert.equal(await evaluate(page, `(() => {
    try { return document.querySelector('#rogue').contentWindow.document.origin; }
    catch(e) { return e.name; }
  })()`), 'SecurityError');
  await evaluate(page, `document.querySelector('#rogue').remove()`);
  await settings(reader, `(() => {
    doc.querySelector('#key').value=${JSON.stringify(dummy)};
    doc.querySelector('#model').value='gemini-3.6-flash';
  })()`);
  const savedIsolation = await evaluate(page, `document.documentElement.outerHTML.includes(${JSON.stringify(dummy)}) || !!document.querySelector('input[type=password]')`);
  assert.equal(savedIsolation, false);
  await submitSettings(reader, '[type=submit]');
  await until(() => evaluate(reader, `document.querySelector('#inline-settings').hidden &&
    document.querySelector('#key-alert').hidden && /settings saved/.test(document.querySelector('#inline-settings-status').textContent)`), 'key saved in place without tab change');
  assert.deepEqual(await topPages(), originalTabs);
  assert.equal(await evaluate(worker, `chrome.storage.session.get('geminiKey').then(v=>v.geminiKey===${JSON.stringify(dummy)})`), true);
  assert.equal(await evaluate(worker, `chrome.storage.local.get('geminiKey').then(v=>Object.hasOwn(v,'geminiKey'))`), false);
  const contentAccess = await evaluate(worker, `chrome.scripting.executeScript({target:{tabId:${tabId}},
    func:()=>chrome.storage.session.get('geminiKey').then(()=> 'unexpected success', error=>error.message)
  }).then(r=>r[0].result)`);
  assert.match(contentAccess, /[Aa]ccess.*not allowed/);
  assert.deepEqual(await evaluate(reader, 'settingSignals'), [['type']]);
  assert.equal(await evaluate(reader, `document.activeElement.id`), 'gear');
  await scheme(page, 'dark');
  await scheme(reader, 'dark');
  await trustedClick(reader, '#gear', page, offset);
  await until(() => settings(reader, `doc?.querySelector('#model')?.value === 'gemini-3.6-flash'`), 'gear opens the same settings after a key is set');
  assert.deepEqual(await topPages(), originalTabs);
  assert.equal(await settings(reader, `doc.documentElement.dataset.theme === 'dark' && doc.querySelector('#key').value === '' &&
    /session-only key is saved/.test(doc.querySelector('#key-state').textContent)`), true);
  assert.equal(await settings(reader, `doc.scrollingElement.scrollHeight <= doc.defaultView.innerHeight`), true);
  await trustedClick(reader, '#gear', page, offset);
  await until(() => evaluate(reader, `document.querySelector('#inline-settings').hidden`), 'gear toggles inline settings closed');
  await trustedClick(reader, '#gear', page, offset);
  await until(() => settings(reader, `doc?.activeElement?.id === 'key'`), 'gear reopens settings and focuses masked field');
  await press(reader, 'Escape', 27);
  await until(() => evaluate(reader, `document.querySelector('#inline-settings').hidden && document.activeElement.id === 'gear'`), 'inline Escape closes just settings and restores focus');
  await evaluate(worker, `globalThis.mockCalls=[]; globalThis.mockStatus=0; globalThis.mockMode='gate'; globalThis.aborted=0; globalThis.fetch=async (url, options)=>{
    const source=JSON.parse(JSON.parse(options.body).contents[0].parts[0].text);
    const expectedKey=source.title==='Local decision' ? ${JSON.stringify(dummy)} : ${JSON.stringify(replacementKey)};
    mockCalls.push({url, source, body:options.body, fakeHeader:options.headers['x-goog-api-key']===expectedKey});
    if(mockMode==='503-once'){
      mockMode='gate';
      return new Response('provider diagnostic should not surface',{status:503,headers:{'Retry-After':'1'}});
    }
    if(mockStatus) return new Response(null,{status:mockStatus});
    if(source.title===${JSON.stringify(frenchDeck.title)}) {
      return new Response('data: '+JSON.stringify({candidates:[{content:{parts:[{text:${JSON.stringify(JSON.stringify(frenchDeck))}}]},finishReason:'STOP'}]})+'\\n\\n',
        {headers:{'Content-Type':'text/event-stream'}});
    }
    const data=source.title==='Local decision' ? ${JSON.stringify(deck)} : ${JSON.stringify(secondDeck)};
    const isFirst=source.title==='Local decision';
    const json=isFirst ? ${JSON.stringify(firstAnswer)} : JSON.stringify(data);
    const encoder=new TextEncoder();
    return new Response(new ReadableStream({start(controller){
      options.signal.addEventListener('abort',()=>{globalThis.aborted++;try{controller.error(options.signal.reason)}catch{}},{once:true});
      const event=(parts,finishReason)=>controller.enqueue(encoder.encode('data: '+JSON.stringify({candidates:[{content:{parts},finishReason}],
        usageMetadata:finishReason==='STOP'?{promptTokenCount:100,cachedContentTokenCount:20,candidatesTokenCount:20,thoughtsTokenCount:10,totalTokenCount:130}:undefined})+'\\n\\n'));
      const send=(text, finish)=>event(text ? [{text}] : [],finish);
      if(mockMode==='malformed-json'){
        send(' {"broken": } ','STOP');controller.close();
      } else if(mockMode==='capped-json'){
        send(' {}'+' '.repeat(25000),'STOP');controller.close();
      } else if(mockMode==='bad-once'){
        mockMode='gate';
        const invalid=${JSON.stringify(invalidRaw)};
        const span=${JSON.stringify(invalidFirst)};
        const end=invalid.indexOf(span)+span.length;
        send(invalid.slice(0,end));
        globalThis.rejectAnswer=()=>{send(invalid.slice(end),'STOP');controller.close()};
      } else {
        const first=data.cards[0];
        const a=json.indexOf(first.heading)+4;
        const copy=json.indexOf(first.copy.slice(0,8))+8;
        const span=isFirst ? ${JSON.stringify(firstRaw)} : JSON.stringify(first);
        const b=json.indexOf(span)+span.length;
        if(JSON.parse(options.body).generationConfig.thinkingConfig) event([{thought:true,text:'Gemini supplied a brief summary.',thoughtSignature:'NOT_A_SUMMARY'}]);
        send(json.slice(0,a));
        globalThis.writeCopy=()=>send(json.slice(a,copy));
        globalThis.formFirst=()=>send(json.slice(copy,b));
        globalThis.writeRest=()=>send(json.slice(b));
        globalThis.endAnswer=()=>{send('', 'STOP');controller.close()};
        globalThis.failStream=()=>{controller.enqueue(encoder.encode('data: '+JSON.stringify({error:{code:503,status:'UNAVAILABLE',message:'provider diagnostic should not surface'}})+'\\n\\n'));controller.close()};
      }
    }}),{headers:{'Content-Type':'text/event-stream'}});
  }; true`);
  await cdp('Target.activateTarget', { targetId });
  await until(() => evaluate(reader, `document.querySelector('#key-alert').hidden && !document.querySelector('#gear').hidden`), 'key alert updates after returning');
  assert.deepEqual(await evaluate(worker, 'mockCalls'), []);
  assert.equal(await evaluate(page, `!!globalThis.chrome?.storage || document.documentElement.outerHTML.includes(${JSON.stringify(dummy)})`), false);
  await evaluate(reader, `document.querySelector('#options').open=true;document.querySelector('#review summary').focus()`);
  await press(reader, 'Tab', 9);
  assert.equal(await evaluate(reader, `document.activeElement.id === 'summarize' && getComputedStyle(document.activeElement).outlineStyle === 'solid'`), true);
  await setLanguage(reader, 'ar-EG');
  await evaluate(reader, `document.querySelector('#include-reasoning').checked=true`);
  assert.equal(await evaluate(reader, `document.querySelector('#article-preview').textContent`), extracted);
  await evaluate(reader, `(() => {
    const r=id=>document.getElementById(id);
    globalThis.cadenceTimes = { live: {}, playback: {} };
    const sample = (times, heading, copy, formed) => {
      if (heading.length === 4 && !copy) times.heading ??= performance.now();
      if (copy.length === 8) times.copy ??= performance.now();
      if (times.copy && formed) times.formed ??= performance.now();
    };
    new MutationObserver(() => {
      sample(cadenceTimes.live, r('heading').textContent, r('copy').textContent, r('counter').textContent==='1 card ready');
      sample(cadenceTimes.playback, r('replay-heading').textContent, r('replay-copy').textContent,
        r('replay-heading').hidden && r('replay-card').textContent==='Replay streaming');
    }).observe(r('edition'), {subtree:true, childList:true, attributes:true, attributeFilter:['hidden']});
  })()`);
  await trustedClick(reader, '#summarize', page, offset);
  await until(() => evaluate(reader, `document.querySelector('#heading').textContent === ${JSON.stringify(deck.cards[0].heading.slice(0, 4))}`), 'draft text appears while SSE is open');
  assert.equal(await evaluate(reader, `document.querySelector('#kicker').textContent === 'Writing card…' &&
    document.querySelector('#next').disabled && !document.querySelector('#reasoning').hidden &&
    !document.querySelector('#reasoning').open && document.querySelector('#edition-type').textContent.includes('NOT YET VERIFIED')`), true);
  assert.equal(await evaluate(reader, `document.querySelector('#reasoning-text').textContent`), 'Gemini supplied a brief summary.');
  await sleep(260);
  await evaluate(worker, 'writeCopy()');
  await until(() => evaluate(reader, `document.querySelector('#copy').textContent === ${JSON.stringify(deck.cards[0].copy.slice(0, 8))}`), 'card copy streams before validation');
  await trustedClick(reader, '#debug-toggle', page, offset);
  assert.equal(await evaluate(reader, `document.querySelector('#debug-simulate').disabled &&
    !document.querySelector('#debug-switch').disabled`), true);
  await trustedClick(reader, '#debug-switch', page, offset);
  await until(() => evaluate(reader, `document.querySelector('.debug-answer')?.textContent.includes(${JSON.stringify(deck.cards[0].copy.slice(0, 8))})`), 'debug sees exact partial answer without stopping the stream');
  await evaluate(reader, `document.querySelector('.debug-prompt').open=true`);
  await until(() => evaluate(reader, `document.querySelector('.debug-prompt-language').textContent==='Output language: ar-EG'`), 'readable prompt opens while streaming');
  assert.equal(await evaluate(reader, `!document.querySelector('.debug-prompt-article').open &&
    !document.querySelector('.debug-prompt-prose').textContent &&
    /receipt is not confirmed/.test(document.querySelector('.debug-prompt-status').textContent)`), true);
  await evaluate(reader, `document.querySelector('.debug-prompt .json-mode').click()`);
  const capturedRequest = await evaluate(reader, `document.querySelector('.debug-request-json').textContent`);
  const wireRequest = await evaluate(worker, 'mockCalls[0].body');
  assert.equal(capturedRequest, JSON.stringify(JSON.parse(wireRequest), null, 2));
  assert.equal(JSON.stringify(JSON.parse(capturedRequest)), wireRequest);
  assert.match(capturedRequest, /^\{\n {2}"systemInstruction": \{/);
  assert.equal(typeof JSON.parse(capturedRequest).contents[0].parts[0].text, 'string');
  assert(!capturedRequest.includes(dummy) && !capturedRequest.includes('Gemini supplied') && !capturedRequest.includes('NEVER_SEND'));
  assert.equal(JSON.parse(capturedRequest).generationConfig.responseMimeType, 'application/json');
  await evaluate(reader, `document.querySelector('.debug-prompt .json-mode').click();document.querySelector('.debug-prompt-article').open=true`);
  await until(() => evaluate(reader, `document.querySelector('.debug-prompt-prose').textContent.length>0`), 'nested source is available on demand');
  assert.equal(await evaluate(reader, `document.querySelector('.debug-prompt-prose').textContent`), extracted.slice('Local decision\n\n'.length));
  await evaluate(reader, `document.querySelector('.debug-prompt-article').open=false;document.querySelector('.debug-prompt').open=false`);
  assert.equal(await evaluate(reader, `document.querySelector('.debug-answer').textContent.includes('Gemini supplied') === false &&
    document.querySelector('.debug-answer-mode').hidden &&
    document.querySelector('.debug-answer-note').textContent.includes('Formatting unavailable')`), true);
  await debugAction(reader, page, offset);
  await sleep(260);
  await evaluate(worker, 'formFirst()');
  await until(() => evaluate(reader, `document.querySelector('#counter').textContent === '1 card ready'`), 'first validated preview card before finish');
  assert.equal(await evaluate(reader, `document.querySelector('#next').disabled`), true);
  const neighbors = (session) => evaluate(session, `Array.from(document.querySelectorAll('.neighbor button'),b=>Number(b.dataset.index))`);
  assert.deepEqual(await neighbors(reader), []);
  await evaluate(reader, `document.querySelector('#flip-card').scrollIntoView({block:'center'});document.querySelector('#flip-card').focus({preventScroll:true})`);
  await frameTick(reader);
  const frontLayout = await cardLayout(reader);
  await press(reader, 'Enter', 13);
  await until(() => evaluate(reader, `(() => {
    const a=document.querySelector('#card-turn').getAnimations().find(a=>a.id==='card-flip');
    const matrix=new DOMMatrixReadOnly(getComputedStyle(document.querySelector('#card-turn')).transform);
    return a?.playState==='running' && Math.abs(matrix.m13)>0.1;
  })()`), 'real intermediate perspective rotation is visible');
  assert.deepEqual(await cardLayout(reader), frontLayout);
  await flipIdle(reader);
  assert.deepEqual(await cardLayout(reader), frontLayout);
  assert.equal(await evaluate(reader, `(() => {
    const card=document.querySelector('#card'), back=document.querySelector('#card-json');
    return document.activeElement.id==='flip-back' && document.querySelector('#card-front').inert && !back.inert &&
      back.offsetWidth===card.offsetWidth && back.offsetHeight===card.offsetHeight &&
      getComputedStyle(back).backfaceVisibility==='hidden';
  })()`), true);
  assert.equal(await evaluate(reader, `document.querySelector('#card-raw').textContent`), firstFormatted);
  assert.equal(await evaluate(reader, `document.querySelector('#card-raw').scrollWidth === document.querySelector('#card-raw').clientWidth`), true);
  const replayPrefix = (text) => evaluate(reader, `(() => {
    const text=document.querySelector('#card-raw').textContent; const full=${JSON.stringify(text)};
    return text.length>0 && text.length<full.length && full.startsWith(text) &&
      document.querySelector('#replay-json').textContent==='Show full text' &&
      !document.querySelector('#card-json').inert && document.querySelector('#card-front').inert &&
      document.querySelector('#kicker').textContent==='CARD / 01';
  })()`);
  await trustedClick(reader, '#replay-json', page, offset);
  await until(() => replayPrefix(firstFormatted), 'formatted JSON replays progressively on the same card face');
  await trustedClick(reader, '#replay-json', page, offset);
  assert.equal(await evaluate(reader, `document.querySelector('#card-raw').textContent`), firstFormatted);
  await trustedClick(reader, '#card-json-mode', page, offset);
  assert.equal(await evaluate(reader, `document.querySelector('#card-raw').textContent`), firstRaw);
  const rawLayout = await cardLayout(reader);
  assert.equal(await evaluate(reader, `(() => {
    const pre=document.querySelector('#card-raw');
    pre.scrollTop=180;
    return pre.scrollTop>0 && pre.scrollWidth===pre.clientWidth;
  })()`), true);
  assert.deepEqual(await cardLayout(reader), rawLayout);
  await trustedClick(reader, '#replay-json', page, offset);
  await until(() => replayPrefix(firstRaw), 'raw JSON replays with exact source spacing and escapes');
  await trustedClick(reader, '#card-json-mode', page, offset);
  assert.equal(await evaluate(reader, `document.querySelector('#card-raw').textContent`), firstFormatted);
  assert.equal(await evaluate(reader, `document.querySelector('#replay-json').textContent`), 'Replay JSON');
  await evaluate(reader, `document.querySelector('#flip-back').focus({preventScroll:true})`);
  await press(reader, 'Enter', 13);
  assert.equal(await evaluate(reader, `document.querySelector('#card-raw').textContent`), firstFormatted);
  await flipIdle(reader);
  assert.equal(await evaluate(reader, `document.activeElement.id==='flip-card' && document.querySelector('#card-json').inert &&
    document.querySelector('#card-raw').textContent===''`), true);
  assert.equal(await evaluate(reader, `document.querySelector('#replay-card').textContent==='Replay streaming' &&
    !document.querySelector('#replay-slow').hidden && document.querySelector('#replay-timing-note').hidden`), true);
  await trustedClick(reader, '#replay-card', page, offset);
  await until(() => evaluate(reader, `Boolean(cadenceTimes.playback.formed)`), 'observed timing replay goes from first text to card formation');
  const timeline = await evaluate(reader, 'cadenceTimes');
  for (const point of ['copy', 'formed']) {
    const original = timeline.live[point] - timeline.live.heading;
    const replayed = timeline.playback[point] - timeline.playback.heading;
    assert(original >= 225 && Math.abs(replayed - original) < 110, `${point}: original ${original}ms, replayed ${replayed}ms`);
  }
  assert.equal(await evaluate(worker, 'mockCalls.length'), 1);
  await trustedClick(reader, '#replay-slow', page, offset);
  await until(() => evaluate(reader, `document.querySelector('#replay-heading').textContent.length>0 &&
    document.querySelector('#replay-heading').textContent.length<document.querySelector('#heading').textContent.length &&
    document.querySelector('#replay-slow').textContent==='Show full text'`), 'slower option remains available while stream is open');
  await trustedClick(reader, '#replay-slow', page, offset);
  assert.equal(await evaluate(reader, `document.querySelector('#replay-heading').hidden`), true);
  await evaluate(reader, `globalThis.firstText=document.querySelector('#copy').textContent; globalThis.firstBox=document.querySelector('#card').getBoundingClientRect().toJSON()`);
  await evaluate(worker, 'writeRest()');
  await until(() => evaluate(reader, `document.querySelector('#counter').textContent === '5 cards ready' && !document.querySelector('#next').disabled`), 'Next unlocks and shows ready neighbors as cards validate');
  assert.equal(await evaluate(reader, `firstText === document.querySelector('#copy').textContent &&
    JSON.stringify(firstBox)===JSON.stringify(document.querySelector('#card').getBoundingClientRect().toJSON())`), true);
  await evaluate(reader, `document.querySelector('#heading').focus()`);
  await press(reader, 'ArrowRight', 39);
  assert.equal(await evaluate(reader, `document.querySelector('#heading').textContent`), deck.cards[1].heading);
  await press(reader, 'ArrowLeft', 37);
  assert.deepEqual(await neighbors(reader), [1]);
  assert.equal(await evaluate(reader, `document.querySelector('#earlier-cards').hidden`), true);
  await trustedClick(reader, '#later-cards [data-index="1"]', page, offset);
  await trustedClick(reader, '#later-cards [data-index="2"]', page, offset);
  assert.equal(await evaluate(reader, `document.querySelector('#heading').textContent`), deck.cards[2].heading);
  assert.deepEqual(await evaluate(reader, `Array.from(document.querySelectorAll('.neighbor button'),b=>[Number(b.dataset.index),Boolean(b.querySelector('svg'))])`),
    [[1, true], [3, true]]);
  assert.equal(await evaluate(reader, `document.querySelector('#replay-slow').hidden &&
    !document.querySelector('#replay-timing-note').hidden`), true);
  await trustedClick(reader, '#replay-card', page, offset);
  await until(() => evaluate(reader, `document.querySelector('#replay-heading').textContent.length>0 &&
    document.querySelector('#replay-heading').textContent.length<document.querySelector('#heading').textContent.length`), 'batched card falls back to readable playback');
  await trustedClick(reader, '#replay-card', page, offset);
  await cdp('Emulation.setDeviceMetricsOverride', { width: 330, height: 470, deviceScaleFactor: 1, mobile: false }, page);
  await until(() => evaluate(reader, `innerWidth < 330 && (() => {
    const r=document.querySelector('#card-neighbors').getBoundingClientRect();
    return r.left>=0 && r.right<=innerWidth && [['#prev','#earlier-cards'],['#next','#later-cards']].every(([control,slot])=>{
      const a=document.querySelector(control).getBoundingClientRect(), b=document.querySelector(slot+' button').getBoundingClientRect();
      return b.left===a.left && b.width===a.width && b.width>=28 && b.top>a.bottom;
    });
  })()`), 'one thumbnail directly below each matching control fits the compact viewport');
  await evaluate(reader, `document.querySelector('#flip-card').click()`);
  await flipIdle(reader);
  assert.equal(await evaluate(reader, `document.querySelector('#card-raw').scrollWidth === document.querySelector('#card-raw').clientWidth`), true);
  await cdp('Emulation.clearDeviceMetricsOverride', {}, page);
  await until(async () => (await overlayBox(page)).top === 22, 'desktop gutters restored after compact preview');
  await assertDocked(page, 22);
  const resized = await cardLayout(reader);
  assert.equal(await evaluate(reader, `document.querySelector('#card-json').offsetHeight===document.querySelector('#card-front').offsetHeight`), true);
  await evaluate(reader, `document.querySelector('#flip-back').click()`);
  await flipIdle(reader);
  assert.deepEqual(await cardLayout(reader), resized);
  await evaluate(reader, `document.querySelector('#flip-card').click();document.querySelector('#flip-back').click();
    document.querySelector('#flip-card').click();document.querySelector('#next').click()`);
  assert.equal(await evaluate(reader, `document.querySelector('#card-json').inert && document.querySelector('#card-raw').textContent==='' &&
    document.querySelector('#card-turn').getAnimations().every(a=>a.id!=='card-flip')`), true);
  await evaluate(reader, `document.querySelector('#prev').click()`);
  await trustedClick(reader, '#flip-card', page, offset);
  await flipIdle(reader);
  await trustedClick(reader, '#replay-json', page, offset);
  await trustedClick(reader, '#later-cards [data-index="3"]', page, offset);
  assert.equal(await evaluate(reader, `document.querySelector('#card-json').inert && document.querySelector('#card-raw').textContent===''`), true);
  await trustedClick(reader, '#later-cards [data-index="4"]', page, offset);
  assert.equal(await evaluate(reader, `document.querySelector('#replay-heading').hidden && document.querySelector('#next').disabled`), true);
  assert.deepEqual(await neighbors(reader), [3]);
  assert.equal(await evaluate(reader, `document.querySelector('#later-cards').hidden`), true);
  await evaluate(reader, `document.querySelector('#progress').firstElementChild.click()`);
  await evaluate(worker, 'endAnswer()');
  await until(() => evaluate(reader, `document.querySelector('#deck-title').textContent === ${JSON.stringify(deck.title)}`), 'live cards from mocked Gemini');
  const calls = await evaluate(worker, 'mockCalls');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.6-flash:streamGenerateContent?alt=sse');
  assert(calls[0].fakeHeader && !calls[0].body.includes('NEVER_SEND') && !calls[0].body.includes('article.example.test') && !calls[0].body.includes(dummy));
  assert.equal(calls[0].source.outputLanguage, 'ar-EG');
  assert.equal(calls[0].source.text, extracted.slice('Local decision\n\n'.length));
  assert.match(await evaluate(reader, `document.querySelector('#copy').innerHTML`), /&lt;img/);
  assert.deepEqual(await evaluate(reader, `['#deck-title','#heading','#copy','#caption bdi','#cue bdi'].map(s=>{const n=document.querySelector(s);return [n.lang,getComputedStyle(n).direction]})`), Array.from({ length: 5 }, () => ['ar-EG', 'rtl']));
  assert.equal(await evaluate(reader, `document.documentElement.lang + ':' + getComputedStyle(document.querySelector('.pager')).direction`), 'en:ltr');
  assert.equal(await evaluate(reader, `document.documentElement.outerHTML.includes(${JSON.stringify(dummy)})`), false);
  assert.equal(await evaluate(reader, `document.querySelector('#progress').children.length`), 5);
  await debugAction(reader, page, offset);
  assert.equal(await evaluate(reader, `document.querySelector('.debug-answer').textContent`), formatJsonSource(firstAnswer));
  await trustedClick(reader, '#debug-attempts details:has(.debug-answer) > summary', page, offset);
  assert.equal(await evaluate(reader, `document.querySelector('.debug-answer').scrollWidth === document.querySelector('.debug-answer').clientWidth`), true);
  await trustedClick(reader, '.debug-answer-mode', page, offset);
  assert.equal(await evaluate(reader, `document.querySelector('.debug-answer').textContent`), firstAnswer);
  assert.equal(await evaluate(reader, `document.querySelector('.debug-answer-mode').getAttribute('aria-pressed')`), 'true');
  assert.equal(await evaluate(reader, `document.querySelector('.debug-answer').children.length`), 0);
  assert.equal(await evaluate(page, `Array.from({length:window.frames.length},(_,i)=>{
    try { return Boolean(window.frames[i].document.querySelector('.debug-answer')); }
    catch(error) { if(error.name==='SecurityError') return false; throw error; }
  }).includes(true)`), false);
  assert.equal(await evaluate(page, `document.documentElement.textContent.includes(${JSON.stringify(deck.cards[0].heading)})`), false);
  assert.match(await evaluate(reader, `document.querySelector('#debug-total').textContent`), /Combined estimate: \$0\.000(?:174|348)/);
  assert.match(await evaluate(reader, `document.querySelector('.debug-tokens').textContent`), /Cached input: 20.*Thinking: 10/);
  assert.equal(await evaluate(reader, `Array.from(document.querySelectorAll('.debug-badge')).every(node=>node.dataset.status==='pass' && node.textContent==='✓Pass')`), true);
  await debugAction(reader, page, offset);
  assert.equal(await verifyReadingControls('#edition'), true);
  assert.equal(await noDemo(reader), true);
  await evaluate(reader, `document.querySelector('#review').open=true`);
  assert.deepEqual(await disclosureState(), [true, true]);
  assert.equal(await evaluate(reader, `document.querySelector('#article-preview').getClientRects().length > 0`), true);
  assert.deepEqual(await overlayBox(page), initial);
  await evaluate(reader, `((select)=>{select.value='comic';select.dispatchEvent(new Event('change'))})(document.querySelector('#style'))`);
  assert.equal(await evaluate(reader, `document.querySelector('#app').dataset.style`), 'comic');
  assert.equal(await evaluate(worker, 'mockCalls.length'), 1);
  await trustedClick(reader, '#gear', page, offset);
  await until(() => settings(reader, `doc?.querySelector('#model')?.value === 'gemini-3.6-flash'`), 'settings available from an active deck');
  assert.equal(await settings(reader, `doc.querySelector('#key').value === ''`), true);
  await settings(reader, `doc.querySelector('#model').value=''`);
  await submitSettings(reader, '[type=submit]');
  assert.equal(await settings(reader, `doc.activeElement.id==='model' && /Choose a Gemini model/.test(doc.querySelector('#settings-status').textContent)`), true);
  await settings(reader, `(() => { const m=doc.querySelector('#model');m.value='gemini-3.6-flash';m.dispatchEvent(new Event('input')); })()`);
  for (const [value, message] of [['fixture split', /without spaces/], ['fixture\u200bhidden', /hidden characters/],
    ['https://example.test/not-a-key', /not a URL/], ['GEMINI_API_KEY=fixture', /variable assignment/],
    ['x'.repeat(2049), /too long/]]) {
    await settings(reader, `(() => {
      const k=doc.querySelector('#key'); k.value=${JSON.stringify(value)};k.dispatchEvent(new Event('input'));
    })()`);
    await submitSettings(reader, '[type=submit]');
    assert.match(await settings(reader, `doc.querySelector('#settings-status').textContent`), message);
    assert.equal(await settings(reader, `doc.activeElement.id==='key' && doc.activeElement.getAttribute('aria-invalid')==='true'`), true);
  }
  assert.equal(await evaluate(worker, `chrome.storage.session.get('geminiKey').then(v=>v.geminiKey===${JSON.stringify(dummy)})`), true);
  await settings(reader, `(() => { const k=doc.querySelector('#key');k.value='';k.focus(); })()`);
  await cdp('Input.insertText', { text: `  ${replacementKey}  ` }, reader);
  assert.equal(await settings(reader, `doc.querySelector('#key').value.trim()===${JSON.stringify(replacementKey)}`), true);
  assert.equal(await evaluate(page, `document.documentElement.outerHTML.includes(${JSON.stringify(replacementKey)})`), false);
  await submitSettings(reader, '[type=submit]');
  await until(() => evaluate(worker, `chrome.storage.session.get('geminiKey').then(v=>v.geminiKey===${JSON.stringify(replacementKey)})`), 'existing session key replaced');
  await until(() => evaluate(reader, `document.querySelector('#inline-settings').hidden &&
    /saved for the next summary.*not checked/i.test(document.querySelector('#inline-settings-status').textContent) &&
    document.activeElement.id==='gear'`), 'settings confirms replacement and returns focus without contacting Gemini');
  assert.equal(await evaluate(worker, `chrome.storage.local.get(['model','geminiKey']).then(v=>v.model==='gemini-3.6-flash' && !Object.hasOwn(v,'geminiKey'))`), true);
  await trustedClick(reader, '#gear', page, offset);
  await until(() => settings(reader, `doc?.querySelector('#model')?.value==='gemini-3.6-flash' && doc.querySelector('#key').value===''`), 'replacement is never prefilled');
  await settings(reader, `doc.querySelector('#model').value='gemini-3.8-flash'`);
  await submitSettings(reader, '[type=submit]');
  await until(() => evaluate(reader, `document.querySelector('#inline-settings').hidden`), 'model-only save closes settings');
  assert.equal(await evaluate(worker, `chrome.storage.session.get('geminiKey').then(v=>v.geminiKey===${JSON.stringify(replacementKey)})`), true);
  assert.equal(await evaluate(worker, 'mockCalls.length'), 1);
  assert((await evaluate(reader, 'settingSignals')).every((signal) => signal.join() === 'type'));
  assert.deepEqual(await topPages(), originalTabs);
  await trustedClick(reader, '#close', page, offset);
  await until(async () => !(await targets()).some((entry) => entry.targetId === frame.targetId), 'close via overlay control');

  const observatory = await openTab(`${base}/observatory?search=ANOTHER_PRIVATE_VALUE`);
  await until(() => evaluate(observatory.page, `document.querySelector('h1')?.textContent === 'Desert observatory'`), 'second fixture article committed');
  await cdp('Target.activateTarget', { targetId: observatory.targetId });
  await cdp('Extensions.triggerAction', { id, targetId: observatory.targetId });
  const secondFrame = await until(async () => (await targets()).find((entry) => entry.type === 'iframe' && entry.url.startsWith(`${origin}/reader.html`)), 'second live article overlay');
  const second = await attach(secondFrame.targetId);
  await until(() => evaluate(second, `document.querySelector('#article-title').textContent === 'Desert observatory' && document.querySelector('#key-alert').hidden`), 'different article title and ready key');
  const secondOffset = await overlayOffset(observatory.page);
  assert.deepEqual(await disclosureState(second), [false, false]);
  await setLanguage(second, '日本語');
  await evaluate(worker, 'mockStatus=401');
  await trustedClick(second, '#summarize', observatory.page, secondOffset);
  await until(() => evaluate(second, `/did not accept the API key.*HTTP 401/.test(document.querySelector('#request-status').textContent)`), 'provider authentication failure is distinct from successful local save');
  await evaluate(worker, 'mockStatus=429');
  await trustedClick(second, '#summarize', observatory.page, secondOffset);
  await until(() => evaluate(second, `/quota limit reached/.test(document.querySelector('#request-status').textContent)`), 'clear API failure').catch(async (error) => {
    const state = await evaluate(second, `({status:document.querySelector('#request-status').textContent,disabled:document.querySelector('#summarize').disabled,focused:document.hasFocus(),active:document.activeElement?.id})`);
    throw new Error(`${error.message}: ${JSON.stringify(state)}`);
  });
  assert.equal(await evaluate(second, `document.querySelector('#edition').hidden && document.querySelector('#sample-empty').hidden && !document.querySelector('#setup').hidden`), true);
  await evaluate(worker, `mockStatus=0;mockMode='bad-once'`);
  await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }, second);
  await until(() => evaluate(second, `document.querySelector('#app').dataset.motion === 'off'`), 'reader respects system reduced motion');
  await trustedClick(second, '#summarize', observatory.page, secondOffset);
  await until(() => evaluate(second, `document.querySelector('#counter').textContent === '1 card ready' &&
    document.querySelector('#heading').textContent === 'DISCARDED_DRAFT'`), 'first attempt produces a formed preview');
  await trustedClick(second, '#flip-card', observatory.page, secondOffset);
  assert.deepEqual(await neighbors(second), []);
  await trustedClick(second, '#card-json-mode', observatory.page, secondOffset);
  assert.equal(await evaluate(second, `document.querySelector('#card-raw').textContent`), invalidFirst);
  await trustedClick(second, '#replay-json', observatory.page, secondOffset);
  await evaluate(worker, 'rejectAnswer()');
  await until(() => evaluate(second, `document.querySelector('#heading').textContent === ${JSON.stringify(secondDeck.cards[0].heading.slice(0, 4))} &&
    document.querySelector('#counter').textContent === '0 cards ready' && document.querySelector('#card-json').inert &&
    document.querySelector('#card-raw').textContent === '' && !document.body.innerText.includes('DISCARDED_DRAFT')`), 'retry purges discarded card replay without touching diagnostic history');
  await evaluate(worker, 'writeCopy();formFirst();writeRest()');
  await until(() => evaluate(second, `document.querySelector('#counter').textContent === '1 card ready'`), 'retried card validates');
  assert.equal(await evaluate(second, `document.querySelector('#card').getAnimations({subtree:true}).length`), 0);
  await trustedClick(second, '#replay-card', observatory.page, secondOffset);
  await until(() => evaluate(second, `!document.querySelector('#replay-heading').hidden`), 'reduced-motion still permits explicitly requested text playback');
  await until(() => evaluate(second, `document.querySelector('#replay-heading').hidden &&
    document.querySelector('#card').getAnimations({subtree:true}).length === 0`), 'reduced-motion playback completes without formation animation');
  await evaluate(worker, 'endAnswer()');
  await until(() => evaluate(second, `document.querySelector('#deck-title').textContent === ${JSON.stringify(secondDeck.title)}`), 'different live Japanese deck');
  await trustedClick(second, '#flip-card', observatory.page, secondOffset);
  await trustedClick(second, '#replay-json', observatory.page, secondOffset);
  await until(() => evaluate(second, `document.querySelector('#replay-json').textContent==='Replay JSON' &&
    !document.querySelector('#card-json').inert && document.querySelector('#card-front').inert &&
    document.querySelector('#card-raw').textContent===${JSON.stringify(JSON.stringify(secondDeck.cards[0], null, 2))} &&
    document.querySelector('#card').getAnimations({subtree:true}).length===0`), 'reduced-motion JSON replay completes on the same face without animation');
  await trustedClick(second, '#flip-back', observatory.page, secondOffset);
  const secondCalls = await evaluate(worker, 'mockCalls.slice(1)');
  assert.equal(secondCalls.length, 4);
  assert.match(JSON.parse(secondCalls[3].body).systemInstruction.parts[0].text, /cards\[1\]\.scene/);
  assert(!secondCalls[3].body.includes('DISCARDED_DRAFT'));
  assert.equal(await evaluate(second, `document.querySelectorAll('.debug-attempt .debug-prompt:not([open])').length`), 2);
  await evaluate(second, `document.querySelector('.debug-attempt[data-attempt="2"] .debug-prompt').open=true`);
  await until(() => evaluate(second, `/previous draft did not validate.*cards\\[1\\]\\.scene/i.test(
    document.querySelector('.debug-attempt[data-attempt="2"] .debug-prompt-system').textContent)`), 'readable attempt two includes repair suffix');
  await evaluate(second, `document.querySelector('.debug-attempt[data-attempt="2"] .debug-prompt .json-mode').click()`);
  const formattedRetry = await evaluate(second, `document.querySelector('.debug-attempt[data-attempt="2"] .debug-request-json').textContent`);
  assert.equal(formattedRetry, JSON.stringify(JSON.parse(secondCalls[3].body), null, 2));
  assert.equal(JSON.stringify(JSON.parse(formattedRetry)), secondCalls[3].body);
  for (const { url, source, body, fakeHeader } of secondCalls) {
    assert.equal(url, 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:streamGenerateContent?alt=sse');
    assert.deepEqual(source, { outputLanguage: '日本語', title: 'Desert observatory', text: secondProse.join('\n\n') });
    assert(fakeHeader && !body.includes('ANOTHER_PRIVATE_VALUE') && !body.includes(dummy) && !body.includes(replacementKey));
  }
  assert.equal(await noDemo(second), true);
  assert.equal(await evaluate(second, `document.querySelector('#reasoning').hidden && !document.body.innerText.includes('DISCARDED_DRAFT')`), true);
  assert.deepEqual(await evaluate(second, `Array.from(document.querySelectorAll('.debug-answer'), el=>el.textContent)`),
    [formatJsonSource(invalidRaw), JSON.stringify(secondDeck, null, 2)]);
  await evaluate(second, `document.querySelector('.debug-answer-mode').click()`);
  assert.equal(await evaluate(second, `document.querySelector('.debug-answer').textContent`), invalidRaw);
  assert.match(await evaluate(second, `document.querySelector('.debug-retry:not([hidden])').textContent`), /cards\[1\]\.scene: value not allowed/);
  assert.match(await evaluate(second, `document.querySelector('#debug-total').textContent`), /Combined estimate: \$0\.000(?:348|696)/);
  const beforeSimulation = await evaluate(worker, 'mockCalls.length');
  await debugAction(second, observatory.page, secondOffset, '#debug-simulate');
  await until(() => evaluate(second, `/Simulated failure.*invalid summary after retrying/.test(document.querySelector('#request-status').textContent)`), 'reader simulation shows actionable error near reader');
  assert.equal(await evaluate(worker, 'mockCalls.length'), beforeSimulation);
  assert.equal(await evaluate(second, `document.querySelector('#deck-title').textContent`), secondDeck.title);
  assert.equal(await evaluate(second, `document.querySelectorAll('.debug-attempt').length === 2 &&
    !document.querySelector('#debug-attempts').textContent.includes('DISCARDED_DRAFT')`), true);
  await evaluate(second, `document.querySelector('#options').open=true;document.querySelector('#review-live').click()`);
  await evaluate(worker, `mockMode='gate';globalThis.beforeCancel=aborted`);
  await trustedClick(second, '#summarize', observatory.page, secondOffset);
  await until(() => evaluate(second, `document.querySelector('#heading').textContent.length > 0 && !document.querySelector('#stream-tools').hidden`), 'cancellable streamed draft');
  await trustedClick(second, '#cancel-summary', observatory.page, secondOffset);
  await until(() => evaluate(worker, 'aborted > beforeCancel'), 'Cancel aborts worker fetch');
  assert.equal(await evaluate(second, `document.querySelector('#edition').hidden && /canceled/i.test(document.querySelector('#request-status').textContent) && !document.querySelector('#back').hidden`), true);
  assert.equal(await evaluate(second, `/canceled/i.test(document.querySelector('#debug-status').textContent) &&
    /Incomplete capture/.test(document.querySelector('.debug-capture').textContent) &&
    /Formatting unavailable/.test(document.querySelector('.debug-answer-note').textContent) &&
    document.querySelector('.debug-answer-mode').hidden`), true);
  await trustedClick(second, '#back', observatory.page, secondOffset);
  await until(() => evaluate(second, `!document.querySelector('#edition').hidden && document.querySelector('#deck-title').textContent === ${JSON.stringify(secondDeck.title)}`), 'previous verified edition survives cancel');
  await evaluate(second, `document.querySelector('#options').open=true;document.querySelector('#review-live').click()`);
  await evaluate(worker, `mockMode='bad-once';globalThis.beforeRepair=mockCalls.length`);
  await trustedClick(second, '#summarize', observatory.page, secondOffset);
  await until(() => evaluate(second, `document.querySelector('#counter').textContent==='1 card ready' &&
    document.querySelector('#heading').textContent==='DISCARDED_DRAFT'`), 'first attempt streams a valid card before a later invalid card');
  await evaluate(worker, `mockStatus=503;rejectAnswer()`);
  await until(() => evaluate(second, `document.querySelector('#edition-type').textContent.includes('INCOMPLETE PREVIEW') &&
    document.querySelector('#heading').textContent==='DISCARDED_DRAFT' &&
    /second attempt.*Showing 1 card from attempt 1/.test(document.querySelector('#request-status').textContent)`), 'failed repair retains and labels cards from attempt 1');
  assert.equal(await evaluate(worker, 'mockCalls.length - beforeRepair'), 2);
  assert.equal(await evaluate(second, `document.querySelector('#stream-tools').hidden && document.querySelector('#source').hidden &&
    document.querySelector('#summarize').textContent==='Retry summary with Gemini' &&
    /from attempt 1/.test(document.querySelector('#debug-status').textContent)`), true);
  await evaluate(worker, `mockStatus=0;mockMode='503-once';globalThis.before503=mockCalls.length`);
  await trustedClick(second, '#summarize', observatory.page, secondOffset);
  await until(() => evaluate(second, `/Waiting briefly before one retry/.test(document.querySelector('#stream-status').textContent) &&
    /HTTP 503.*Waiting briefly/.test(document.querySelector('#debug-status').textContent)`), 'pre-stream 503 reports cancelable wait in both views');
  assert.equal(await evaluate(second, `!document.body.innerText.includes('DISCARDED_DRAFT')`), true);
  await until(() => evaluate(second, `document.querySelector('#heading').textContent === ${JSON.stringify(secondDeck.cards[0].heading.slice(0, 4))}`), 'same request streams on second attempt');
  await evaluate(worker, 'writeCopy();formFirst();writeRest();endAnswer()');
  await until(() => evaluate(second, `document.querySelector('#edition-type').textContent==='LIVE / GEMINI SUMMARY' &&
    document.querySelector('#deck-title').textContent === ${JSON.stringify(secondDeck.title)}`), 'fresh successful run replaces the incomplete preview');
  const retryCalls = await evaluate(worker, `mockCalls.slice(before503)`);
  assert.equal(retryCalls.length, 2);
  assert.deepEqual(retryCalls[0], retryCalls[1]);
  assert.match(await evaluate(second, `document.querySelector('.debug-retry:not([hidden])').textContent`), /same request.*HTTP 503.*Retry-After/);
  assert.equal(await evaluate(second, `document.querySelector('#debug-attempts').textContent.includes('provider diagnostic should not surface')`), false);
  await evaluate(second, `document.querySelector('#options').open=true;document.querySelector('#review-live').click()`);
  await evaluate(worker, `globalThis.beforeFailure=mockCalls.length`);
  await trustedClick(second, '#summarize', observatory.page, secondOffset);
  await until(() => evaluate(second, `document.querySelector('#heading').textContent.length>0 && !document.querySelector('#stream-tools').hidden`), 'second editable run starts streaming');
  await evaluate(worker, 'writeCopy();formFirst()');
  await until(() => evaluate(second, `document.querySelector('#counter').textContent==='1 card ready'`), 'stream forms a card before provider error');
  await evaluate(worker, 'failStream()');
  await until(() => evaluate(second, `document.querySelector('#edition-type').textContent.includes('INCOMPLETE PREVIEW') &&
    document.querySelector('#heading').textContent===${JSON.stringify(secondDeck.cards[0].heading)} &&
    /stream stopped during attempt 1.*Showing 1 card from attempt 1/.test(document.querySelector('#request-status').textContent)`), 'SSE UNAVAILABLE keeps formed cards without retrying');
  assert.equal(await evaluate(worker, 'mockCalls.length - beforeFailure'), 1);
  for (const [mode, original, captureStatus] of [
    ['malformed-json', ' {"broken": } ', 'Complete capture'],
    ['capped-json', (' {}' + ' '.repeat(25000)).slice(0, 24000), 'Capture truncated']
  ]) {
    await evaluate(second, `if (!document.querySelector('#review-live').hidden) document.querySelector('#review-live').click()`);
    await evaluate(worker, `mockMode=${JSON.stringify(mode)}`);
    await trustedClick(second, '#summarize', observatory.page, secondOffset);
    await until(() => evaluate(second, `document.querySelectorAll('.debug-attempt').length===2 &&
      document.querySelector('#cancel-debug').hidden && !document.querySelector('#request-status').hidden`), 'bad fixture completes both attempts');
    const reports = await evaluate(second, `[...document.querySelectorAll('.debug-attempt')].map(attempt=>[
      attempt.querySelector('.debug-answer').textContent, attempt.querySelector('.debug-capture').textContent,
      attempt.querySelector('.debug-answer-note').textContent, attempt.querySelector('.debug-answer-mode').hidden])`);
    for (const [text, status, note, hidden] of reports) {
      assert.equal(text, original);
      assert(status.startsWith(captureStatus));
      assert(note.startsWith('Formatting unavailable'));
      assert.equal(hidden, true);
    }
  }
  const secondTabs = await topPages();
  await trustedClick(second, '#gear', observatory.page, secondOffset);
  await until(() => settings(second, `doc?.querySelector('#model')?.value === 'gemini-3.8-flash'`), 'current model retained across article tabs');
  await submitSettings(second, '#clear-key');
  await until(() => settings(second, `/Session key cleared/.test(doc.querySelector('#settings-status').textContent)`), 'session key cleared inline');
  await until(() => evaluate(second, `!document.querySelector('#key-alert').hidden && /No Gemini key configured/.test(document.querySelector('#key-message').textContent)`), 'alert returns after clearing the key');
  assert.deepEqual(await topPages(), secondTabs);
  assert.equal(await evaluate(worker, `chrome.storage.session.get('geminiKey').then(v=>Object.hasOwn(v,'geminiKey'))`), false);
  await cdp('Page.navigate', { url: `${base}/empty` }, observatory.page);
  await until(async () => !(await targets()).some((entry) => entry.targetId === secondFrame.targetId), 'source navigation discards the retained incomplete reader');
  const emptyPage = await openTab(`${base}/empty`);
  const empty = emptyPage.page;
  await until(() => evaluate(empty, `document.body?.textContent.includes('Not enough')`), 'empty page');
  await cdp('Target.activateTarget', { targetId: emptyPage.targetId });
  await cdp('Extensions.triggerAction', { id, targetId: emptyPage.targetId });
  const emptyFrame = await until(async () => (await targets()).find((entry) => entry.type === 'iframe' && entry.url.startsWith(`${origin}/reader.html`)), 'empty-page overlay');
  const emptyReader = await attach(emptyFrame.targetId);
  await until(() => evaluate(emptyReader, `/No readable article/.test(document.querySelector('#article-message')?.textContent)`), 'extraction failure');
  assert.equal(await evaluate(emptyReader, `document.querySelector('#summarize').disabled`), true);
  assert.equal(await noDemo(emptyReader), true);
  assert.equal(await evaluate(emptyReader, `document.querySelector('#review').hidden &&
    document.querySelector('#edition').hidden && !/demo|sample/i.test(document.body.innerText)`), true);
  const emptyBox = await assertDocked(empty, 22);
  assert.deepEqual(emptyBox, initial);
  const [outside, inside] = [Math.round(emptyBox.left - 10), Math.round(emptyBox.left + 8)];
  const y = Math.round(emptyBox.top + 95);
  for (const mode of ['light', 'dark']) {
    await scheme(empty, mode);
    await scheme(emptyReader, mode);
    await until(() => evaluate(emptyReader, `document.documentElement.dataset.theme === '${mode}'`), `${mode} backdrop check`);
    await evaluate(empty, `document.documentElement.style.background='black'`);
    await frameTick(empty);
    const black = await pixel(empty, inside, y);
    await evaluate(empty, `document.documentElement.style.background='white'`);
    await frameTick(empty);
    const white = await pixel(empty, inside, y);
    const outsideWhite = await pixel(empty, outside, y);
    assert(compareColor(black, white), `webpage still visible in ${mode}: ${JSON.stringify({black, white, outsideWhite})}`);
    assert(black.every((channel, i) => Math.abs(channel - white[i]) <= 25), 'the page is only lightly visible');
    assert(outsideWhite.every((channel) => channel > 207));
  }
  await cdp('Extensions.triggerAction', { id, targetId: emptyPage.targetId });
  await until(async () => !(await targets()).some((entry) => entry.targetId === emptyFrame.targetId), 'toolbar toggles overlay');
  await evaluate(worker, `chrome.storage.session.set({geminiKey:${JSON.stringify(replacementKey)}})`);
  async function openLanguagePage(name) {
    const tab = await openTab(`${base}/language-${name}`);
    await until(() => evaluate(tab.page, `Boolean(document.querySelector('article h1'))`), 'language fixture loaded');
    await cdp('Target.activateTarget', { targetId: tab.targetId });
    await cdp('Extensions.triggerAction', { id, targetId: tab.targetId });
    const target = await until(async () => (await targets()).find((entry) => entry.type === 'iframe' && entry.url.startsWith(`${origin}/reader.html`)), 'language fixture reader');
    return { ...tab, target, reader: await attach(target.targetId) };
  }
  async function closeLanguagePage(tab) {
    await cdp('Target.closeTarget', { targetId: tab.targetId });
    await until(async () => !(await targets()).some((entry) => entry.targetId === tab.target.targetId), 'language fixture closed');
  }
  const beforeLanguage = await evaluate(worker, 'mockCalls.length');
  const french = await openLanguagePage('french');
  await until(() => evaluate(french.reader, `!document.querySelector('#summarize').disabled`), 'French detection completes');
  assert.deepEqual(await evaluate(french.reader, `(() => { const select=document.querySelector('#language-preset');return [select.value, select.selectedOptions[0].label, select.options.length]; })()`),
    ['fr', 'French (default as detected)', presets.length]);
  assert.equal(await evaluate(worker, 'mockCalls.length'), beforeLanguage);
  await trustedClick(french.reader, '#summarize', french.page, await overlayOffset(french.page));
  await until(() => evaluate(french.reader, `document.querySelector('#edition-type').textContent==='LIVE / GEMINI SUMMARY'`), 'French default generates only on explicit request');
  assert.equal(await evaluate(worker, 'mockCalls.at(-1).source.outputLanguage'), 'fr');
  await closeLanguagePage(french);
  await evaluate(worker, `globalThis.localLanguageDetector=chrome.i18n.detectLanguage;
    chrome.i18n.detectLanguage=async ()=>({isReliable:false,languages:[{language:'en',percentage:60}]})`);
  const outsidePreset = await openLanguagePage('outside');
  await until(() => evaluate(outsidePreset.reader, `!document.querySelector('#summarize').disabled`), 'declared fallback completes');
  assert.deepEqual(await evaluate(outsidePreset.reader, `(() => { const select=document.querySelector('#language-preset');return [select.value, select.selectedOptions[0].label, select.options.length]; })()`),
    ['la', 'Latin (default as detected)', presets.length + 1]);
  await closeLanguagePage(outsidePreset);
  const unknown = await openLanguagePage('unknown');
  await until(() => evaluate(unknown.reader, `!document.querySelector('#summarize').disabled`), 'unknown fallback completes');
  assert.equal(await evaluate(unknown.reader, `document.querySelector('#language-preset').selectedOptions[0].label==='English' &&
    document.querySelector('#language-help').textContent.includes('English is the fallback')`), true);
  await closeLanguagePage(unknown);
  await evaluate(worker, `chrome.i18n.detectLanguage=()=>new Promise(resolve=>{globalThis.finishDetection=()=>resolve({isReliable:true,languages:[{language:'fr',percentage:99}]})})`);
  const manual = await openLanguagePage('manual');
  await until(() => evaluate(worker, `typeof finishDetection==='function'`), 'delayed detection is waiting');
  await evaluate(manual.reader, `document.querySelector('#options').open=true;document.querySelector('#language-preset').focus()`);
  await press(manual.reader, 'End', 35);
  await press(manual.reader, 'Tab', 9);
  await cdp('Input.insertText', { text: 'ur-PK' }, manual.reader);
  await evaluate(worker, `finishDetection();chrome.i18n.detectLanguage=localLanguageDetector`);
  await until(() => evaluate(manual.reader, `!document.querySelector('#summarize').disabled`), 'detection responds after manual selection');
  assert.equal(await evaluate(manual.reader, `document.querySelector('#language-preset').value==='custom' &&
    document.querySelector('#language').value==='ur-PK' &&
    document.querySelector('#language-preset option[value=fr]').label==='French (default as detected)'`), true);
  assert.equal(await evaluate(worker, 'mockCalls.length'), beforeLanguage + 1);
  await closeLanguagePage(manual);
  const unsupported = await cdp('Target.createTarget', { url: 'about:blank', forTab: true });
  await cdp('Extensions.triggerAction', { id, targetId: unsupported.targetId });
  const restriction = await until(async () => (await targets()).find((entry) => entry.url === `${origin}/reader.html?notice=unsupported`), 'unsupported-page notice');
  const restrictionTab = await attach(restriction.targetId);
  await until(() => evaluate(restrictionTab, `/couldn’t open/.test(document.querySelector('#notice')?.textContent)`), 'unsupported notice visible');
  assert.equal(await noDemo(restrictionTab), true);
  assert.equal(await evaluate(restrictionTab, `document.querySelector('#edition').hidden && !/demo|sample/i.test(document.body.innerText)`), true);
  console.log(`PASS: ${version.product} unpacked extension: same-size animated flip, raw scroll and replay, exact per-attempt request, retry, RTL and private settings`);

} finally {
  await cdp('Browser.close').catch(() => chrome.kill());
  await ended;
  server.closeAllConnections();
  server.close();
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
}

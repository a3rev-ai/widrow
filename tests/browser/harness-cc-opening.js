/*
 * Customer Chat opening message - behavioural harness (v8.6.0), 6 checks;
 * and the panel's values read at open (v12.1.4), #7-13.
 *
 * Runs the SHIPPED renderOpeningMessage() block (extracted by marker from
 * assets/js/widrow-ai-customer-chat.js) inside jsdom over a fake of its closure.
 *
 * What it holds: a site's own opening message replaces the built-in greeting,
 * as text with its line breaks; markup in it stays literal; blank or missing
 * keeps the built-in greeting with the assistant's name and the visitor's.
 *
 * #7-13 run the SHIPPED loader and chat module, whole, on a page carrying OLD values
 * (as a cached page does): opened from the launcher, the panel shows what the site's
 * chat/config answers; a failed, unreadable or slow answer leaves the page's values.
 */
const { JSDOM } = require('jsdom');
const extract = require('./extract');

const OPENING = extract.chatOpening();

function render(config) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>');
  const document = dom.window.document;
  const el = (tag, cls) => { const n = document.createElement(tag); if (cls) n.className = cls; return n; };
  const target = el('div', 'def-cc-message-content');
  const factory = new dom.window.Function('config', 'el', 'document', OPENING + '\nreturn renderOpeningMessage;');
  factory(config, el, document)(target);
  return target;
}

// ── The panel's values, read when the chat opens (12.1.4) ──
const OLD = { assistantName: 'Old Name', displayName: 'Old Shop', openingMessage: 'Old hello', buttonLabel: 'Old label',
  credit: { text: 'Old credit', url: 'https://example.com/old' } };
const NEW = { assistantName: 'Joe', displayName: 'New Shop', openingMessage: 'New hello', credit: { text: 'New credit', url: 'https://example.com/new' } };
const SITE = 'https://shop.test/wp-json/a3-ai/v1/';
const answer = (status, body) => () => Promise.resolve({ ok: status < 300, status, json: () => Promise.resolve(body) });

async function open(config) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>',
    { url: 'https://shop.test/', runScripts: 'outside-only', pretendToBeVisual: true });
  const w = dom.window;
  extract.stubMatchMedia(w);
  if (w.document.readyState === 'loading') await new Promise(r => w.document.addEventListener('DOMContentLoaded', r));
  const h = { w, calls: [], waits: [] };
  const realTimeout = w.setTimeout.bind(w);
  w.setTimeout = (fn, ms) => { if (ms === 3000) { h.waits.push(fn); return 0; } return realTimeout(fn, ms); };
  w.fetch = (url, init) => { h.calls.push([String(url), init]); return url === SITE + 'chat/config' ? config() : new Promise(() => {}); };
  // The scripts the loader adds "load" at once; the chat module is the one that runs.
  const append = w.document.head.appendChild.bind(w.document.head);
  w.document.head.appendChild = n => {
    if (n.tagName !== 'SCRIPT') return append(n);
    if (n.src === 'https://shop.test/chat.js') w.eval(extract.customerChatSource());
    realTimeout(n.onload, 0);
    return n;
  };
  w.WidrowAI = Object.assign({ showFloatingButton: '1', chatDisplayMode: 'modal', chatModuleUrl: 'https://shop.test/chat.js',
    productCardsStyleUrl: 'x.css', productCardsScriptUrl: 'x.js', apiBaseUrl: 'https://api.example.test', wpRestUrl: SITE, nonce: 'stale' }, OLD);
  w.eval(extract.customerChatLoader());
  const root = w.document.getElementById('def-customer-chat-host').shadowRoot;
  h.text = sel => { const n = root.querySelector(sel); return n && n.textContent; };
  h.shown = () => [h.text('.def-cc-header-business'), h.text('.def-cc-messages .def-cc-message-content'), h.text('.def-cc-credit'), h.text('.def-cc-trigger-label')].join('|');
  h.askedBefore = h.calls.length;
  root.querySelector('.def-cc-trigger').click();
  await new Promise(r => setTimeout(r, 60));
  return h;
}
const AS_PAGE = 'Old Name|Old hello|Old credit|Old label';

let pass = 0, fail = 0;
const results = [];
function check(n, label, cond, detail) {
  if (cond) { pass++; results.push('  ok   ' + String(n).padStart(2) + '. ' + label); }
  else { fail++; results.push('  FAIL ' + String(n).padStart(2) + '. ' + label + (detail ? ' -- ' + detail : '')); }
}

(async function () {
  let t = render({ openingMessage: "Hi! I'm Joe.\nAsk me what Widrow would do for you.", assistantName: 'Joe' });
  check(1, "a site's message is the whole greeting, line breaks as <br>",
    t.textContent === "Hi! I'm Joe.Ask me what Widrow would do for you." && t.querySelectorAll('br').length === 1 && !t.querySelector('ul'),
    t.innerHTML);

  t = render({ openingMessage: '<b>bold</b> & <script>x()</script>', assistantName: 'Joe' });
  check(2, 'markup in the message stays literal text',
    !t.querySelector('b') && !t.querySelector('script') && t.textContent === '<b>bold</b> & <script>x()</script>', t.innerHTML);

  t = render({ openingMessage: '   ', assistantName: 'Joe', userFirstName: 'Sam' });
  check(3, 'blank keeps the built-in greeting, with the names and its three lines',
    t.textContent.indexOf("Hi Sam! I'm Joe, your AI Assistant.") === 0 && Array.from(t.querySelectorAll('li'), li => li.textContent).join('|') ===
      'Answer your questions about us|Help you find what you need on this website|Connect you with a human if you need extra help', t.textContent);

  t = render({ assistantName: 'Joe' });
  check(4, 'a missing setting (older PHP) keeps the built-in greeting',
    t.textContent.indexOf("Hi! I'm Joe, your AI Assistant.") === 0 && t.textContent.indexOf('What can I do for you today?') > 0, t.textContent.slice(0, 80));

  t = render({ openingMessage: 'One line only' });
  check(5, 'a one-line message has no <br>', t.querySelectorAll('br').length === 0 && t.textContent === 'One line only');

  t = render({ openingMessage: 'a\r\nb\r\nc' });
  check(6, 'Windows line endings count as line breaks', t.querySelectorAll('br').length === 2 && t.textContent === 'abc', t.innerHTML);

  let h = await open(answer(200, NEW));
  const asked = h.calls.filter(c => c[0] === SITE + 'chat/config');
  check(7, 'a page carrying old values opens showing the answer: name, greeting and credit; the launcher stays as drawn',
    h.shown() === 'Joe|New hello|New credit|Old label', h.shown());
  check(8, 'asked once, when the chat is opened and not before, with no nonce',
    h.askedBefore === 0 && asked.length === 1 && !JSON.stringify(asked[0][1] || {}).includes('stale'), JSON.stringify(h.calls));

  h = await open(answer(200, Object.assign({}, NEW, { credit: null })));
  check(9, 'an explicit null removes a credit the page carried', h.shown() === 'Joe|New hello||Old label', h.shown());

  const failed = [];
  for (const config of [() => Promise.reject(new TypeError('Failed to fetch')), answer(500, NEW), answer(204, NEW), answer(200, [NEW]), answer(200, 'text'),
    answer(200, null), () => Promise.resolve({ ok: true, status: 200, json: () => Promise.reject(new SyntaxError('not JSON')) })]) {
    h = await open(config);
    failed.push(h.shown());
  }
  check(10, "a failed request, anything but 200, or a body that is not a JSON object opens with the page's values",
    failed.every(s => s === AS_PAGE), failed.join(' / '));

  let late;
  h = await open(() => new Promise(r => { late = r; }));
  const waiting = h.text('.def-cc-header-business');
  h.waits.forEach(fn => fn());
  await new Promise(r => setTimeout(r, 20));
  check(11, "no answer: the chat waits 3 seconds, then opens with the page's values", waiting === null && h.waits.length === 1 && h.shown() === AS_PAGE, waiting + ' ' + h.waits.length + ' ' + h.shown());
  if (late) late({ ok: true, status: 200, json: () => Promise.resolve(NEW) });
  await new Promise(r => setTimeout(r, 20));
  check(12, 'an answer after that changes nothing', h.shown() === AS_PAGE && h.w.WidrowAI.assistantName === 'Old Name', h.shown());

  h = await open(answer(200, { displayName: 'New Shop', openingMessage: 'New hello' }));
  check(13, "an answer with no name and no credit in it (the service did not answer the site) keeps the page's",
    h.shown() === 'Old Name|New hello|Old credit|Old label', h.shown());

  console.log('Customer Chat opening message harness');
  console.log(results.join('\n'));
  console.log(pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();

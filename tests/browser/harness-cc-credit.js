/*
 * Customer Chat panel foot - behavioural harness (the credit line v12.1.0, the
 * always-on AI notice v12.1.1), 19 checks.
 *
 * Runs the SHIPPED panel foot (the AI notice and the credit line, sliced by
 * marker from assets/js/widrow-ai-customer-chat.js) inside jsdom over a fake of
 * its closure, and reads the line's rule from the shipped stylesheet.
 *
 * What it holds: the AI notice is drawn on every chat and opens with its fixed
 * sentence, whatever the old switch says and whether or not the site has notice
 * text; the sentence names the assistant as the chat's header does (the service's
 * name, else the site's branding name, else a no-name form) and draws it as text;
 * the site's text and link follow it; the sentence comes from its own fields, not
 * the site's filterable strings. The credit line is drawn with the
 * text and link the platform sent, as text, opening in a new tab, after the
 * notice and leaving it whole; nothing is drawn without a credit, or with one
 * whose link is not https://; its style is the notice's quiet text.
 */
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');
const extract = require('./extract');

const FOOT = extract.slice('chat panel foot',
  l => l.includes('// Compliance footer: the AI notice, drawn on every chat.'),
  l => l.includes('// ── Overlays (confirm, login, escalation)'),
  ['def-cc-compliance-footer', 'def-cc-credit'],
  'CHAT_FOOT', extract.CC_PATH);

function build(config) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>');
  const document = dom.window.document;
  const el = (tag, cls) => { const n = document.createElement(tag); if (cls) n.className = cls; return n; };
  const t = k => ({ privacyPolicy: 'Privacy Policy' })[k] || k;
  const safeLinkHref = u => (typeof u === 'string' && /^https?:\/\//i.test(u) ? u : '');
  const panel = el('div', 'def-cc-panel');
  panel.appendChild(el('div', 'def-cc-composer'));
  new dom.window.Function('config', 'panel', 'el', 't', 'safeLinkHref', 'document', FOOT)(
    config, panel, el, t, safeLinkHref, document);
  return panel;
}

let pass = 0, fail = 0;
const results = [];
function check(n, label, cond, detail) {
  if (cond) { pass++; results.push('  ok   ' + String(n).padStart(2) + '. ' + label); }
  else { fail++; results.push('  FAIL ' + String(n).padStart(2) + '. ' + label + (detail ? ' -- ' + detail : '')); }
}

const CREDIT = { text: 'A <b>credit</b>', url: 'https://example.com/?from=chat' };
const LINE = 'This assistant is AI and can make mistakes.';
const NOTICE = { complianceText: 'By using this assistant, you agree to our', privacyLinkLabel: 'Terms', privacyUrl: 'https://example.com/terms' };

(function () {
  let p = build({ credit: CREDIT });
  let line = p.querySelector('.def-cc-credit');
  let a = line && line.querySelector('a');
  check(1, 'the line is drawn with the sent text, as text, linking the sent url',
    !!a && a.textContent === 'A <b>credit</b>' && !a.querySelector('b') && a.getAttribute('href') === CREDIT.url,
    line && line.outerHTML);
  check(2, 'it opens in a new tab with rel="noopener"',
    !!a && a.target === '_blank' && a.rel.split(' ').indexOf('noopener') >= 0, a && a.outerHTML);
  check(3, 'it is the last thing in the panel, after the notice',
    p.lastElementChild === line && line.previousElementSibling === p.querySelector('.def-cc-compliance-footer'), p.innerHTML);

  p = build(Object.assign({ credit: CREDIT }, NOTICE));
  const footer = p.querySelector('.def-cc-compliance-footer');
  line = p.querySelector('.def-cc-credit');
  check(4, 'with the site\'s notice text, both are drawn: the notice whole, then the line',
    !!footer && !!line && footer.nextElementSibling === line && !footer.contains(line)
      && footer.textContent === LINE + ' By using this assistant, you agree to our Terms', p.innerHTML);

  p = build({});
  check(5, 'no credit: no line is drawn, the notice is', p.children.length === 2 && !p.querySelector('.def-cc-credit'), p.innerHTML);
  p = build(Object.assign({}, NOTICE));
  check(6, 'no credit with the site\'s notice text: the notice alone, as before',
    p.children.length === 2 && !!p.querySelector('.def-cc-compliance-footer') && !p.querySelector('.def-cc-credit'), p.innerHTML);

  p = build({ credit: { text: 'A credit', url: 'http://example.com/' } });
  const p2 = build({ credit: { text: 'A credit', url: 'javascript:alert(1)' } });
  check(7, 'a link that is not https:// draws nothing',
    !p.querySelector('.def-cc-credit') && !p2.querySelector('.def-cc-credit'), p.innerHTML + p2.innerHTML);

  const css = fs.readFileSync(path.join(extract.REPO, 'assets/css/widrow-ai-customer-chat.css'), 'utf8');
  const notice = extract.ruleBody(css, '.def-cc-compliance-footer');
  const credit = extract.ruleBody(css, '.def-cc-credit');
  const decl = (body, prop) => { const m = new RegExp('(^|[;\\s])' + prop + ':\\s*([^;]+);').exec(body || ''); return m && m[2].trim(); };
  check(8, "the line's size and colour are the notice's",
    !!credit && ['font-size', 'color', 'background'].every(k => decl(credit, k) === decl(notice, k)),
    credit);

  // ── The AI notice, always on ──
  const foot = c => build(c).querySelector('.def-cc-compliance-footer');
  let f = foot({});
  check(9, 'no name, no notice text, no link: the notice is drawn with the no-name sentence alone',
    !!f && f.textContent === LINE && !f.querySelector('a'), f && f.outerHTML);
  f = foot(Object.assign({ aiNoticeEnabled: false }, NOTICE));
  const f1 = foot(Object.assign({ aiNoticeEnabled: true }, NOTICE));
  check(10, 'the old switch at off or on: the same notice is drawn',
    !!f && !!f1 && f.outerHTML === f1.outerHTML && f.textContent.indexOf(LINE) === 0, (f && f.outerHTML) + (f1 && f1.outerHTML));
  f = foot(Object.assign({ aiNoticeEnabled: '0' }, NOTICE));
  const f2 = foot(Object.assign({ aiNoticeEnabled: '1' }, NOTICE));
  check(11, "the old option stored as '0' or '1': the same notice is drawn", !!f && !!f2 && f.outerHTML === f2.outerHTML && f.outerHTML === f1.outerHTML);
  const text = f.querySelector('.def-cc-compliance-text');
  const link = f.querySelector('a');
  check(12, "the sentence comes first, then the site's text, then its link, as text",
    !!text && f.firstChild === text && text.textContent === LINE + ' By using this assistant, you agree to our' &&
    !!link && text.nextSibling.nodeType === 3 && link.textContent === 'Terms' && link.getAttribute('href') === NOTICE.privacyUrl &&
    link.getAttribute('part') === 'compliance-link', f.outerHTML);
  f = foot({ complianceText: '', privacyLinkLabel: 'Terms', privacyUrl: 'https://example.com/terms' });
  check(13, "a link label with no notice text before it is not drawn",
    !!f && f.textContent === LINE && !f.querySelector('a') && !f.querySelector('.def-cc-compliance-link-label'), f && f.outerHTML);
  f = foot({ assistantName: 'Joe', aiNoticeLine: '%s est une IA et peut se tromper.', strings: { aiNoticeLine: 'Rewritten.' }, complianceText: '<b>x</b>' });
  check(14, "the sentence comes from its own translated field, not the site's strings; the site's text stays text",
    !!f && f.querySelector('.def-cc-compliance-text').textContent === 'Joe est une IA et peut se tromper. <b>x</b>' && !f.querySelector('b'), f && f.outerHTML);
  f = foot({ assistantName: 'Joe', displayName: 'Example Shop' });
  check(15, "the service's name for the assistant leads the sentence", !!f && f.textContent === 'Joe is AI and can make mistakes.', f && f.outerHTML);
  f = foot({ assistantName: '', displayName: 'Example Shop' });
  check(16, "no name from the service: the site's branding name", !!f && f.textContent === 'Example Shop is AI and can make mistakes.', f && f.outerHTML);
  f = foot({ assistantName: '<img src=x onerror=alert(1)> A&B $& Co' });
  check(17, 'a name with characters that matter in HTML (or in a replacement) is drawn as text, exactly',
    !!f && f.textContent === '<img src=x onerror=alert(1)> A&B $& Co is AI and can make mistakes.' && !f.querySelector('img'), f && f.outerHTML);
  f = foot({ aiNoticeLineNoName: 'Cet assistant est une IA.' });
  check(18, 'no name at all: the translated no-name sentence', !!f && f.textContent === 'Cet assistant est une IA.', f && f.outerHTML);
  f = foot({ assistantName: 'Joe $& Co', aiNoticeLine: '%1$s est une IA.' });
  check(19, 'a translation that numbers the placeholder (%1$s) takes the name too, literally', !!f && f.textContent === 'Joe $& Co est une IA.', f && f.outerHTML);

  console.log('Customer Chat panel foot harness (AI notice + credit line)');
  console.log(results.join('\n'));
  console.log(pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();

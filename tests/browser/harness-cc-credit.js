/*
 * Customer Chat credit line - behavioural harness (v12.1.0), 8 checks.
 *
 * Runs the SHIPPED panel foot (the AI notice and the credit line, sliced by
 * marker from assets/js/widrow-ai-customer-chat.js) inside jsdom over a fake of
 * its closure, and reads the line's rule from the shipped stylesheet.
 *
 * What it holds: the line is drawn with the text and link the platform sent, as
 * text, opening in a new tab; it is drawn with the AI notice on and off, after
 * the notice and leaving it whole; nothing at all is drawn without a credit, or
 * with one whose link is not https://; its style is the notice's quiet text.
 */
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');
const extract = require('./extract');

const FOOT = extract.slice('chat panel foot',
  l => l.includes('// Compliance footer. Two-part structure:'),
  l => l.includes('// ── Overlays (confirm, login, escalation)'),
  ['def-cc-compliance-footer', 'def-cc-credit'],
  'CHAT_FOOT', extract.CC_PATH);

function build(config) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>');
  const document = dom.window.document;
  const el = (tag, cls) => { const n = document.createElement(tag); if (cls) n.className = cls; return n; };
  const t = () => 'Privacy Policy';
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
const NOTICE = { aiNoticeEnabled: true, complianceText: 'AI responses may be inaccurate.', privacyLinkLabel: 'Terms', privacyUrl: 'https://example.com/terms' };

(function () {
  let p = build({ credit: CREDIT });
  let line = p.querySelector('.def-cc-credit');
  let a = line && line.querySelector('a');
  check(1, 'the line is drawn with the sent text, as text, linking the sent url',
    !!a && a.textContent === 'A <b>credit</b>' && !a.querySelector('b') && a.getAttribute('href') === CREDIT.url,
    line && line.outerHTML);
  check(2, 'it opens in a new tab with rel="noopener"',
    !!a && a.target === '_blank' && a.rel.split(' ').indexOf('noopener') >= 0, a && a.outerHTML);
  check(3, 'with the AI notice off it is the last thing in the panel and no notice is drawn',
    p.lastElementChild === line && !p.querySelector('.def-cc-compliance-footer'), p.innerHTML);

  p = build(Object.assign({ credit: CREDIT }, NOTICE));
  const footer = p.querySelector('.def-cc-compliance-footer');
  line = p.querySelector('.def-cc-credit');
  check(4, 'with the AI notice on, both are drawn: the notice whole, then the line',
    !!footer && !!line && footer.nextElementSibling === line && !footer.contains(line)
      && footer.textContent === 'AI responses may be inaccurate. Terms', p.innerHTML);

  p = build({});
  check(5, 'no credit: nothing is drawn', p.children.length === 1 && !p.querySelector('.def-cc-credit'), p.innerHTML);
  p = build(Object.assign({}, NOTICE));
  check(6, 'no credit with the notice on: the notice alone, as before',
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

  console.log('Customer Chat credit line harness');
  console.log(results.join('\n'));
  console.log(pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();

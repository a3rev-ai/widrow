/*
 * My documents at a glance — behavioural harness (v11.9.0).
 *
 * Runs the SHIPPED page shell and the SHIPPED initDocuments block (sliced by
 * marker, tests/browser/extract.js) inside jsdom, against the SHIPPED
 * #documentsPane markup out of templates/staff-ai-shell.php.
 *
 *  1. Every card carries one visual left of its title. A picture shows itself,
 *     from the address the card already downloads from, fetched the way a chat
 *     fetches a picture (hostImage when the console has a host); a picture that
 *     fails to load shows its file-type icon instead.
 *  2. Every other file shows a file-type icon drawn here: its label and its
 *     colour class follow the type, and it is hidden from a screen reader.
 *  3. The type filter: seven choices, each showing only its types, applied
 *     together with the search box and the project filter; nothing left shows
 *     the existing no-match wording.
 */
const { JSDOM } = require('jsdom');
const fs = require('fs');
const extract = require('./extract');
const SHELL = 'var talk = null;   // no conversation here\n' + extract.pageShell();
const DOCUMENTS = extract.documents();
const MENU = extract.consoleMenu();
const JS = fs.readFileSync(extract.JS_PATH, 'utf8');

let pass = 0, fail = 0;
const results = [];
function check(n, label, cond, detail) {
  if (cond) { pass++; results.push('  ok   ' + String(n).padStart(2) + '. ' + label); }
  else { fail++; results.push('  FAIL ' + String(n).padStart(2) + '. ' + label + (detail ? ' -- ' + detail : '')); }
}

const HTML = `<!doctype html><html><body>
${extract.templateNav()}
<div id="conversationList"></div>
<div class="messages-container" id="messagesContainer"><div id="messageList"></div></div>
<div id="composerContainer"><textarea id="composerInput"></textarea></div>
${extract.templatePage('documentsPane')}
</body></html>`;

const IMAGE_EXTENSIONS = new Function('return ' + /const IMAGE_EXTENSIONS = (\[[^\]]*\]);/.exec(JS)[1])();
const VIEWABLE_TYPES = new Function('IMAGE_EXTENSIONS', 'return ' + /const VIEWABLE_TYPES = (.+);\r?$/m.exec(JS)[1])(IMAGE_EXTENSIONS);

const PNG_URL = 'https://e.test/staff-ai-download/tenant-1/photo.png?staff_ai_save=1';
let seq = 0;
function doc(title, type, extra) {
  seq++;
  return Object.assign({ document_id: 'd' + seq, title: title, file_type: type, size_bytes: 2048,
    created_at: '2026-09-10T10:00:00Z', download_url: 'https://e.test/files/d' + seq }, extra || {});
}
const DOCS = [
  doc('Site photo', 'png', { download_url: PNG_URL }),
  doc('Proposal', 'docx', { project_id: 'p1', project_name: 'Launch' }),
  doc('Budget', 'xlsx', { project_id: 'p1', project_name: 'Launch' }),
  doc('Signed quote', 'pdf'),
  doc('Kickoff deck', 'pptx'),
  doc('Plan notes', 'md', { project_id: 'p1', project_name: 'Launch' }),
  doc('Plan page', 'html'),
  doc('Mystery', 'zzz'),
  doc('Plan contacts', 'csv'),
  doc('Plan draft', 'txt'),
  doc('Plan readme', 'markdown'),
  doc('Odd name', 'constructor')
];
const PROJECTS = [{ project_id: 'p1', name: 'Launch', status: 'active' }];

function boot(opts) {
  opts = opts || {};
  const dom = new JSDOM(HTML, { url: 'https://e.test/staff-ai/', pretendToBeVisual: true });
  const window = dom.window, document = window.document;
  if (opts.host) window.StaffAIConfig = { host: {} };
  // A stub IntersectionObserver: the harness says when a picture comes into view.
  const seen = { observed: [], fire: null, disconnects: 0 };
  if (opts.observer !== false) {
    window.IntersectionObserver = function (fn, init) {
      seen.margin = init && init.rootMargin;
      seen.fire = img => fn([{ target: img, isIntersecting: true }]);
      this.observe = img => seen.observed.push(img);
      this.unobserve = img => { seen.observed = seen.observed.filter(x => x !== img); };
      this.disconnect = () => { seen.disconnects++; seen.observed = []; };
    };
  }
  const messagesContainer = document.getElementById('messagesContainer');
  const composerContainer = document.getElementById('composerContainer');
  const api = new window.Function(
    'window', 'document', 'location', 'messagesContainer', 'composerContainer', 'conversationList',
    SHELL + '\nreturn { showPage: showPage, consolePages: consolePages };'
  )(window, document, window.location, messagesContainer, composerContainer,
    document.getElementById('conversationList'));

  const state = { requests: [], hostImages: [], seen: seen };
  async function apiRequest(url) {
    state.requests.push(url);
    if (/^\/projects/.test(url)) return { projects: PROJECTS };
    const m = /project_id=([^&]+)/.exec(url);
    const docs = opts.docs || DOCS;
    return { documents: m ? docs.filter(d => d.project_id === decodeURIComponent(m[1])) : docs };
  }

  new window.Function(
    'window', 'document', 'consolePages', 't', 'apiRequest', 'apiBase', 'projectsCache',
    'formatTime', 'safeHttpHref', 'openDocumentViewer', 'VIEWABLE_TYPES',
    'openDocumentsForProject', 'showPage', 'askEntry', 'isPlainClick',
    'isIOS', 'shareFile', 'ARTIFACT_TYPE', 'artifactShareMark', 'IMAGE_EXTENSIONS', 'hostImage',
    MENU + '\n' + DOCUMENTS
  )(
    window, document, api.consolePages, function (key, def) { return def; }, apiRequest, '/def/v1', [],
    function (x) { return String(x || ''); },
    function (u) { return /^https?:\/\//i.test(u || '') ? u : ''; },
    function () {}, VIEWABLE_TYPES, null, api.showPage,
    extract.buildAskEntry(window, { composerInput: document.getElementById('composerInput') }),
    function () { return true; },
    function () { return false; }, function () {}, 'html',
    function () { return document.createElement('span'); },
    IMAGE_EXTENSIONS,
    function (img, url) { state.hostImages.push({ img: img, url: url }); }
  );

  return {
    window, document, api, state,
    card: title => Array.from(document.querySelectorAll('#documentsGrid .console-card'))
      .find(c => { const nm = c.querySelector('.document-name'); return nm && nm.textContent === title; }) || null,
    titles: () => Array.from(document.querySelectorAll('#documentsGrid .document-name')).map(e => e.textContent),
    status: () => document.getElementById('documentsStatus').textContent,
    typeFilter: () => document.getElementById('documentsTypeFilter'),
    projectFilter: () => document.getElementById('documentsProjectFilter'),
    search: () => document.getElementById('documentsSearch')
  };
}

const tick = (w, n) => new Promise(r => w.setTimeout(r, n === undefined ? 60 : n));
async function enter(t) { t.api.showPage('documents'); await tick(t.window, 80); }
async function choose(t, el, value) {
  el.value = value;
  el.dispatchEvent(new t.window.Event('change', { bubbles: true }));
  await tick(t.window);
}
const visual = c => c ? c.querySelector('.console-card-head > .document-visual') : null;
const icon = c => { const v = visual(c); return v ? v.querySelector('svg.document-type-icon') : null; };
const label = c => { const s = icon(c); return s ? s.querySelector('text').textContent : null; };
const colour = c => { const s = icon(c); return s ? Array.from(s.classList).find(k => /^document-type-icon-/.test(k)) : null; };

(async () => {
  let n = 0;

  // ---- 1. a picture shows itself -------------------------------------------
  {
    const t = boot(); await enter(t);
    const c = t.card('Site photo');
    const img = visual(c) ? visual(c).querySelector('img') : null;
    check(++n, 'every card has one visual, first in its head, left of the title',
      Array.from(t.document.querySelectorAll('#documentsGrid .console-card'))
        .every(k => k.querySelectorAll('.document-visual').length === 1 &&
          k.querySelector('.console-card-head').firstElementChild.classList.contains('document-visual')));
    check(++n, "a picture's thumbnail loads from the card's own download address, lazily, with empty alt text",
      !!img && img.getAttribute('src') === PNG_URL && img.getAttribute('loading') === 'lazy' &&
        img.getAttribute('alt') === '',
      img ? 'src=' + img.getAttribute('src') + ' loading=' + img.getAttribute('loading') + ' alt=' + img.getAttribute('alt') : 'no img');
    if (img) img.dispatchEvent(new t.window.Event('error'));
    check(++n, 'a thumbnail that fails to load leaves the image icon in its place',
      !!visual(c) && !visual(c).querySelector('img') && label(c) === 'PNG' && colour(c) === 'document-type-icon-other',
      'img=' + !!(visual(c) && visual(c).querySelector('img')) + ' label=' + label(c) + ' colour=' + colour(c));
  }
  {
    const t = boot({ host: true }); await enter(t);
    const img = visual(t.card('Site photo')) ? visual(t.card('Site photo')).querySelector('img') : null;
    const seen = t.state.seen;
    check(++n, 'with a host (the Tenant Portal), nothing is fetched until the picture comes near the screen',
      t.state.hostImages.length === 0 && seen.observed.length === 1 && seen.observed[0] === img && seen.margin === '200px',
      'fetched=' + t.state.hostImages.length + ' observed=' + seen.observed.length + ' margin=' + seen.margin);
    if (seen.fire && img) seen.fire(img);
    check(++n, '  then it is fetched once through hostImage, as a chat fetches one, and no longer watched',
      t.state.hostImages.length === 1 && t.state.hostImages[0].img === img &&
        t.state.hostImages[0].url === PNG_URL && !!img && !img.getAttribute('src') && seen.observed.length === 0,
      'calls=' + t.state.hostImages.length);
    const before = seen.disconnects;
    await choose(t, t.typeFilter() || t.document.createElement('select'), 'images');
    check(++n, '  a rebuild of the list stops watching the old cards', seen.disconnects === before + 1,
      'disconnects=' + seen.disconnects);
  }
  {
    const t = boot({ host: true, observer: false }); await enter(t);
    check(++n, 'a browser with no IntersectionObserver fetches the picture straight away', t.state.hostImages.length === 1,
      'calls=' + t.state.hostImages.length);
  }

  // ---- 2. every other file shows a drawn file-type icon --------------------
  {
    const t = boot(); await enter(t);
    const want = [
      ['Proposal', 'DOCX', 'word'], ['Budget', 'XLSX', 'sheet'], ['Signed quote', 'PDF', 'pdf'],
      ['Kickoff deck', 'PPTX', 'slides'], ['Plan notes', 'MD', 'text'], ['Plan page', '</>', 'artifact'],
      ['Mystery', 'ZZZ', 'other'], ['Plan contacts', 'CSV', 'sheet'], ['Plan draft', 'TXT', 'text'],
      ['Plan readme', 'MD', 'text'], ['Odd name', 'CONSTRUCTOR', 'other']
    ];
    want.forEach(([title, lbl, kind]) => {
      const c = t.card(title);
      check(++n, title + ': the icon reads ' + lbl + ' in the ' + kind + ' colour',
        label(c) === lbl && colour(c) === 'document-type-icon-' + kind,
        'label=' + label(c) + ' colour=' + colour(c));
    });
    check(++n, 'every icon is hidden from a screen reader (the meta line already names the type)',
      t.document.querySelectorAll('svg.document-type-icon').length === DOCS.length &&
        Array.from(t.document.querySelectorAll('svg.document-type-icon')).every(s => s.getAttribute('aria-hidden') === 'true'));
  }

  // ---- 3. the type filter ---------------------------------------------------
  {
    const t = boot(); await enter(t);
    const sel = t.typeFilter() || t.document.createElement('select');
    const opts = sel ? Array.from(sel.options).map(o => o.value + '=' + o.textContent) : [];
    check(++n, 'the type filter sits beside the project filter and lists the seven choices, All types first',
      !!t.typeFilter() && sel.parentNode === t.projectFilter().parentNode &&
        opts.join('|') === '=All types|images=Images|documents=Documents|spreadsheets=Spreadsheets|pdfs=PDFs|slides=Slides|artifacts=Artifacts' &&
        sel.value === '',
      opts.join('|'));

    const expect = {
      images: ['Site photo'],
      documents: ['Proposal', 'Plan notes', 'Plan draft', 'Plan readme'],
      spreadsheets: ['Budget', 'Plan contacts'],
      pdfs: ['Signed quote'],
      slides: ['Kickoff deck'],
      artifacts: ['Plan page']
    };
    for (const [value, titles] of Object.entries(expect)) {
      await choose(t, sel, value);
      check(++n, 'Type ' + value + ' shows only its own types', t.titles().sort().join('|') === titles.slice().sort().join('|'),
        t.titles().join('|'));
    }
    await choose(t, sel, '');
    check(++n, 'All types shows every document again', t.titles().length === DOCS.length, t.titles().join('|'));
  }
  {
    const t = boot(); await enter(t);
    await choose(t, t.typeFilter() || t.document.createElement('select'), 'documents');
    t.search().value = 'plan';
    t.search().dispatchEvent(new t.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await tick(t.window);
    const both = t.titles().sort().join('|');
    await choose(t, t.projectFilter(), 'p1');
    const all3 = t.titles().join('|');
    check(++n, 'the type filter applies together with the search box and the project filter',
      both === 'Plan draft|Plan notes|Plan readme' && all3 === 'Plan notes', 'type+search=' + both + ' all three=' + all3);
  }
  {
    const t = boot({ docs: [DOCS[1], DOCS[2]] }); await enter(t);
    await choose(t, t.typeFilter() || t.document.createElement('select'), 'pdfs');
    const empty = t.document.getElementById('documentsEmptyState');
    check(++n, 'a type with nothing in it shows the existing no-match wording, not the empty library',
      t.titles().length === 0 && t.status() === 'No documents match your search.' &&
        (!empty || empty.style.display === 'none'),
      'status=' + t.status());
  }

  console.log('\n' + results.join('\n'));
  console.log('\n=== ' + pass + ' passed, ' + fail + ' failed (of ' + (pass + fail) + ') ===');
  process.exit(fail > 0 ? 1 : 0);
})();

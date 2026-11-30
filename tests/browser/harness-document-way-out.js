/*
 * The way out of a document that crashes the page (11.6.5) — behavioural harness.
 *
 * A document can freeze or crash the whole page: an artifact whose script never
 * ends, a picture the phone cannot show. The phone then reloads the page on the
 * same address, `#document/<id>`, and the console opened the same document again,
 * so the person was trapped. Now a visit is written down while it is open and rubbed
 * out when it ends normally; a start that finds the note does not reopen the
 * document: the chat shows, the address is clean, and one line offers Download and
 * Open again.
 *
 * Runs the SHIPPED page shell and the SHIPPED initDocumentViewer (both sliced by
 * marker) in jsdom, against the #documentPage section sliced out of the template.
 * A "start" is a fresh boot over the same storage, which is what a reload is: a
 * frozen or killed page is modelled by booting again WITHOUT firing any event on the
 * old one (it ran none), the app closed and reopened by a new sessionStorage over
 * the same localStorage. No document here runs a script: the crash is the absence
 * of a normal end, not a loop.
 *
 * 11.6.7: the line is for that start only. Moving on to any page or document, or
 * opening another conversation, takes it down; any other line stays as it was.
 *
 * 42 checks. Bite check: put the viewer block as it stands on origin/main back —
 *   git show origin/main:assets/js/staff-ai.js | sed -n '/^\t(function initDocumentViewer() {/,/^\t(function initDocuments() {/p' | sed '$d' > /tmp/old-viewer.js
 *   DOCVIEWER=/tmp/old-viewer.js node tests/browser/harness-document-way-out.js
 * (on 11.6.6 the section 4 checks that a move takes the line down fail; the rest pass)
 */
const { JSDOM } = require('jsdom');
const extract = require('./extract');

const SHELL = 'var talk = null;\n' + extract.pageShell();
const VIEWER = extract.documentViewer();

const HTML = `<!doctype html><html><body>
${extract.templateNav()}
<div id="conversationList"></div>
<div class="messages-container" id="messagesContainer"><div id="messagesList"></div></div>
<div class="info-banner" id="infoBanner"></div>
<div id="composerContainer"><textarea id="composerInput"></textarea></div>
<section class="console-page" id="documentsPane" hidden>
  <h1 class="console-page-title" id="documentsTitle" tabindex="-1">My documents</h1>
</section>
<section class="console-page" id="artifactsPane" hidden>
  <h1 class="console-page-title" id="artifactsTitle" tabindex="-1">Artifacts</h1>
</section>
${extract.templatePage('documentPage')}
</body></html>`;

// A Storage over a Map: one localStorage shared by every start and every window of
// the same console, as a browser keeps it; sessionStorage one per tab.
function store(init) {
	const m = new Map(Object.entries(init || {}));
	return {
		getItem: k => (m.has(k) ? m.get(k) : null),
		setItem: (k, v) => { m.set(k, String(v)); },
		removeItem: k => { m.delete(k); },
		key: i => Array.from(m.keys())[i] || null,
		get length() { return m.size; },
		copy: () => store(Object.fromEntries(m)),
	};
}

const KINDS = {
	'doc-1': { file_type: 'md', content: 'Body of doc-1' },
	'pic-1': { file_type: 'png', kind: 'image' },
	'art-1': { file_type: 'html', content: '<!doctype html><p>a page</p>' },
};
KINDS['art-2'] = { file_type: 'html', content: '<!doctype html><p>another page</p>' };   // only the frame checks open it
const docFor = id => ({ document_id: id, title: 'Title of ' + id, file_type: KINDS[id].file_type, version: 2,
	download_url: 'https://e.test/staff-ai-download/tenant-1/' + id + '?staff_ai_save=1' });

function boot(url, local, session, opts) {
	opts = opts || {};
	const dom = new JSDOM(HTML, { url: url || 'https://e.test/staff-ai/', pretendToBeVisual: true });
	const window = dom.window, document = window.document;
	// jsdom loads every inserted frame as about:blank and fires load for it; a browser
	// fires one load, for the srcdoc or address the frame was given. The harness fires
	// that one itself, so jsdom's own is held back.
	document.addEventListener('load', (e) => { if (e.isTrusted && e.target.tagName === 'IFRAME') e.stopImmediatePropagation(); }, true);
	Object.defineProperty(window, 'localStorage', { value: local, configurable: true });
	Object.defineProperty(window, 'sessionStorage', { value: session, configurable: true });
	const frames = [];
	if (opts.hosted) window.StaffAIConfig = { host: { artifactUrl: id => { frames.push(id); return Promise.resolve('https://e.test/frame/' + id); } } };
	const requests = [];
	const held = [];
	async function apiRequest(path) {
		requests.push(path);
		const id = decodeURIComponent((path.match(/documents\/([^/?]+)/) || [])[1] || '');
		const kind = KINDS[id];
		const body = { document: docFor(id), kind: kind.kind, content: kind.content || '', offset: 0,
			total_chars: (kind.content || '').length, truncated: false, next_offset: null };
		if (opts.hold) return new Promise(r => { held.push(() => r(body)); });
		return body;
	}
	const $ = id => document.getElementById(id);
	const api = new window.Function('window', 'document', 'location', 'messagesContainer', 'composerContainer', 'conversationList',
		SHELL + `
		consolePages.push({ route: 'documents', el: document.getElementById('documentsPane'), title: document.getElementById('documentsTitle') });
		consolePages.push({ route: 'artifacts', el: document.getElementById('artifactsPane'), title: document.getElementById('artifactsTitle') });
		return { showPage: showPage, showChat: showChat, applyRoute: applyRoute, consolePages: consolePages,
			open: function () { return openRoute; } };`)(
		window, document, window.location, $('messagesContainer'), $('composerContainer'), $('conversationList'));
	const infoBanner = $('infoBanner');
	const names = ['window', 'document', 'navigator', 'consolePages', 'showPage', 't', 'apiRequest', 'apiBase', 'safeHttpHref',
		'isIOS', 'shareFile', 'ARTIFACT_TYPE', 'artifactDocument', 'shareOrigin', 'hostImage', 'infoBanner', 'showInfo', 'hideInfo'];
	const viewer = new window.Function(...names, 'var openDocumentViewer = null, skipCrashedDocument = null, clearCrashedLine = null;\n' + VIEWER +
		'\nreturn { open: openDocumentViewer, skip: skipCrashedDocument, clear: function () { if (clearCrashedLine) clearCrashedLine(); } };')(
		window, document, window.navigator, api.consolePages, api.showPage, (k, d) => d, apiRequest, '/wp-json/a3-ai/v1/staff-ai',
		u => { try { const p = new window.URL(u, 'https://e.test').protocol; return p === 'http:' || p === 'https:' ? u : ''; } catch (e) { return ''; } },
		() => false, () => {}, 'html', h => h, '', () => {}, infoBanner,
		m => { infoBanner.textContent = m; infoBanner.classList.add('visible'); },
		() => { infoBanner.classList.remove('visible'); });
	// What the console's own boot does, in its order: the way out, then the address.
	if (viewer.skip) viewer.skip();
	api.applyRoute();
	const banner = () => (infoBanner.classList.contains('visible') ? infoBanner.textContent : '');
	const link = text => Array.from(infoBanner.querySelectorAll('a')).find(a => a.textContent === text) || null;
	return {
		window, document, api, requests, frames, banner, link, viewer,
		release: () => held.splice(0).forEach(f => f()),
		onDocument: () => !$('documentPage').hidden,
		chatShows: () => $('documentPage').hidden && $('messagesContainer').style.display === '',
		frames_in_page: () => document.querySelectorAll('#documentPage iframe').length,
		frame: () => $('documentViewerFrame'),
		frameSet: () => !!$('documentViewerFrame'),
		click: el => el.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, button: 0 })),
		hide: () => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new window.Event('visibilitychange')); },
		show: () => { Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true }); document.dispatchEvent(new window.Event('visibilitychange')); },
	};
}

const tick = () => new Promise(r => setImmediate(r));
async function until(w, fn) {
	const deadline = Date.now() + 2000;
	while (!fn() && Date.now() < deadline) await new Promise(r => w.setTimeout(r, 5));
	return fn();
}

let pass = 0, fail = 0;
const results = [];
function check(label, ok, detail) {
	if (ok) { pass++; results.push('  ok   ' + label); }
	else { fail++; results.push('  FAIL ' + label + (detail ? ' -- ' + detail : '')); }
}

// The document opened from a card and fully loaded, then the page is gone with no
// event at all: frozen, then killed by the phone.
async function crashedOn(id, local, session, opts) {
	const first = boot(null, local, session, opts);
	first.viewer.open(id, 'Card title of ' + id);
	await tick(); await tick();
	return first;
}

(async function () {
	// ── 0. The artifact frame exists only while an artifact is open ─────────
	// A frame in the page's own HTML is one the browser can restore its last address
	// into when it reloads a page that crashed; one with the name or place of the
	// last one can be matched to it. So: none at start, a new name each time.
	{
		const t = boot(null, store(), store());
		check('an ordinary start has no frame anywhere in the page', t.document.querySelectorAll('iframe').length === 0,
			String(t.document.querySelectorAll('iframe').length));
		t.viewer.open('art-1', 'Kit');
		await tick(); await tick();
		const first = t.frame();
		check('opening an artifact makes exactly one frame, named', t.frames_in_page() === 1 && !!first && !!first.name,
			t.frames_in_page() + ' ' + (first && first.name));
		t.api.showChat();
		await until(t.window, () => t.window.location.hash === '');
		await tick();
		check('leaving the artifact removes its frame', t.document.querySelectorAll('iframe').length === 0);
		t.viewer.open('art-1', 'Kit');
		await tick(); await tick();
		const second = t.frame();
		check('opening it again makes one new frame, with a name the last one did not have',
			t.frames_in_page() === 1 && !!second && second !== first && !!second.name && second.name !== (first && first.name),
			(first && first.name) + ' / ' + (second && second.name));
		t.viewer.open('art-2', 'Other');
		await tick(); await tick();
		check('one artifact to another: still exactly one frame, and a new one', t.frames_in_page() === 1 && t.frame() !== second);
		t.viewer.open('doc-1', 'Text');
		await tick(); await tick();
		check('a text document after an artifact has no frame', t.frames_in_page() === 0);
	}
	{
		// The way out on the host that gives the frame an address: no frame, no address
		// asked; Open again makes one and asks for its address.
		const local = store(), session = store();
		await crashedOn('art-1', local, session, { hosted: true });
		const t = boot('https://e.test/staff-ai/#document/art-1', local, session.copy(), { hosted: true });
		await tick();
		check('a start where the way out applies has no frame in the page and asks for nothing',
			t.document.querySelectorAll('iframe').length === 0 && t.frames.length === 0 && t.requests.length === 0);
		if (t.link('Open again')) t.click(t.link('Open again'));
		await tick(); await tick(); await tick();
		check('Open again makes one frame and asks for its address',
			t.frames.join() === 'art-1' && t.frames_in_page() === 1 && t.frame().getAttribute('src') === 'https://e.test/frame/art-1',
			JSON.stringify(t.frames) + ' ' + t.frames_in_page());
	}

	// ── 1. A start after a visit that did not end normally ─────────────────
	// The way out does not branch on the kind; per kind, only what is that kind's:
	// nothing of it is requested or framed, and Download is its own link.
	for (const id of ['doc-1', 'pic-1', 'art-1']) {
		const local = store(), session = store();
		await crashedOn(id, local, session);
		const t = boot('https://e.test/staff-ai/#document/' + id, local, session.copy());   // the phone's reload
		await tick();
		check(id + ': its content is not requested and no frame is set', t.requests.length === 0 && !t.frameSet(), JSON.stringify(t.requests));
		check(id + ': the line names it, and Download is that document\'s own link',
			t.banner().indexOf('"Title of ' + id + '" could not be opened.') === 0 && !!t.link('Download') && t.link('Download').href === docFor(id).download_url,
			t.banner());
	}
	{
		const local = store(), session = store();
		await crashedOn('art-1', local, session);
		const t = boot('https://e.test/staff-ai/#document/art-1', local, session.copy());
		await tick();
		check('the start shows the chat, not the document', t.chatShows() && t.api.open() === null);
		check('the address no longer names the document', t.window.location.hash === '', t.window.location.href);
		check('the line offers Open again', !!t.link('Open again'), t.banner());
		if (t.link('Open again')) t.click(t.link('Open again'));
		await tick();
		check('Open again opens the document as usual', t.onDocument() && t.window.location.hash === '#document/art-1'
			&& t.requests[0] === '/documents/art-1/content' && !t.banner(), t.window.location.hash + ' ' + JSON.stringify(t.requests));
		const again = boot('https://e.test/staff-ai/#document/art-1', local, session.copy());
		check('and if it crashes again, the next start is the way out again', again.chatShows() && again.requests.length === 0 && !!again.banner());
	}

	// The installed app closed and opened again: a new sessionStorage, the same localStorage.
	{
		const local = store();
		await crashedOn('art-1', local, store());
		const t = boot('https://e.test/staff-ai/#document/art-1', local, store());
		check('the app closed and reopened on the address: the way out, too', t.chatShows() && t.requests.length === 0 && !!t.link('Open again'), t.banner());
	}

	// The Tenant Portal: the frame's address is not asked for either.
	{
		const local = store(), session = store();
		await crashedOn('art-1', local, session, { hosted: true });
		const t = boot('https://e.test/staff-ai/#document/art-1', local, session.copy(), { hosted: true });
		await tick();
		check('on a host that gives the frame an address, the address is not requested', t.frames.length === 0 && t.requests.length === 0 && !!t.banner(),
			JSON.stringify(t.frames));
	}

	// Crashed before the load answered: no title, no link the console could offer.
	{
		const local = store(), session = store();
		const first = boot('https://e.test/staff-ai/#document/doc-1', local, session, { hold: true });
		await tick();
		const t = boot('https://e.test/staff-ai/#document/doc-1', local, session.copy());
		check('a visit that never got its answer: the line names no title', t.banner().indexOf('That item could not be opened.') === 0 && !!t.link('Open again'), t.banner());
		first.release();
	}

	// A corrupt stored value beside the good note: skipped, and the scan goes on.
	{
		const local = store({ 'def:documentVisit:aaa': '{not json' });
		await crashedOn('doc-1', local, store());
		local.setItem('def:documentVisit:zzz', '{not json');
		const t = boot('https://e.test/staff-ai/#document/doc-1', local, store());
		check('a corrupt note beside the good one: the way out still applies', t.chatShows() && t.requests.length === 0 && !!t.banner(), t.banner());
	}

	// A note is stored data: its link is validated again where it is drawn.
	{
		const session = store({ 'def:tab': 'tab-x' });
		const local = store({ 'def:documentVisit:tab-x': JSON.stringify({ id: 'doc-1', title: 'T', href: 'javascript:alert(1)' }) });
		const t = boot('https://e.test/staff-ai/#document/doc-1', local, session);
		check('a stored link that is not http(s) is refused: no Download, Open again still offered', !t.link('Download') && !!t.link('Open again'), t.banner());
	}

	// ── 2. A visit that ended normally reopens with no line ─────────────────
	const ends = {
		'Back': async f => { f.click(f.document.querySelector('#documentPage .console-page-back')); await until(f.window, () => f.api.open() === null); },
		'another page': async f => { f.api.showPage('documents'); },
		'pagehide': async f => { f.window.dispatchEvent(new f.window.Event('pagehide')); },
		'visibilitychange to hidden': async f => { f.hide(); },
	};
	for (const name of Object.keys(ends)) {
		const local = store(), session = store();
		const first = await crashedOn('doc-1', local, session);
		await ends[name](first);
		const t = boot('https://e.test/staff-ai/#document/doc-1', local, session.copy());
		await tick();
		check('a visit ended by ' + name + ': the next start reopens it, with no line',
			t.onDocument() && t.requests[0] === '/documents/doc-1/content' && !t.banner(), JSON.stringify(t.requests) + ' ' + t.banner());
	}
	{
		// Put away and brought back while still on the document: it is watched again.
		const local = store(), session = store();
		const first = await crashedOn('doc-1', local, session);
		first.hide();
		first.show();
		const t = boot('https://e.test/staff-ai/#document/doc-1', local, session.copy());
		check('hidden then shown again, then frozen: the next start is the way out', t.chatShows() && !!t.banner());
	}
	{
		// A healthy document left open, the app put away, the phone discards it later.
		const local = store();
		const first = await crashedOn('pic-1', local, store());
		first.hide();
		const t = boot('https://e.test/staff-ai/#document/pic-1', local, store());
		await tick();
		check('a healthy document in an app put away and later discarded reopens as today', t.onDocument() && !t.banner());
	}

	// ── 3. Two windows of the same console ──────────────────────────────────
	{
		const local = store(), sessionA = store();
		const a = await crashedOn('doc-1', local, sessionA);
		// A second window opens the same document and is still on it.
		await crashedOn('doc-1', local, store());
		a.window.dispatchEvent(new a.window.Event('pagehide'));   // A reloads, deliberately
		const t = boot('https://e.test/staff-ai/#document/doc-1', local, sessionA.copy());
		await tick();
		check('a second window on the same document does not make the first refuse its own', t.onDocument() && !t.banner(), t.banner());
	}
	{
		const local = store(), sessionA = store();
		await crashedOn('doc-1', local, sessionA);   // A froze on doc-1 and was killed
		const b = await crashedOn('doc-1', local, store());
		b.api.showChat();                            // B leaves doc-1 normally
		const t = boot('https://e.test/staff-ai/#document/doc-1', local, sessionA.copy());
		check('a second window leaving the document does not rub out the first window\'s note', t.chatShows() && !!t.banner());
	}

	// ── 4. The line is for that start only (11.6.7) ─────────────────────────
	// The line stays while the person stays on the chat; moving on takes it down.
	async function wayOut() {
		const local = store(), session = store();
		await crashedOn('art-1', local, session);
		const t = boot('https://e.test/staff-ai/#document/art-1', local, session.copy());
		await tick();
		return t;
	}
	const showsLine = t => t.banner().indexOf('"Title of art-1" could not be opened.') === 0;
	{
		const t = await wayOut();
		await tick(); await tick();
		check('the start after a crash shows the line, with Download and Open again',
			t.chatShows() && showsLine(t) && !!t.link('Download') && !!t.link('Open again'), t.banner());
		t.api.showPage('artifacts');
		await until(t.window, () => !t.banner());
		check('going to Artifacts takes the line down', !t.banner(), t.banner());
		t.api.showChat();
		await until(t.window, () => t.window.location.hash === '');
		await tick();
		check('coming back to the chat does not bring it back', t.chatShows() && !t.banner(), t.banner());
	}
	{
		const t = await wayOut();
		t.viewer.open('doc-1', 'Healthy');
		await until(t.window, () => !t.banner());
		check('opening a healthy document takes the line down, and no line shows over it',
			t.onDocument() && t.window.location.hash === '#document/doc-1' && !t.banner(), t.banner());
		t.api.showChat();
		await until(t.window, () => t.window.location.hash === '');
		await tick();
		check('and back from it to the chat, still no line', t.chatShows() && !t.banner(), t.banner());
	}
	{
		const t = await wayOut();
		t.viewer.clear();
		check('opening another conversation takes the line down', t.chatShows() && !t.banner(), t.banner());
	}
	{
		// Download and Open again still work after the line has been there a while.
		const t = await wayOut();
		await tick(); await tick();
		check('Download is still the document\'s own link', !!t.link('Download') && t.link('Download').href === docFor('art-1').download_url);
		t.click(t.link('Open again'));
		await until(t.window, () => t.onDocument());
		check('Open again still opens the document', t.onDocument() && t.requests[0] === '/documents/art-1/content' && !t.banner(),
			JSON.stringify(t.requests) + ' ' + t.banner());
	}
	{
		// Another line shown over the crash line has replaced it, and a move leaves it
		// as a move leaves it today: on screen. Written as showInfo writes it.
		const t = await wayOut();
		const banner = t.document.getElementById('infoBanner');
		banner.textContent = 'Conversation ended.';
		banner.classList.add('visible');
		t.api.showPage('artifacts');
		await tick(); await tick();
		t.viewer.clear();
		check('a voice line shown since is not taken down by a move', t.banner() === 'Conversation ended.', t.banner());
	}
	{
		// No crash: the update notice is not touched by a move, as before.
		const t = boot(null, store(), store());
		const banner = t.document.getElementById('infoBanner');
		banner.textContent = 'Updated to 11.6.7';
		banner.classList.add('visible');
		t.api.showPage('artifacts');
		await tick(); await tick();
		t.viewer.open('doc-1', 'Text');
		await tick(); await tick();
		t.viewer.clear();
		check('with no crash, the update notice stays through a move as before', t.banner() === 'Updated to 11.6.7', t.banner());
	}

	console.log('The way out of a document that crashes the page');
	results.forEach(line => console.log(line));
	console.log('  ' + pass + ' passed, ' + fail + ' failed');
	process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
